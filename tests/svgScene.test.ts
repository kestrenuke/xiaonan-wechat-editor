import { describe, expect, it } from 'vitest'
import { createSvgScene, createSvgSceneNode, normalizeSvgScene, sceneBaseKind } from '../src/editor/svgScene'
import { svgSceneTemplates } from '../src/editor/templates/svgScenes'
import { exportWechatHtml } from '../src/services/wechatExporter'
import { normalizeArticle, normalizeBlockContent } from '../src/services/articleSchema'
import { useUserPreferences } from '../src/services/userPreferences'
import { makeArticle } from './helpers'

describe('SVG 场景引擎', () => {
  it('提供 25 类可复用互动模板', () => {
    expect(svgSceneTemplates).toHaveLength(25)
    expect(new Set(svgSceneTemplates.map(template => template.id)).size).toBe(25)
    for (const template of svgSceneTemplates) {
      expect(template.category).toBe('interactive')
      expect(template.content.type).toBe('svgScene')
      expect(template.content.attrs?.config.items.length).toBeGreaterThan(0)
    }
  })

  it('限制素材、文本与热区，移除危险图片地址', () => {
    const scene = createSvgScene('popup')
    const normalized = normalizeSvgScene({
      ...scene,
      accent: 'javascript:alert(1)',
      duration: 99999,
      items: Array.from({ length: 9 }, (_, index) => ({ ...scene.items[0], id: `item-${index}`, image: index === 0 ? 'javascript:alert(1)' : 'http://unsafe.test/a.png', hotspot: { x: 900, y: -5 } })),
    })
    expect(normalized.items).toHaveLength(6)
    expect(normalized.accent).toBe('#7257e8')
    expect(normalized.duration).toBe(5000)
    expect(normalized.items[0].image).toBe('')
    expect(normalized.items[0].hotspot).toEqual({ x: 95, y: 8 })
  })

  it('答题场景始终只有一个正确答案', () => {
    const scene = createSvgScene('quiz')
    const normalized = normalizeSvgScene({ ...scene, items: scene.items.map(item => ({ ...item, correct: true })) })
    expect(normalized.items.filter(item => item.correct)).toHaveLength(1)
  })

  it.each(svgSceneTemplates.map(template => [template.name, template] as const))('互动导出保持受控 SVG 结构：%s', (_, template) => {
    const article = makeArticle()
    article.content.content = [JSON.parse(JSON.stringify(template.content))]
    const result = exportWechatHtml(article)
    expect(result.html).toContain('<svg')
    expect(result.html).not.toMatch(/<script|on(?:click|touchstart|load)\s*=|javascript:/i)
    const kind = sceneBaseKind(template.content.attrs?.config.kind)
    const expectedTag = kind === 'sequence' || kind === 'draw-line' ? '<animatemotion' : kind === 'parallax' || kind === 'countdown' || kind === 'fireworks' ? '<animatetransform' : ['switch', 'selector', 'popup', 'quiz'].includes(kind) ? '<set' : kind === 'expand' ? '<animate' : null
    if (expectedTag) expect(result.html.toLowerCase()).toContain(expectedTag)
    expect(result.html).toContain(template.content.attrs?.config.title)
    const expectedText = template.content.attrs?.config.kind === 'audio-player' ? template.content.attrs?.config.audio.title : template.content.attrs?.config.items[0].title
    expect(result.plainText).toContain(expectedText)
    expect(result.warnings.join('')).toContain('SVG 互动场景')
  })

  it('原生动画导出保留描边、位移和粒子属性', () => {
    for (const kind of ['countdown', 'fireworks', 'draw-line'] as const) {
      const article = makeArticle()
      article.content.content = [createSvgSceneNode(createSvgScene(kind))]
      const html = exportWechatHtml(article).html
      if (kind === 'fireworks') expect(html).not.toContain('stroke-dasharray')
      else expect(html).toContain('stroke-dasharray')
      if (kind === 'countdown') expect(html).toContain('type="scale"')
      if (kind === 'fireworks') expect(html).toContain('type="translate"')
      if (kind === 'draw-line') {
        expect(html).toContain('stroke-dashoffset')
        expect(html).toContain('<animateMotion')
      }
    }
  })

  it('静态兼容版展开所有核心内容且不包含 SVG', () => {
    const article = makeArticle()
    article.content.content = svgSceneTemplates.slice(0, 3).map(template => JSON.parse(JSON.stringify(template.content)))
    const result = exportWechatHtml(article, { svgMode: 'static' })
    expect(result.html).not.toContain('<svg')
    expect(result.html).toContain('静态兼容版')
    for (const template of svgSceneTemplates.slice(0, 3)) {
      for (const item of template.content.attrs?.config.items ?? []) expect(result.html).toContain(item.title)
    }
  })

  it('同文多个场景的动画与热区 ID 相互隔离', () => {
    const article = makeArticle()
    article.content.content = [createSvgSceneNode(createSvgScene('expand')), createSvgSceneNode(createSvgScene('expand'))]
    const html = exportWechatHtml(article).html
    const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), match => match[1])
    expect(ids.length).toBeGreaterThan(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('草稿和我的组件支持 SVG 场景', () => {
    const node = createSvgSceneNode(createSvgScene('selector'))
    const article = makeArticle()
    article.content.content = [node]
    expect(normalizeArticle(article).content.content?.[0].type).toBe('svgScene')
    expect(normalizeBlockContent(node).type).toBe('svgScene')
    const { saveCustomBlock, deleteCustomBlock } = useUserPreferences()
    const saved = saveCustomBlock(`互动组件-${Date.now()}`, node)
    expect(saved.category).toBe('interactive')
    expect(saved.content.attrs?.config.kind).toBe('selector')
    expect(deleteCustomBlock(saved.id)).toBe(true)
  })
})
