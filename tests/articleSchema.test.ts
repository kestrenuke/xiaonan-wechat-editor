import { describe, expect, it } from 'vitest'
import { normalizeArticle } from '../src/services/articleSchema'
import { makeArticle } from './helpers'
import { themes } from '../src/editor/themes'
describe('normalizeArticle', () => {
  it('保留有效草稿并补全缺失的主题设置', () => {
    const article = makeArticle()
    const normalized = normalizeArticle({ ...article, theme: { primary: '#112233' } })
    expect(normalized.title).toBe('测试文章')
    expect(normalized.theme.primary).toBe('#112233')
    expect(normalized.theme.fontSize).toBe(themes[0].fontSize)
    expect(normalized.updatedAt).toBe(123)
  })

  it('限制异常的主题数值和颜色', () => {
    const article = makeArticle()
    article.theme = { ...article.theme, primary: 'red', fontSize: 99, lineHeight: -2 }
    const normalized = normalizeArticle(article)
    expect(normalized.theme.primary).toBe(themes[0].primary)
    expect(normalized.theme.fontSize).toBe(24)
    expect(normalized.theme.lineHeight).toBe(1.2)
  })

  it.each([
    ['版本', { ...makeArticle(), version: 2 }],
    ['未知节点', { ...makeArticle(), content: { type: 'doc', content: [{ type: 'unknownNode' }] } }],
    ['无效正文', { ...makeArticle(), content: { type: 'paragraph' } }],
    ['空标题', { ...makeArticle(), title: '  ' }],
  ])('拒绝无效草稿：%s', (_, value) => {
    expect(() => normalizeArticle(value)).toThrow()
  })
})
