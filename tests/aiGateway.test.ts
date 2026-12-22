import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { AiKeyVault } from '../server/ai/keyVault'
import { listRemoteModels, streamOpenAiCompatible } from '../server/ai/openAiCompatible'
import { routeModel, sanitizeProviderConfig, validateRemoteUrl } from '../server/ai/provider'
import { AiUsageGuard } from '../server/ai/usageGuard'
import type { AiProviderConfig, AiRequest } from '../src/types/ai'

const provider = (): AiProviderConfig => ({
  id: 'mock_provider', presetId: 'custom', name: '模拟厂商', protocol: 'openai-compatible', baseUrl: 'http://127.0.0.1:4199/v1', dailyRequestLimit: 2, allowPrivateNetwork: true,
  models: [
    { id: 'fast-json', name: '快速结构模型', capabilities: ['text', 'json'], contextSize: 128_000, speed: 'fast', cost: 'low' },
    { id: 'deep-text', name: '深度写作模型', capabilities: ['text'], contextSize: 128_000, speed: 'reasoning', cost: 'high' },
  ],
})
const request = (): AiRequest => ({ action: 'polish', instruction: '', context: '原文', title: '标题', model: 'auto', provider: provider(), confirmSpend: true })
const sse = (chunks: string[]) => new Response(new ReadableStream({ start(controller) {
  const encoder = new TextEncoder()
  for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
  controller.close()
} }), { headers: { 'Content-Type': 'text/event-stream' } })

afterEach(() => { vi.unstubAllGlobals() })

describe('多模型配置、路由与网络安全', () => {
  it('配置只保留白名单字段，不携带 apiKey', () => {
    const value = sanitizeProviderConfig({ ...provider(), apiKey: 'must-not-survive', extra: 'discard' })
    expect(JSON.stringify(value)).not.toContain('must-not-survive')
    expect(JSON.stringify(value)).not.toContain('discard')
    expect(value.models).toHaveLength(2)
  })

  it('按任务选择快速模型、推理模型和结构化模型', () => {
    expect(routeModel(provider(), 'polish', 'auto').id).toBe('fast-json')
    expect(routeModel(provider(), 'outline', 'auto').id).toBe('deep-text')
    expect(routeModel(provider(), 'format', 'auto').id).toBe('fast-json')
    expect(() => routeModel(provider(), 'format', 'deep-text')).toThrow('结构化 JSON')
    expect(() => routeModel(provider(), 'polish', 'unknown')).toThrow('不在当前服务配置')
  })

  it('默认阻止本机和明文接口，可信本机 mock 必须显式开启', async () => {
    await expect(validateRemoteUrl({ ...provider(), allowPrivateNetwork: false })).rejects.toThrow('HTTPS')
    await expect(validateRemoteUrl({ ...provider(), baseUrl: 'https://127.0.0.1/v1', allowPrivateNetwork: false })).rejects.toThrow('本机')
    await expect(validateRemoteUrl(provider())).resolves.toBeInstanceOf(URL)
  })

  it('每日请求上限在本地网关生效', () => {
    const guard = new AiUsageGuard()
    expect(guard.begin('mock', 2)).toBe(1)
    expect(guard.begin('mock', 2)).toBe(2)
    expect(() => guard.begin('mock', 2)).toThrow('请求上限')
    expect(guard.complete('mock', { prompt_tokens: 10, completion_tokens: 5 }).totalTokens).toBe(15)
  })
})

describe('OpenAI 兼容协议适配', () => {
  it('读取模型列表并保留已有能力档案', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ id: 'fast-json' }, { id: 'new-model' }] }), { headers: { 'Content-Type': 'application/json' } }))
    const models = await listRemoteModels(provider(), 'fake-key', fetchMock)
    expect(models[0].speed).toBe('fast')
    expect(models[1].capabilities).toContain('json')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer fake-key')
  })

  it('跨数据块解析 SSE 文本与用量', async () => {
    const fetchMock = vi.fn().mockResolvedValue(sse([
      'data: {"choices":[{"delta":{"content":"润色"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"完成"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":4}}\n\ndata: [DONE]\n\n',
    ]))
    const events: string[] = []
    const usage = await streamOpenAiCompatible(provider(), 'fake-key', request(), provider().models[0], value => { if (value.text) events.push(value.text) }, undefined, fetchMock)
    expect(events.join('')).toBe('润色完成')
    expect(usage?.total_tokens).toBeUndefined()
    expect(usage?.prompt_tokens).toBe(12)
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.model).toBe('fast-json')
    expect(body.stream).toBe(true)
  })

  it('排版请求使用 JSON 模式且支持非流式兼容响应', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"title":"测试"}' } }], usage: { total_tokens: 3 } }), { headers: { 'Content-Type': 'application/json' } }))
    const events: string[] = []
    await streamOpenAiCompatible(provider(), 'fake-key', { ...request(), action: 'format' }, provider().models[0], value => { if (value.text) events.push(value.text) }, undefined, fetchMock)
    expect(events.join('')).toBe('{"title":"测试"}')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).response_format).toEqual({ type: 'json_object' })
  })

  it('统一认证与限流错误', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: '无效密钥' } }), { status: 401, headers: { 'Content-Type': 'application/json' } }))
    await expect(listRemoteModels(provider(), 'bad-key', fetchMock)).rejects.toThrow('无效密钥')
  })
})

describe('本机密钥保险库', () => {
  it('会话密钥可读、可删且不会写入保险库文件', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'xiaonan-ai-'))
    const file = join(directory, 'vault.json')
    try {
      const vault = new AiKeyVault(file)
      await vault.save('session_provider', 'unit-test-secret', false)
      expect(await vault.has('session_provider')).toBe(true)
      expect(await vault.get('session_provider')).toBe('unit-test-secret')
      await expect(readFile(file, 'utf8')).rejects.toThrow()
      await vault.remove('session_provider')
      expect(await vault.has('session_provider')).toBe(false)
    } finally { await rm(directory, { recursive: true, force: true }) }
  })

  it.skipIf(process.platform !== 'win32')('Windows DPAPI 持久化文件不包含原始 Key', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'xiaonan-ai-'))
    const file = join(directory, 'vault.json')
    const secret = 'unit-test-dpapi-secret'
    try {
      const vault = new AiKeyVault(file)
      await vault.save('persist_provider', secret, true)
      const encrypted = await readFile(file, 'utf8')
      expect(encrypted).not.toContain(secret)
      const restored = new AiKeyVault(file)
      expect(await restored.get('persist_provider')).toBe(secret)
    } finally { await rm(directory, { recursive: true, force: true }) }
  })
})
