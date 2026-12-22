import type { AiRequest, AiStreamEvent } from '../types/ai'
import { fetchLocalApi, localApiHeaders } from './localApi'

async function readEvents(response: Response, onChunk: (text: string) => void, onMeta?: (event: AiStreamEvent) => void) {
  if (!response.body) throw new Error('当前浏览器不支持流式响应，请使用新版 Chrome 或 Edge')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let errorMessage = ''
  const consume = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line) as AiStreamEvent
    if (event.error) errorMessage = event.error
    onMeta?.(event)
    if (event.text) onChunk(event.text)
  }
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) consume(line)
  }
  if (buffer.trim()) consume(buffer)
  if (errorMessage) throw new Error(errorMessage)
}

export async function streamAssistant(request: AiRequest, onChunk: (text: string) => void, options: { signal?: AbortSignal; onMeta?: (event: AiStreamEvent) => void } = {}) {
  if (!request.confirmSpend) throw new Error('请确认本次模型调用可能产生费用后再生成')
  const local = request.provider.protocol === 'kimi-code'
  const path = local ? '/api/kimi-code' : '/api/ai/generate'
  let response: Response
  try {
    const body = local ? {
      action: request.action,
      instruction: request.instruction,
      context: request.context,
      title: request.title,
      confirmSpend: true,
    } : request
    response = await fetchLocalApi(path, { method: 'POST', headers: localApiHeaders(), body: JSON.stringify(body), signal: options.signal })
  } catch (error) {
    if (options.signal?.aborted) throw new Error('已停止本次 AI 生成', { cause: error })
    throw new Error(error instanceof Error ? error.message : '无法连接本地 AI 服务，请确认编辑器已启动', { cause: error })
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: string } | null
    throw new Error(data?.error || `AI 服务请求失败（${response.status}）`)
  }
  try { await readEvents(response, onChunk, options.onMeta) }
  catch (error) {
    if (options.signal?.aborted) throw new Error('已停止本次 AI 生成', { cause: error })
    throw error
  }
}
