import type { JSONContent } from '@tiptap/core'
import type { ArticleDocument, SvgSceneKind } from '../types/article'
import { blockTemplates } from './templates/blocks'
import { createSvgScene } from './svgScene'
import { normalizeArticle } from '../services/articleSchema'

export interface AiLayoutResult { article: ArticleDocument; summary: string }
const allowedScenes = new Set<SvgSceneKind>(['expand', 'switch', 'selector', 'countdown', 'draw-line'])
const clean = (value: unknown, fallback: string, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit) || fallback

function replaceText(node: JSONContent, values: string[], cursor: { index: number }) {
  if (node.type === 'text') {
    node.text = values[cursor.index]
    delete node.marks
    cursor.index += 1
  }
  node.content?.forEach(child => replaceText(child, values, cursor))
}
function textNodeCount(node: JSONContent): number {
  return (node.type === 'text' ? 1 : 0) + (node.content?.reduce((sum, child) => sum + textNodeCount(child), 0) ?? 0)
}

export function parseAiLayout(output: string, current: ArticleDocument): AiLayoutResult {
  const trimmed = output.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let input: { title?: unknown; summary?: unknown; blocks?: unknown }
  try { input = JSON.parse(trimmed) } catch { throw new Error('AI 返回的不是有效 JSON，请重试或换用支持结构化输出的模型') }
  if (!input || !Array.isArray(input.blocks) || !input.blocks.length || input.blocks.length > 24) throw new Error('排版方案必须包含 1—24 个组件')
  let sceneCount = 0
  const content = input.blocks.map((block, index): JSONContent => {
    if (!block || typeof block !== 'object') throw new Error(`第 ${index + 1} 个组件无效`)
    const value = block as { type?: string; text?: unknown; templateId?: string; values?: unknown; config?: Record<string, unknown> }
    if (value.type === 'paragraph') {
      const text = clean(value.text, '', 2000)
      if (!text) throw new Error(`第 ${index + 1} 个正文组件没有文字`)
      return { type: 'paragraph', content: [{ type: 'text', text }] }
    }
    if (value.type === 'template') {
      const template = blockTemplates.find(item => item.id === value.templateId)
      if (!template) throw new Error(`第 ${index + 1} 个组件使用了未允许的模板`)
      if (!Array.isArray(value.values)) throw new Error(`模板“${template.name}”缺少文字`)
      const expected = textNodeCount(template.content)
      if (value.values.length !== expected) throw new Error(`模板“${template.name}”需要 ${expected} 段文字`)
      const values = value.values.map(item => clean(item, '', 1000))
      if (values.some(item => !item)) throw new Error(`模板“${template.name}”存在空白文字`)
      const node = structuredClone(template.content)
      replaceText(node, values, { index: 0 })
      return node
    }
    if (value.type === 'svgScene') {
      sceneCount += 1
      if (sceneCount > 2) throw new Error('每篇排版最多包含 2 个 SVG 场景')
      const config = value.config ?? {}
      const kind = typeof config.kind === 'string' ? config.kind as SvgSceneKind : 'expand'
      if (!allowedScenes.has(kind)) throw new Error('AI 排版包含未允许的 SVG 场景类型')
      if (!Array.isArray(config.items) || !config.items.length || config.items.length > 4) throw new Error('SVG 场景必须包含 1—4 个条目')
      const items = config.items.map((item, itemIndex) => ({
        id: `item-${itemIndex + 1}`,
        label: clean(item?.label, '01', 40),
        title: clean(item?.title, '未命名条目', 100),
        text: clean(item?.text, '请补充条目正文', 1200),
        image: '',
        hotspot: { x: 50, y: 50, width: 32, height: 32, locked: false },
        correct: itemIndex === 0,
      }))
      return { type: 'svgScene', attrs: { config: createSvgScene(kind, {
        name: clean(config.name, 'AI 互动场景', 60),
        title: clean(config.title, current.title, 100),
        subtitle: clean(config.subtitle, '', 240),
        triggerLabel: clean(config.triggerLabel, '点击查看', 60),
        accent: clean(config.accent, current.theme.primary, 20),
        intent: clean(config.intent, 'AI 辅助排版生成的可编辑互动场景', 120),
        items,
      }) } }
    }
    throw new Error(`第 ${index + 1} 个组件类型不受支持`)
  })
  const article = normalizeArticle({
    version: 1,
    title: clean(input.title, current.title, 100),
    content: { type: 'doc', content },
    theme: current.theme,
    updatedAt: Date.now(),
  } satisfies ArticleDocument)
  return { article, summary: clean(input.summary, '已按文章结构生成可编辑排版方案。', 160) }
}
