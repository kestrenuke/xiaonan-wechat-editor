import { describe, expect, it } from 'vitest'
import { authorizeLocalApi, localApiToken } from '../server/localSecurity'
import type { IncomingMessage } from 'node:http'

function request(headers: Record<string, string>, method = 'POST') {
  return { headers, method } as IncomingMessage
}

describe('local API security', () => {
  it('接受同源且带正确令牌的 JSON 请求', () => {
    expect(() => authorizeLocalApi(request({ host: '127.0.0.1:4173', origin: 'http://127.0.0.1:4173', 'x-xiaonan-token': localApiToken, 'content-type': 'application/json' }))).not.toThrow()
  })

  it('拒绝缺失令牌、跨来源和非 JSON 写入', () => {
    expect(() => authorizeLocalApi(request({ host: '127.0.0.1:4173', 'content-type': 'application/json' }))).toThrow('令牌')
    expect(() => authorizeLocalApi(request({ host: '127.0.0.1:4173', origin: 'https://example.com', 'x-xiaonan-token': localApiToken, 'content-type': 'application/json' }))).toThrow('跨来源')
    expect(() => authorizeLocalApi(request({ host: '127.0.0.1:4173', 'x-xiaonan-token': localApiToken, 'content-type': 'text/plain' }))).toThrow('JSON')
  })
})
