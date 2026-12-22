import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { blockTemplates } from '../src/editor/templates/blocks'
import { articleTemplates } from '../src/editor/templates/articles'
import { svgSceneTemplates } from '../src/editor/templates/svgScenes'
import { exportWechatHtml } from '../src/services/wechatExporter'
import { makeArticle } from './helpers'

function collectText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? ''
  return (node.content ?? []).map(collectText).join('')
}

const blockIds = new Set(blockTemplates.map(item => item.id))

describe('单样式模板', () => {
  it('ID 唯一，元数据完整', () => {
    expect(blockIds.size).toBe(blockTemplates.length)
    for (const item of blockTemplates) {
      expect(item.name.trim()).not.toBe('')
      expect(item.description.trim()).not.toBe('')
      expect(item.accent).toMatch(/^#[0-9a-fA-F]{6}$/)
      expect(item.content.type).toBe('wechatBlock')
      expect(item.content.attrs?.kind).toBeTruthy()
      expect(collectText(item.content).trim()).not.toBe('')
    }
  })

  it('新增组件可通过公众号导出生成行内样式', () => {
    for (const item of blockTemplates) {
      const article = makeArticle()
      article.content = { type: 'doc', content: [structuredClone(item.content)] }
      const result = exportWechatHtml(article)
      expect(result.html).toContain(`data-kind="${item.content.attrs?.kind}"`)
      expect(result.html).toContain('style=')
      expect(result.plainText.trim()).not.toBe('')
    }
  })

  it('覆盖常见公众号内容场景', () => {
    const names = blockTemplates.map(item => item.name)
    for (const expected of ['金句卡片', '人物名片', '问答卡片', '三栏数据卡', '行动按钮卡', '留言互动卡', '简约纸本封面', '黑底金句海报']) {
      expect(names).toContain(expected)
    }
  })
})

describe('全文模板', () => {
  it('ID 唯一，根节点和正文完整', () => {
    const ids = articleTemplates.map(item => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of articleTemplates) {
      expect(item.content.type).toBe('doc')
      expect(item.content.content?.length).toBeGreaterThan(0)
      expect(collectText(item.content).trim()).not.toBe('')
    }
  })

  it('新年声浪企划包含八组场景和完整音频配置', () => {
    const template = articleTemplates.find(item => item.id === 'svg-new-year-soundwave')!
    const scenes = (template.content.content ?? []).filter(node => node.type === 'svgScene')
    expect(scenes).toHaveLength(8)
    const kinds = scenes.map(scene => scene.attrs?.config.kind)
    expect(kinds).toEqual(expect.arrayContaining(['draw-line', 'audio-player', 'audio-switch', 'selector-expand', 'countdown', 'audio-expand', 'fireworks', 'quiz-poster']))
    const audioScenes = scenes.filter(scene => String(scene.attrs?.config.kind).startsWith('audio-'))
    expect(audioScenes).toHaveLength(3)
    for (const scene of audioScenes) {
      expect(scene.attrs?.config.audio.title).toBeTruthy()
      expect(scene.attrs?.config.audio.artist).toBeTruthy()
      expect(scene.attrs?.config.audio.fallback).toBeTruthy()
      expect(scene.attrs?.config.audio.provider).toBe('none')
    }
  })
})

describe('模板引用关系', () => {
  it('全文模板引用的单样式都存在', () => {
    for (const template of articleTemplates) {
      const blocks = (template.content.content ?? []).filter(node => node.type === 'wechatBlock')
      expect(blocks.length).toBeGreaterThan(0)
      for (const block of blocks) {
        const kind = String(block.attrs?.kind ?? '')
        const source = blockTemplates.find(item => item.content.attrs?.kind === kind)
        expect(source, `${template.name} 引用的 ${kind} 不存在`).toBeTruthy()
      }
    }
  })

  it('互动全文模板引用的组合场景都可导出静态兼容版', () => {
    for (const id of ['svg-product-launch', 'svg-annual-report', 'svg-brand-gallery', 'svg-cross-year-project', 'svg-new-year-soundwave']) {
      const template = articleTemplates.find(item => item.id === id)!
      const scenes = (template.content.content ?? []).filter(node => node.type === 'svgScene')
      expect(scenes.length).toBeGreaterThanOrEqual(2)
      for (const scene of scenes) {
        const source = svgSceneTemplates.find(item => item.content.attrs?.config.kind === scene.attrs?.config.kind)
        expect(source, `${template.name} 引用的场景不存在`).toBeTruthy()
        const article = makeArticle()
        article.content = { type: 'doc', content: [structuredClone(scene)] }
        const result = exportWechatHtml(article, { svgMode: 'static' })
        expect(result.html).toContain(`data-kind="${scene.attrs?.config.kind}"`)
        expect(result.html).toContain('静态兼容版')
        expect(result.html).not.toContain('<svg')
      }
    }
  })
})
