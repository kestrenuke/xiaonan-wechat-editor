import { createServer } from 'node:http'
import type { ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { authorizeLocalApi, localTokenHtml } from './localSecurity.ts'
import { handleWechatRequest } from './wechatBridge.ts'
import { handleKimiCodeRequest } from './kimiCodeBridge.ts'
import { handleAiRequest } from './aiBridge.ts'

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
const distRoot = resolve(process.cwd(), 'dist')
const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
}

function commonHeaders(response: ServerResponse) {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.setHeader('X-Frame-Options', 'SAMEORIGIN')
}

async function serveIndex(response: ServerResponse) {
  const html = await readFile(resolve(distRoot, 'index.html'), 'utf8')
  response.statusCode = 200
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.setHeader('Cache-Control', 'no-cache')
  response.end(html.replace('</head>', `${localTokenHtml()}</head>`))
}

const server = createServer(async (request, response) => {
  commonHeaders(response)
  try {
    const pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname)
    if (pathname.startsWith('/api/')) {
      authorizeLocalApi(request)
      if (pathname === '/api/wechat' || pathname.startsWith('/api/wechat/')) {
        request.url = request.url?.slice('/api/wechat'.length) || '/'
        await handleWechatRequest(request, response)
        return
      }
      if (pathname === '/api/ai' || pathname.startsWith('/api/ai/')) {
        await handleAiRequest(request, response)
        return
      }
      if (pathname === '/api/kimi-code') {
        request.url = '/'
        await handleKimiCodeRequest(request, response)
        return
      }
      response.statusCode = 404
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify({ error: '未知的本地接口' }))
      return
    }
    if (!['GET', 'HEAD'].includes(request.method || '')) {
      response.statusCode = 405
      response.end('Method Not Allowed')
      return
    }
    const filePath = resolve(distRoot, `.${pathname}`)
    if (filePath !== distRoot && !filePath.startsWith(`${distRoot}${sep}`)) {
      response.statusCode = 403
      response.end('Forbidden')
      return
    }
    try {
      const info = await stat(filePath)
      if (!info.isFile()) throw new Error('Not a file')
      const body = await readFile(filePath)
      response.statusCode = 200
      response.setHeader('Content-Type', mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream')
      response.setHeader('Cache-Control', pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
      response.end(request.method === 'HEAD' ? undefined : body)
    } catch {
      if (extname(pathname)) {
        response.statusCode = 404
        response.end('Not Found')
      } else await serveIndex(response)
    }
  } catch (error) {
    response.statusCode = 403
    response.setHeader('Content-Type', 'application/json; charset=utf-8')
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : '请求处理失败' }))
  }
})

server.listen(port, host, () => {
  console.log(`小南编辑器已启动：http://${host}:${port}`)
  console.log('公众号和本机 Kimi 接口已就绪；按 Ctrl+C 停止服务。')
})
