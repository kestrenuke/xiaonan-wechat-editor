import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

export const localApiToken = randomBytes(32).toString('base64url')

export function localTokenMeta() {
  return { tag: 'meta', attrs: { name: 'xiaonan-local-token', content: localApiToken }, injectTo: 'head' as const }
}

export function localTokenHtml() {
  return `<meta name="xiaonan-local-token" content="${localApiToken}">`
}

export function authorizeLocalApi(request: IncomingMessage) {
  const origin = request.headers.origin
  if (origin) {
    let originHost: string
    try { originHost = new URL(origin).host } catch { throw new Error('请求来源无效') }
    if (originHost !== request.headers.host) throw new Error('已拒绝跨来源的本地接口请求')
  }
  if (request.headers['x-xiaonan-token'] !== localApiToken) throw new Error('本地接口访问令牌无效，请刷新编辑器页面')
  if (request.method === 'POST' && !request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
    throw new Error('本地接口仅接受 JSON 请求')
  }
}

function registerSecurity(server: { middlewares: { use: (path: string, handler: (request: IncomingMessage, response: ServerResponse, next: () => void) => void) => void } }) {
  server.middlewares.use('/api', (request, response, next) => {
    try {
      authorizeLocalApi(request)
      next()
    } catch (error) {
      response.statusCode = 403
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.setHeader('Cache-Control', 'no-store')
      response.end(JSON.stringify({ error: error instanceof Error ? error.message : '本地接口访问被拒绝' }))
    }
  })
}

export function localApiSecurity(): Plugin {
  return {
    name: 'xiaonan-local-api-security',
    apply: 'serve',
    transformIndexHtml: { order: 'post', handler: () => [localTokenMeta()] },
    configureServer: registerSecurity,
    configurePreviewServer: registerSecurity,
  }
}
