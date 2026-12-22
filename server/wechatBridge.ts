import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

interface Credentials { appId: string; appSecret: string }
interface WechatError { errcode?: number; errmsg?: string }
interface TokenResponse extends WechatError { access_token?: string; expires_in?: number }
type BridgeServer = { middlewares: { use: (path: string, handler: (request: IncomingMessage, response: ServerResponse) => void) => void } }

let credentials: Credentials | undefined
let cachedToken = ''
let tokenExpiresAt = 0
let tokenPromise: Promise<string> | undefined

async function readJson(request: IncomingMessage) {
  let body = ''
  for await (const chunk of request) {
    body += String(chunk)
    if (body.length > 15_000_000) throw new Error('请求内容超过本地接口限制')
  }
  try { return body ? JSON.parse(body) as Record<string, unknown> : {} } catch { throw new Error('请求 JSON 格式不正确') }
}

function send(response: ServerResponse, data: unknown, status = 200) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.end(JSON.stringify(data))
}

async function accessToken(forceRefresh = false) {
  if (!credentials) throw new Error('请先配置公众号 AppID 和 AppSecret')
  if (!forceRefresh && cachedToken && Date.now() < tokenExpiresAt) return cachedToken
  if (!forceRefresh && tokenPromise) return tokenPromise
  tokenPromise = (async () => {
    const current = credentials
    if (!current) throw new Error('请先配置公众号 AppID 和 AppSecret')
    const query = new URLSearchParams({ grant_type: 'client_credential', appid: current.appId, secret: current.appSecret })
    const response = await fetch(`https://api.weixin.qq.com/cgi-bin/token?${query}`, { signal: AbortSignal.timeout(20_000) })
    const data = await response.json() as TokenResponse
    if (!response.ok || data.errcode || !data.access_token) throw new Error(data.errmsg || `AccessToken 获取失败（${response.status}）`)
    cachedToken = data.access_token
    tokenExpiresAt = Date.now() + Math.max((data.expires_in ?? 7200) - 300, 300) * 1000
    return cachedToken
  })()
  try { return await tokenPromise } finally { tokenPromise = undefined }
}

async function wechatPost(path: string, body: unknown, retry = true): Promise<Record<string, unknown>> {
  const token = await accessToken()
  const response = await fetch(`https://api.weixin.qq.com${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000),
  })
  const data = await response.json() as Record<string, unknown> & WechatError
  if (retry && [40001, 40014, 42001].includes(data.errcode ?? 0)) {
    await accessToken(true)
    return wechatPost(path, body, false)
  }
  if (!response.ok || (data.errcode && data.errcode !== 0)) throw new Error(data.errmsg || `微信接口请求失败（${response.status}）`)
  return data
}

async function wechatUpload(path: string, dataUrl: string, retry = true): Promise<Record<string, unknown>> {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!match) throw new Error('图片必须为 PNG 或 JPEG Base64 格式')
  const buffer = Buffer.from(match[2], 'base64')
  if (!buffer.length) throw new Error('图片内容为空，请重新插入')
  if (buffer.length > 10 * 1024 * 1024) throw new Error('单张图片不能超过 10MB')
  const token = await accessToken()
  const form = new FormData()
  form.append('media', new Blob([buffer], { type: match[1] === 'png' ? 'image/png' : 'image/jpeg' }), `article.${match[1] === 'png' ? 'png' : 'jpg'}`)
  const response = await fetch(`https://api.weixin.qq.com${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`, { method: 'POST', body: form, signal: AbortSignal.timeout(60_000) })
  const data = await response.json() as Record<string, unknown> & WechatError
  if (retry && [40001, 40014, 42001].includes(data.errcode ?? 0)) {
    await accessToken(true)
    return wechatUpload(path, dataUrl, false)
  }
  if (!response.ok || (data.errcode && data.errcode !== 0)) throw new Error(data.errmsg || `微信图片上传失败（${response.status}）`)
  return data
}

async function replaceArticleImages(content: string) {
  const sources = Array.from(new Set(Array.from(content.matchAll(/src="(data:image\/(?:png|jpeg);base64,[^"]+)"/g), match => match[1])))
  const replacements = new Map<string, string>()
  for (const [index, source] of sources.entries()) {
    try {
      const uploaded = await wechatUpload('/cgi-bin/media/uploadimg', source)
      if (typeof uploaded.url !== 'string') throw new Error('微信正文图片接口未返回 URL')
      replacements.set(source, uploaded.url)
    } catch (error) {
      throw new Error(`第 ${index + 1}/${sources.length} 张本地图片上传失败：${error instanceof Error ? error.message : '未知错误'}`, { cause: error })
    }
  }
  let result = content
  for (const [source, url] of replacements) result = result.split(source).join(url)
  return result
}

async function articleFromInput(input: Record<string, unknown>, allowExistingCover = false) {
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  const author = typeof input.author === 'string' ? input.author.trim() : ''
  const digest = typeof input.digest === 'string' ? input.digest.trim() : ''
  const sourceUrl = typeof input.contentSourceUrl === 'string' ? input.contentSourceUrl.trim() : ''
  const cover = typeof input.cover === 'string' ? input.cover : ''
  const existingThumb = typeof input.thumbMediaId === 'string' ? input.thumbMediaId : ''
  if (!title || Array.from(title).length > 32) throw new Error('标题必填，且不能超过 32 个字')
  if (Array.from(author).length > 16) throw new Error('作者不能超过 16 个字')
  if (Array.from(digest).length > 120) throw new Error('摘要不能超过 120 个字')
  if (typeof input.content !== 'string' || !input.content) throw new Error('正文不能为空')
  if (new Blob([input.content]).size >= 15 * 1024 * 1024) throw new Error('包含本地图片的正文不能超过本地桥接限制')
  if (!cover && !(allowExistingCover && existingThumb)) throw new Error('请选择公众号封面图片')
  if (sourceUrl) {
    let parsed: URL
    try { parsed = new URL(sourceUrl) } catch { throw new Error('原文链接格式不正确') }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('原文链接需要以 http:// 或 https:// 开头')
  }
  let thumbMediaId = existingThumb
  if (cover) {
    const uploadedCover = await wechatUpload('/cgi-bin/material/add_material?type=image', cover)
    if (typeof uploadedCover.media_id !== 'string') throw new Error('封面素材上传成功但未返回 MediaID')
    thumbMediaId = uploadedCover.media_id
  }
  const content = await replaceArticleImages(input.content)
  if (/src="data:image\//.test(content)) throw new Error('正文仍包含不支持的本地图片，请删除后重新插入为 PNG/JPEG')
  if (content.length >= 20_000 || new Blob([content]).size >= 1024 * 1024) throw new Error('图片替换后的正文必须少于 2 万字符且小于 1MB')
  return {
    article_type: 'news', title, author, digest, content, content_source_url: sourceUrl, thumb_media_id: thumbMediaId,
    need_open_comment: input.needOpenComment ? 1 : 0,
    only_fans_can_comment: input.onlyFansCanComment ? 1 : 0,
  }
}

export async function handleWechatRequest(request: IncomingMessage, response: ServerResponse) {
  const path = request.url?.split('?')[0] ?? '/'
  try {
    if (path === '/status' && request.method === 'GET') { send(response, { configured: Boolean(credentials), appId: credentials?.appId ?? '' }); return }
    if (path === '/config' && request.method === 'POST') {
      const input = await readJson(request)
      const appId = typeof input.appId === 'string' ? input.appId.trim() : ''
      const appSecret = typeof input.appSecret === 'string' ? input.appSecret.trim() : ''
      if (!/^wx[a-zA-Z0-9]{16}$/.test(appId)) throw new Error('AppID 格式不正确，应以 wx 开头，共 18 位')
      if (!appSecret && (!credentials || credentials.appId !== appId)) throw new Error('首次连接或更换 AppID 时需要填写 AppSecret')
      credentials = { appId, appSecret: appSecret || credentials?.appSecret || '' }
      cachedToken = ''
      tokenExpiresAt = 0
      send(response, { configured: true, appId })
      return
    }
    if (path === '/test' && request.method === 'POST') { await accessToken(); send(response, { connected: true }); return }
    if (path === '/drafts/add' && request.method === 'POST') {
      send(response, await wechatPost('/cgi-bin/draft/add', { articles: [await articleFromInput(await readJson(request))] }))
      return
    }
    if (path === '/drafts/update' && request.method === 'POST') {
      const input = await readJson(request)
      if (typeof input.mediaId !== 'string' || !input.mediaId) throw new Error('缺少要更新的草稿 MediaID')
      send(response, await wechatPost('/cgi-bin/draft/update', { media_id: input.mediaId, index: 0, articles: await articleFromInput(input, true) }))
      return
    }
    if (path === '/drafts/delete' && request.method === 'POST') {
      const input = await readJson(request)
      if (typeof input.mediaId !== 'string' || !input.mediaId) throw new Error('缺少要删除的草稿 MediaID')
      send(response, await wechatPost('/cgi-bin/draft/delete', { media_id: input.mediaId }))
      return
    }
    if (path === '/materials' && request.method === 'POST') {
      const input = await readJson(request)
      const offset = Math.max(0, Number(input.offset) || 0)
      const count = Math.min(20, Math.max(1, Number(input.count) || 10))
      send(response, await wechatPost('/cgi-bin/material/batchget_material', { type: 'image', offset, count }))
      return
    }
    if (path === '/materials/delete' && request.method === 'POST') {
      const input = await readJson(request)
      if (typeof input.mediaId !== 'string' || !input.mediaId) throw new Error('缺少要删除的素材 MediaID')
      send(response, await wechatPost('/cgi-bin/material/del_material', { media_id: input.mediaId }))
      return
    }
    if (path === '/drafts' && request.method === 'POST') {
      const input = await readJson(request)
      const offset = Math.max(0, Number(input.offset) || 0)
      const count = Math.min(20, Math.max(1, Number(input.count) || 10))
      send(response, await wechatPost('/cgi-bin/draft/batchget', { offset, count, no_content: 0 }))
      return
    }
    send(response, { error: '未知的公众号接口' }, 404)
  } catch (error) {
    send(response, { error: error instanceof Error ? error.message : '公众号接口处理失败' }, 400)
  }
}

function registerWechat(server: BridgeServer) {
  server.middlewares.use('/api/wechat', (request, response) => { void handleWechatRequest(request, response) })
}

export function wechatBridge(): Plugin {
  return { name: 'xiaonan-wechat-bridge', configureServer: registerWechat, configurePreviewServer: registerWechat }
}
