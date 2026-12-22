import { describe, expect, it } from 'vitest'
import { checkArticleForPublish } from '../src/services/publishCheck'
import { createSvgScene, createSvgSceneNode } from '../src/editor/svgScene'
import { makeArticle } from './helpers'

describe('发布前检查', () => {
  it('识别本机图片、热区重叠和过长编排，并提供定位索引', () => {
    const article = makeArticle()
    const scene = createSvgScene('popup', {
      mediaUrl: 'https://example.com/media.mp4',
      items: [
        { id: 'a', label: 'A', title: '第一个', text: '内容', image: 'data:image/png;base64,aGVsbG8=', hotspot: { x: 30, y: 30 }, correct: false },
        { id: 'b', label: 'B', title: '第二个', text: '内容', image: '', hotspot: { x: 32, y: 32 }, correct: false },
      ],
    })
    scene.steps[0].delay = 20_000
    article.content.content = [createSvgSceneNode(scene)]
    const issues = checkArticleForPublish(article)
    expect(issues.some(issue => issue.message.includes('本机图片'))).toBe(true)
    expect(issues.some(issue => issue.message.includes('热区距离过近'))).toBe(true)
    expect(issues.every(issue => issue.nodeIndex === 0)).toBe(true)
  })

  it('拒绝无效媒体地址，但不把静态降级当作真机通过', () => {
    const article = makeArticle()
    const scene = createSvgScene('unlock-media')
    scene.mediaUrl = 'javascript:alert(1)'
    article.content.content = [createSvgSceneNode(scene)]
    const issues = checkArticleForPublish(article)
    expect(issues.some(issue => issue.severity === 'error' && issue.message.includes('媒体地址无效'))).toBe(true)
    expect(issues.some(issue => issue.message.includes('仍需公众号后台与微信真机验收'))).toBe(true)
  })

  it('HTTPS 正文图片和有效场景没有结构错误', () => {
    const article = makeArticle()
    article.content.content = [
      { type: 'wechatImage', attrs: { src: 'https://example.com/image.png', alt: '替代文本' } },
      createSvgSceneNode(createSvgScene('expand')),
    ]
    expect(checkArticleForPublish(article).some(issue => issue.severity === 'error')).toBe(false)
  })
})
