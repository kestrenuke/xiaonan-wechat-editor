import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import type { AiAction, AiRequest, AiStreamEvent } from '../src/types/ai.ts'
import { aiKeyVault } from './ai/keyVault.ts'
import { listRemoteModels, streamOpenAiCompatible } from './ai/openAiCompatible.ts'
import { routeModel, sanitizeProviderConfig } from './ai/provider.ts'
import { aiUsageGuard } from './ai/usageGuard.ts'

interface BridgeServer { middlewares: { use: (path: string, handler: (request: IncomingMessage, response: ServerResponse) => void) => void } }
const actions = new Set<AiAction>(['polish', 'continue', 'expand', 'shorten', 'titles', 'outline', 'format', 'cover', 'vision'])
const text = (value: unknown, limit: number) => typeof value === 'string' ? value.trim().slice(0, limit) : ''

async function readBody(request: IncomingMessage) {
  let body = ''
  for await (const chunk of request) {
    body += String(chunk)
    if (body.length > 15_000_000) throw new Error('请求内容过长，请压缩图片或选中需要处理的段落后重试')
  }
  try { return JSON.parse(body) as Record<string, unknown> } catch { throw new Error('请求 JSON 格式不正确') }
}
function json(response: ServerResponse, value: unknown, status = 200) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.end(JSON.stringify(value))
}
function event(response: ServerResponse, value: AiStreamEvent) {
  if (!response.destroyed) response.write(`${JSON.stringify(value)}\n`)
}

export async function handleAiRequest(request: IncomingMessage, response: ServerResponse) {
  const originalPath = new URL(request.url || '/', 'http://localhost').pathname
  const pathname = originalPath.startsWith('/api/ai') ? originalPath.slice('/api/ai'.length) || '/' : originalPath
  if (request.method !== 'POST') { json(response, { error: '本地 AI 接口仅接受 POST 请求' }, 405); return }
  try {
    const body = await readBody(request)
    if (pathname === '/key/save') {
      await aiKeyVault.save(text(body.providerId, 80), text(body.apiKey, 4096), body.persist === true)
      json(response, { ok: true, persist: body.persist === true })
      return
    }
    if (pathname === '/key/remove') {
      await aiKeyVault.remove(text(body.providerId, 80))
      json(response, { ok: true })
      return
    }
    if (pathname === '/key/status') {
      const ids = Array.isArray(body.providerIds) ? body.providerIds.slice(0, 50).map(id => text(id, 80)).filter(Boolean) : []
      const entries = await Promise.all(ids.map(async id => [id, await aiKeyVault.has(id)]))
      json(response, { status: Object.fromEntries(entries) })
      return
    }
    if (pathname === '/usage') {
      json(response, { usage: aiUsageGuard.status(text(body.providerId, 80)) })
      return
    }
    if (pathname === '/models') {
      const provider = sanitizeProviderConfig(body.provider)
      const models = await listRemoteModels(provider, await aiKeyVault.get(provider.id))
      json(response, { models })
      return
    }
    if (pathname !== '/generate') { json(response, { error: '未知的本地 AI 接口' }, 404); return }
    if (body.confirmSpend !== true) throw new Error('请确认本次模型调用可能产生费用后再生成')
    const action = text(body.action, 20) as AiAction
    if (!actions.has(action)) throw new Error('不支持的 AI 任务')
    const provider = sanitizeProviderConfig(body.provider)
    const model = routeModel(provider, action, text(body.model, 160) || 'auto')
    const aiRequest: AiRequest = {
      action,
      instruction: text(body.instruction, 300),
      context: text(body.context, 50_000),
      title: text(body.title, 100) || '未命名文章',
      model: model.id,
      provider,
      confirmSpend: true,
      image: action === 'vision' ? text(body.image, 14_000_000) : undefined,
      coverRatio: action === 'cover' && ['900:383', '1:1', '3:4'].includes(String(body.coverRatio)) ? body.coverRatio as AiRequest['coverRatio'] : undefined,
      coverStyle: action === 'cover' ? text(body.coverStyle, 60) : undefined,
    }
    if (action === 'vision' && !/^https:\/\/[^\s<>"']+$/i.test(aiRequest.image || '') && !/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(aiRequest.image || '')) throw new Error('请选择有效的图片素材')
    if (!aiRequest.context && action !== 'cover' && action !== 'vision') throw new Error('请先写入或选中需要处理的正文')
    const apiKey = await aiKeyVault.get(provider.id)
    aiUsageGuard.begin(provider.id, provider.dailyRequestLimit)
    response.statusCode = 200
    response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
    response.setHeader('Cache-Control', 'no-store')
    const controller = new AbortController()
    response.on('close', () => { if (!response.writableEnded) controller.abort() })
    const usage = await streamOpenAiCompatible(provider, apiKey, aiRequest, model, value => event(response, value), controller.signal)
    event(response, { usage: aiUsageGuard.complete(provider.id, usage), done: true })
    response.end()
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI 请求处理失败'
    if (response.headersSent) { event(response, { error: message }); response.end() }
    else json(response, { error: message }, 400)
  }
}

function register(server: BridgeServer) {
  server.middlewares.use('/api/ai', (request, response) => { void handleAiRequest(request, response) })
}

export function aiBridge(): Plugin {
  return { name: 'xiaonan-ai-gateway', configureServer: register, configurePreviewServer: register }
}
