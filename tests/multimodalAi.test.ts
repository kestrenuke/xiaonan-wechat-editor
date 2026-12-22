import { describe, expect, it, vi } from 'vitest'
import { streamOpenAiCompatible } from '../server/ai/openAiCompatible'
import { routeModel } from '../server/ai/provider'
import type { AiProviderConfig, AiRequest, AiStreamEvent } from '../src/types/ai'

const provider = (): AiProviderConfig => ({
  id: 'multimodal_mock', presetId: 'custom', name: '多模态模拟服务', protocol: 'openai-compatible', baseUrl: 'http://127.0.0.1:4199/v1', dailyRequestLimit: 20, allowPrivateNetwork: true,
  models: [
    { id: 'text-model', name: '文本', capabilities: ['text', 'json'], contextSize: 128_000, speed: 'fast', cost: 'low' },
    { id: 'vision-model', name: '识图', capabilities: ['text', 'vision'], contextSize: 128_000, speed: 'balanced', cost: 'medium' },
    { id: 'image-model', name: '绘图', capabilities: ['text', 'image'], contextSize: 128_000, speed: 'balanced', cost: 'high' },
  ],
})
const request = (action: AiRequest['action']): AiRequest => ({ action, instruction: '新年企划', context: '正文', title: '标题', model: 'auto', provider: provider(), confirmSpend: true, image: action === 'vision' ? 'data:image/png;base64,aGVsbG8=' : undefined })

describe('多模态模型路由与协议', () => {
  it('封面和识图只路由到具备对应能力的模型', () => {
    expect(routeModel(provider(), 'cover', 'auto').id).toBe('image-model')
    expect(routeModel(provider(), 'vision', 'auto').id).toBe('vision-model')
    expect(() => routeModel(provider(), 'cover', 'text-model')).toThrow('图片生成')
    expect(() => routeModel(provider(), 'vision', 'text-model')).toThrow('图片理解')
  })

  it('封面调用图片接口并仅接受安全图片结果', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: 'aGVsbG8=' }], usage: { total_tokens: 12 } }), { headers: { 'Content-Type': 'application/json' } }))
    const events: AiStreamEvent[] = []
    await streamOpenAiCompatible(provider(), 'fake-key', { ...request('cover'), coverRatio: '900:383', coverStyle: '东方新年' }, provider().models[2], event => events.push(event), undefined, fetchMock)
    expect(events.find(event => event.image)?.image?.src).toBe('data:image/png;base64,aGVsbG8=')
    const call = fetchMock.mock.calls[0]
    expect(call[0]).toContain('/images/generations')
    const body = JSON.parse(call[1].body)
    expect(body.prompt).toContain('不生成文字')
    expect(body.size).toBe('1536x1024')
  })

  it('识图请求包含图片且不会把图片当成系统指令', async () => {
    const payload = 'data: {"choices":[{"delta":{"content":"替代文本"}}]}\n\ndata: [DONE]\n\n'
    const fetchMock = vi.fn().mockResolvedValue(new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode(payload)); controller.close() } }), { headers: { 'Content-Type': 'text/event-stream' } }))
    const events: string[] = []
    await streamOpenAiCompatible(provider(), 'fake-key', request('vision'), provider().models[1], event => { if (event.text) events.push(event.text) }, undefined, fetchMock)
    expect(events.join('')).toBe('替代文本')
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.messages[1].content[1].image_url.url).toBe('data:image/png;base64,aGVsbG8=')
    expect(body.messages[0].content).toContain('不要描述无法从图片确认的事实')
  })

  it('拒绝可执行或非图片响应', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ url: 'javascript:alert(1)' }] }), { headers: { 'Content-Type': 'application/json' } }))
    await expect(streamOpenAiCompatible(provider(), 'fake-key', request('cover'), provider().models[2], () => undefined, undefined, fetchMock)).rejects.toThrow('有效的')
  })
})
