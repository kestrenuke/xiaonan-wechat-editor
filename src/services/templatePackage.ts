import type { JSONContent } from '@tiptap/core'
import type { ArticleDocument, BlockTemplate } from '../types/article'
import type { TemplatePackageAsset, XiaonanTemplatePackage } from '../types/creative'
import { blockCategoryFromContent, normalizeArticle, normalizeBlockContent, normalizeTheme } from './articleSchema'
import { saveImageAsset } from './assetStorage'

const dangerousContent = /<\s*\/?\s*(?:script|svg|iframe|object|embed)\b|javascript\s*:|\son[a-z]+\s*=/i
const dataImage = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function scanStrings(value: unknown): void {
  if (typeof value === 'string' && dangerousContent.test(value)) throw new Error('模板包包含可执行 HTML、任意 SVG 或危险链接，已拒绝导入')
  if (Array.isArray(value)) { value.forEach(scanStrings); return }
  if (value && typeof value === 'object') Object.values(value).forEach(scanStrings)
}

function text(value: unknown, fallback: string, limit: number) {
  return (typeof value === 'string' ? value.trim() : '').slice(0, limit) || fallback
}

function normalizePackageAssets(value: unknown): TemplatePackageAsset[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 6) throw new Error('模板包最多携带 6 张图片')
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || typeof item.src !== 'string' || !dataImage.test(item.src) || item.src.length > 1_500_000) throw new Error(`模板包第 ${index + 1} 张图片无效或过大`)
    return {
      id: text(item.id, `asset-${index + 1}`, 80).replace(/[^a-z0-9_-]/gi, '-'),
      name: text(item.name, `模板图片 ${index + 1}`, 80),
      src: item.src,
      width: typeof item.width === 'number' ? Math.max(0, Math.round(item.width)) : 0,
      height: typeof item.height === 'number' ? Math.max(0, Math.round(item.height)) : 0,
    }
  })
}

export function parseTemplatePackage(value: unknown): XiaonanTemplatePackage {
  if (!value || typeof value !== 'object') throw new Error('文件不是有效的小南模板包')
  const input = value as Partial<XiaonanTemplatePackage>
  if (input.format !== 'xiaonan-template' || input.version !== 1) throw new Error('模板包格式或版本不受支持')
  if (!['block', 'article', 'bundle'].includes(input.kind || '')) throw new Error('模板包类型无效')
  scanStrings(input)
  const assets = normalizePackageAssets(input.assets)
  const result: XiaonanTemplatePackage = {
    format: 'xiaonan-template', version: 1,
    id: text(input.id, `template-${crypto.randomUUID()}`, 100).replace(/[^a-z0-9_-]/gi, '-'),
    name: text(input.name, '未命名模板', 80),
    description: text(input.description, '社区分享模板', 240),
    author: text(input.author, '社区贡献者', 80),
    kind: input.kind as XiaonanTemplatePackage['kind'],
    createdAt: typeof input.createdAt === 'number' && Number.isFinite(input.createdAt) ? input.createdAt : Date.now(),
    assets,
  }
  if (input.kind === 'block' || input.kind === 'bundle') {
    if (!input.block) throw new Error('模板包缺少组件内容')
    const content = normalizeBlockContent(input.block.content)
    result.block = {
      id: text(input.block.id, 'shared-block', 100),
      name: text(input.block.name, result.name, 24),
      description: text(input.block.description, result.description, 240),
      category: blockCategoryFromContent(content),
      accent: typeof input.block.accent === 'string' && /^#[0-9a-f]{6}$/i.test(input.block.accent) ? input.block.accent : '#7257e8',
      content,
    }
  }
  if (input.kind === 'article') {
    if (!input.article) throw new Error('全文模板包缺少文章内容')
    result.article = normalizeArticle(input.article)
  }
  if (input.kind === 'bundle') {
    if (!input.theme) throw new Error('组合模板包缺少主题')
    result.theme = normalizeTheme(input.theme)
  }
  return result
}

export function serializeTemplatePackage(value: XiaonanTemplatePackage) {
  const normalized = parseTemplatePackage(value)
  const json = JSON.stringify(normalized, null, 2)
  if (new TextEncoder().encode(json).length > 8 * 1024 * 1024) throw new Error('模板包超过 8MB，请减少图片或压缩后重试')
  return json
}

function collectNodeAssets(node: JSONContent, assets: Map<string, TemplatePackageAsset>) {
  if (node.type === 'wechatImage' && typeof node.attrs?.src === 'string' && dataImage.test(node.attrs.src)) {
    const src = node.attrs.src
    assets.set(src, { id: `image-${assets.size + 1}`, name: String(node.attrs.alt || `图片 ${assets.size + 1}`), src, width: 0, height: 0 })
  }
  if (node.type === 'svgScene') {
    const config = node.attrs?.config
    for (const item of config?.items || []) {
      if (dataImage.test(item.image || '')) assets.set(item.image, { id: `image-${assets.size + 1}`, name: item.title || `场景图片 ${assets.size + 1}`, src: item.image, width: 0, height: 0 })
    }
    if (dataImage.test(config?.audio?.cover || '')) assets.set(config.audio.cover, { id: `image-${assets.size + 1}`, name: config.audio.title || '音频封面', src: config.audio.cover, width: 0, height: 0 })
  }
  node.content?.forEach(child => collectNodeAssets(child, assets))
}

function assetsFromContent(content: JSONContent) {
  const assets = new Map<string, TemplatePackageAsset>()
  collectNodeAssets(content, assets)
  if (assets.size > 6) throw new Error('单个模板包最多导出 6 张内嵌图片，请先减少图片')
  return [...assets.values()]
}

export function createBlockTemplatePackage(block: BlockTemplate, author = '小南微信编辑器用户') {
  const content = normalizeBlockContent(block.content)
  return parseTemplatePackage({
    format: 'xiaonan-template', version: 1, id: `template-${crypto.randomUUID()}`, name: block.name,
    description: block.description || '可复用公众号组件', author, kind: 'block', createdAt: Date.now(),
    block: { ...clone(block), content }, assets: assetsFromContent(content),
  })
}

export function createArticleTemplatePackage(article: ArticleDocument, author = '小南微信编辑器用户') {
  const normalized = normalizeArticle(article)
  return parseTemplatePackage({
    format: 'xiaonan-template', version: 1, id: `template-${crypto.randomUUID()}`, name: normalized.title,
    description: '小南微信编辑器全文模板与主题', author, kind: 'article', createdAt: Date.now(),
    article: normalized, theme: normalized.theme, assets: assetsFromContent(normalized.content),
  })
}

function remapNode(node: JSONContent, sources: Map<string, string>) {
  if (node.type === 'wechatImage' && node.attrs && sources.has(node.attrs.src)) node.attrs.src = sources.get(node.attrs.src)
  if (node.type === 'svgScene') {
    const config = node.attrs?.config
    for (const item of config?.items || []) if (sources.has(item.image)) item.image = sources.get(item.image)
    if (config?.audio && sources.has(config.audio.cover)) config.audio.cover = sources.get(config.audio.cover)
  }
  node.content?.forEach(child => remapNode(child, sources))
}

export async function importTemplateAssets(template: XiaonanTemplatePackage) {
  const sources = new Map<string, string>()
  for (const asset of template.assets) {
    const saved = await saveImageAsset({ src: asset.src, name: asset.name, width: asset.width, height: asset.height, source: 'import' })
    sources.set(asset.src, saved.asset.src)
  }
  const cloned = clone(template)
  if (cloned.block) remapNode(cloned.block.content, sources)
  if (cloned.article) remapNode(cloned.article.content, sources)
  return parseTemplatePackage(cloned)
}
