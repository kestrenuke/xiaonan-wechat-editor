import { describe, expect, it } from 'vitest'
import { normalizeHttpHref } from '../src/editor/linkUtils'

describe('normalizeHttpHref', () => {
  it('保留合法 HTTP/HTTPS 链接并去除首尾空格', () => {
    expect(normalizeHttpHref('  https://example.com/path  ')).toBe('https://example.com/path')
    expect(normalizeHttpHref('http://localhost:4173')).toBe('http://localhost:4173/')
  })

  it('自动补全 www 开头地址的 HTTPS 协议', () => {
    expect(normalizeHttpHref('www.example.com/docs')).toBe('https://www.example.com/docs')
  })

  it('拒绝空值、无效地址和危险协议', () => {
    for (const value of ['', 'example.com', 'javascript:alert(1)', 'data:text/html,test', 'https://']) {
      expect(normalizeHttpHref(value)).toBeNull()
    }
  })
})
