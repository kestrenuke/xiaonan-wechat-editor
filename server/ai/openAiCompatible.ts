import type { AiModelProfile, AiProviderConfig, AiRequest, AiStreamEvent } from '../../src/types/ai.ts'
import { buildMessages } from './prompts.ts'
import { validateRemoteUrl } from './provider.ts'

interface RemoteUsage { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
interface RemoteChunk { choices?: { delta?: { content?: string }; message?: { content?: string } }[]; error?: { message?: string } | string; usage?: RemoteUsage }
type Fetch = typeof fetch

async function remoteError(response: Response) {
  const data = await response.json().catch(() => null) as { error?: { message?: string } | string; message?: string } | null
  const message = typeof data?.error === 'string' ? data.error : data?.error?.message || data?.message
  if (response.status === 401 || response.status === 403) return new Error(message || 'API Key 无效或没有访问权限')
  if (response.status === 429) return new Error(message || '模型服务请求过于频繁或额度不足，请稍后重试')
  return new Error(message || `模型服务请求失败（${response.status}）`)
}

async function remoteFetch(input: string, init: RequestInit, signal: AbortSignal | undefined, timeoutMs: number, fetchImpl: Fetch) {
  const controller = new AbortController()
  const abort = () => controller.abort(signal?.aborted ? signal.reason : new Error('模型请求已取消'))
  if (signal) {
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  }
  const timeout = setTimeout(() => controller.abort(new Error('模型服务响应超时')), timeoutMs)
  try { return await fetchImpl(input, { ...init, signal: controller.signal }) }
  catch (error) {
    if (signal?.aborted) throw new Error('已停止本次 AI 生成', { cause: error })
    if (controller.signal.aborted) throw new Error('模型服务响应超时，请检查网络后重试', { cause: error })
    throw new Error(error instanceof Error && error.message.includes('fetch') ? '无法连接模型服务，请检查接口地址与网络' : error instanceof Error ? error.message : '模型服务连接失败', { cause: error })
  } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort) }
}

export async function listRemoteModels(config: AiProviderConfig, apiKey: string, fetchImpl: Fetch = fetch): Promise<AiModelProfile[]> {
  await validateRemoteUrl(config)
  const response = await remoteFetch(`${config.baseUrl}/models`, { headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } }, undefined, 15_000, fetchImpl)
  if (!response.ok) throw await remoteError(response)
  const data = await response.json() as { data?: { id?: string }[] }
  if (!Array.isArray(data.data)) throw new Error('模型列表格式无法识别，请手动填写模型 ID')
  const supportsJson = config.models.some(model => model.capabilities.includes('json'))
  return data.data.slice(0, 100).map(item => item.id?.trim()).filter((id): id is string => Boolean(id)).slice(0, 30).map(id => {
    const existing = config.models.find(model => model.id === id)
    return existing ?? { id, name: id, capabilities: supportsJson ? ['text', 'json'] : ['text'], contextSize: 128_000, speed: 'balanced', cost: 'medium' }
  })
}

export async function streamOpenAiCompatible(config: AiProviderConfig, apiKey: string, request: AiRequest, model: AiModelProfile, onEvent: (event: AiStreamEvent) => void, signal?: AbortSignal, fetchImpl: Fetch = fetch): Promise<RemoteUsage | undefined> {
  await validateRemoteUrl(config)
  onEvent({ provider: config.name, model: model.id })
  if (request.action === 'cover') {
    const ratio = request.coverRatio || '900:383'
    const size = ratio === '1:1' ? '1024x1024' : ratio === '3:4' ? '1024x1536' : '1536x1024'
    const prompt = `为公众号文章《${request.title}》创作${request.coverStyle || '现代编辑设计'}风格封面。主题：${request.instruction || request.context || request.title}。目标比例 ${ratio}，画面主体安全居中，预留标题排版区域，不生成文字、字母、数字、水印或品牌标识。`
    const response = await remoteFetch(`${config.baseUrl}/images/generations`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      body: JSON.stringify({ model: model.id, prompt, size, n: 1, response_format: 'b64_json' }),
    }, signal, 180_000, fetchImpl)
    if (!response.ok) throw await remoteError(response)
    const data = await response.json() as { data?: { b64_json?: string; url?: string; mime?: string }[]; usage?: RemoteUsage }
    const image = data.data?.[0]
    const src = image?.b64_json ? `data:image/${image.mime === 'image/jpeg' ? 'jpeg' : image.mime === 'image/webp' ? 'webp' : 'png'};base64,${image.b64_json}` : image?.url || ''
    if (!/^https:\/\/[^\s<>"']+$/i.test(src) && !/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(src)) throw new Error('图片服务没有返回有效的 PNG、JPEG、WebP 或 HTTPS 图片')
    if (src.length > 14_000_000) throw new Error('生成图片超过素材中心 10MB 限制')
    onEvent({ image: { src, mime: src.startsWith('data:image/jpeg') ? 'image/jpeg' : src.startsWith('data:image/webp') ? 'image/webp' : 'image/png' } })
    return data.usage
  }
  const messages = request.action === 'vision' ? [
    { role: 'system', content: '你是公众号图片编辑助手。根据用户选择的任务输出准确、简洁、可直接编辑的中文结果；不要描述无法从图片确认的事实。' },
    { role: 'user', content: [
      { type: 'text', text: `${request.instruction || '生成图片替代文本和一句图注'}\n文章标题：${request.title}` },
      { type: 'image_url', image_url: { url: request.image } },
    ] },
  ] : buildMessages(request)
  const response = await remoteFetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, Accept: 'text/event-stream, application/json' },
    body: JSON.stringify({
      model: model.id,
      messages,
      temperature: request.action === 'format' ? 0.2 : 0.6,
      stream: true,
      stream_options: { include_usage: true },
      ...(request.action === 'format' ? { response_format: { type: 'json_object' } } : {}),
    }),
  }, signal, 120_000, fetchImpl)
  if (!response.ok) throw await remoteError(response)
  let usage: RemoteUsage | undefined
  if (response.headers.get('content-type')?.includes('application/json')) {
    const data = await response.json() as RemoteChunk
    const text = data.choices?.[0]?.message?.content
    if (text) onEvent({ text })
    return data.usage
  }
  if (!response.body) throw new Error('模型服务没有返回可读取的内容')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const consume = (line: string) => {
    if (!line.startsWith('data:')) return
    const payload = line.slice(5).trim()
    if (!payload || payload === '[DONE]') return
    const chunk = JSON.parse(payload) as RemoteChunk
    if (chunk.error) throw new Error(typeof chunk.error === 'string' ? chunk.error : chunk.error.message)
    if (chunk.usage) usage = chunk.usage
    const text = chunk.choices?.[0]?.delta?.content
    if (text) onEvent({ text })
  }
  const cancel = () => { void reader.cancel().catch(() => undefined) }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() ?? ''
      for (const line of lines) consume(line)
    }
    if (buffer.trim()) consume(buffer)
    if (signal?.aborted) throw new Error('已停止本次 AI 生成')
    return usage
  } catch (error) {
    if (signal?.aborted) throw new Error('已停止本次 AI 生成', { cause: error })
    throw error
  } finally { signal?.removeEventListener('abort', cancel) }
}
