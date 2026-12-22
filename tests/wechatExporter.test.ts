import { describe, expect, it } from 'vitest'
import { exportWechatHtml } from '../src/services/wechatExporter'
import { makeArticle } from './helpers'

describe('exportWechatHtml', () => {
  it('按段落生成适合摘要的纯文本', () => {
    const article = makeArticle()
    article.content.content = [
      { type: 'paragraph', content: [{ type: 'text', text: '第一段' }] },
      { type: 'paragraph', content: [{ type: 'text', text: '第二段' }] },
    ]
    const result = exportWechatHtml(article)
    expect(result.plainText).toBe('第一段\n第二段')
  })

  it('清除危险链接和不在白名单内的标签', () => {
    const article = makeArticle()
    article.content.content = [{ type: 'paragraph', content: [{ type: 'text', text: '危险链接', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }]
    const result = exportWechatHtml(article)
    expect(result.html).not.toContain('javascript:')
    expect(result.html).not.toContain('<script')
    expect(result.plainText).toContain('危险链接')
  })

  it('保留图片宽度、对齐和本地图片提醒', () => {
    const article = makeArticle()
    article.content.content = [{ type: 'wechatImage', attrs: { src: 'data:image/png;base64,AA==', alt: '', width: 50, alignment: 'right', isLocal: true } }]
    const result = exportWechatHtml(article)
    expect(result.html).toMatch(/width:\s*50%/)
    expect(result.html).toMatch(/margin:\s*0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+auto/)
    expect(result.warnings.some(item => item.includes('本地图片'))).toBe(true)
    expect(result.warnings.some(item => item.includes('替代文本'))).toBe(true)
  })

  it('自定义组件按原始 kind 导出公众号行内样式', () => {
    const article = makeArticle()
    article.content.content = [{ type: 'wechatBlock', attrs: { kind: 'card-qa', themeColor: '#112233' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: '自定义问题' }] }] }]
    const result = exportWechatHtml(article)
    expect(result.html).toContain('data-kind="card-qa"')
    expect(result.html).toContain('border-top:3px solid #112233')
    expect(result.plainText).toContain('自定义问题')
  })
})
