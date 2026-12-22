import type { JSONContent } from '@tiptap/core'
import type { ArticleDocument, ArticleTheme, BlockKind } from '../types/article'
import { themes } from '../editor/themes'
import { normalizeSvgScene } from '../editor/svgScene'

const nodeTypes = new Set(['doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'horizontalRule', 'hardBreak', 'codeBlock', 'wechatBlock', 'wechatImage', 'svgScene'])
const markTypes = new Set(['bold', 'italic', 'underline', 'strike', 'code', 'link', 'highlight', 'textStyle'])
const colorPattern = /^#[0-9a-f]{6}$/i
const cloneJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function validColor(value: unknown, fallback: string) {
  return typeof value === 'string' && colorPattern.test(value) ? value : fallback
}

function validNumber(value: unknown, fallback: number, min: number, max: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

export function normalizeTheme(value: unknown): ArticleTheme {
  const input = value && typeof value === 'object' ? value as Partial<ArticleTheme> : {}
  const fallback = themes[0]
  return {
    id: typeof input.id === 'string' ? input.id.slice(0, 60) : fallback.id,
    name: typeof input.name === 'string' ? input.name.slice(0, 60) : fallback.name,
    primary: validColor(input.primary, fallback.primary),
    heading: validColor(input.heading, fallback.heading),
    text: validColor(input.text, fallback.text),
    muted: validColor(input.muted, fallback.muted),
    background: validColor(input.background, fallback.background),
    fontSize: validNumber(input.fontSize, fallback.fontSize, 12, 24),
    lineHeight: validNumber(input.lineHeight, fallback.lineHeight, 1.2, 3),
    letterSpacing: validNumber(input.letterSpacing, fallback.letterSpacing, 0, 5),
    paragraphSpacing: validNumber(input.paragraphSpacing, fallback.paragraphSpacing, 0, 48),
  }
}

function validateNode(node: unknown, depth: number, counter: { count: number }): asserts node is JSONContent {
  if (!node || typeof node !== 'object') throw new Error('正文包含无效节点')
  if (depth > 40 || ++counter.count > 20_000) throw new Error('正文结构过于复杂，请拆分文章后重试')
  const value = node as JSONContent
  if (typeof value.type !== 'string' || !nodeTypes.has(value.type)) throw new Error(`草稿包含暂不支持的内容类型：${value.type || '未知'}`)
  if (value.type === 'doc' && !Array.isArray(value.content)) throw new Error('草稿正文结构不完整')
  if (value.type === 'text' && typeof value.text !== 'string') throw new Error('正文文本节点无效')
  if (value.type === 'svgScene') {
    if (value.content?.length) throw new Error('SVG 场景不能包含嵌套正文')
    normalizeSvgScene(value.attrs?.config)
  }
  if (value.marks !== undefined) {
    if (!Array.isArray(value.marks)) throw new Error('正文文字格式无效')
    for (const mark of value.marks) {
      if (!mark || typeof mark !== 'object' || typeof mark.type !== 'string' || !markTypes.has(mark.type)) throw new Error('草稿包含不支持的文字格式')
    }
  }
  if (value.content !== undefined) {
    if (!Array.isArray(value.content)) throw new Error('正文节点内容无效')
    for (const child of value.content) validateNode(child, depth + 1, counter)
  }
}

function normalizeSceneNodes(node: JSONContent) {
  if (node.type === 'svgScene') node.attrs = { config: normalizeSvgScene(node.attrs?.config) }
  node.content?.forEach(normalizeSceneNodes)
}

export function normalizeArticle(value: unknown): ArticleDocument {
  if (!value || typeof value !== 'object') throw new Error('文件不是有效的小南编辑器草稿')
  const input = value as Partial<ArticleDocument>
  if (input.version !== 1) throw new Error('暂不支持这个草稿版本')
  if (typeof input.title !== 'string' || !input.title.trim()) throw new Error('草稿标题不能为空')
  if (Array.from(input.title).length > 100) throw new Error('草稿标题不能超过 100 个字')
  if (input.content?.type !== 'doc') throw new Error('草稿正文根节点必须是 doc')
  validateNode(input.content, 0, { count: 0 })
  const content = cloneJson(input.content)
  normalizeSceneNodes(content)
  return {
    version: 1,
    title: input.title.trim(),
    content,
    theme: normalizeTheme(input.theme),
    updatedAt: typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt) ? input.updatedAt : Date.now(),
  }
}

const blockGroups = new Set<BlockKind>(['heading', 'card', 'quote', 'notice', 'steps', 'divider', 'follow', 'cover', 'aurora', 'poster', 'stats', 'compare', 'timeline', 'interactive'])

export function blockCategory(kind: string): BlockKind {
  const base = kind.split('-')[0]
  if (base === 'list') return 'card'
  return blockGroups.has(base as BlockKind) ? base as BlockKind : 'card'
}

export function blockCategoryFromContent(content: JSONContent): BlockKind {
  if (content.type === 'svgScene') return 'interactive'
  return blockCategory(String(content.attrs?.kind ?? 'card'))
}

export function normalizeBlockContent(value: unknown): JSONContent {
  if (!value || typeof value !== 'object') throw new Error('组件内容无效')
  const input = value as JSONContent
  validateNode(input, 0, { count: 0 })
  if (input.type === 'svgScene') return { type: 'svgScene', attrs: { config: normalizeSvgScene(input.attrs?.config) } }
  if (input.type !== 'wechatBlock' || !Array.isArray(input.content) || input.content.length === 0) throw new Error('只有样式块或 SVG 场景可以保存为组件')
  const content = cloneJson(input)
  const kind = typeof content.attrs?.kind === 'string' && /^[a-z][a-z0-9-]{0,39}$/i.test(content.attrs.kind) ? content.attrs.kind : 'card'
  const themeColor = validColor(content.attrs?.themeColor, '')
  content.attrs = { kind, themeColor }
  return content
}
