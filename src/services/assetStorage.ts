import type { JSONContent } from '@tiptap/core'
import type { ArticleDocument, ProcessedImage } from '../types/article'
import type { ImageAsset, ImageAssetReference, ImageAssetSource } from '../types/creative'
import { getEditorDb, listDraftRecords } from './draftStorage'

const dataImagePattern = /^data:image\/(png|jpe?g|gif|webp);base64,([a-z0-9+/=]+)$/i
const mimeMap: Record<string, ImageAsset['mime']> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export function dataUrlBytes(src: string) {
  const match = dataImagePattern.exec(src)
  if (!match) return 0
  const padding = match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0
  return Math.floor(match[2].length * 3 / 4) - padding
}

function validSource(src: string) {
  return dataImagePattern.test(src) && src.length <= 14_000_000 || /^https:\/\/[^\s<>"']+$/i.test(src)
}

export async function hashImageSource(src: string) {
  if (!validSource(src)) throw new Error('图片地址或数据格式无效')
  const bytes = new TextEncoder().encode(src)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join('')
}

function normalizeAsset(value: ImageAsset): ImageAsset {
  if (!validSource(value.src)) throw new Error('图片地址或数据格式无效')
  const dataMatch = dataImagePattern.exec(value.src)
  const mime = dataMatch ? mimeMap[dataMatch[1].toLowerCase()] : value.mime
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(mime)) throw new Error('素材图片类型无效')
  const size = dataMatch ? dataUrlBytes(value.src) : Math.max(0, Math.round(value.size || 0))
  if (size > 10 * 1024 * 1024) throw new Error('单张图片不能超过 10MB')
  return {
    ...value,
    name: value.name.trim().replace(/\s+/g, ' ').slice(0, 80) || '未命名图片',
    mime,
    size,
    width: Math.min(20_000, Math.max(0, Math.round(value.width || 0))),
    height: Math.min(20_000, Math.max(0, Math.round(value.height || 0))),
  }
}

export async function saveImageAsset(input: {
  src: string
  name?: string
  width?: number
  height?: number
  size?: number
  mime?: ImageAsset['mime']
  source?: ImageAssetSource
}) {
  const hash = await hashImageSource(input.src)
  const db = await getEditorDb()
  const existing = await db.getFromIndex('assets', 'by-hash', hash)
  if (existing) return { asset: existing, duplicate: true }
  const now = Date.now()
  const asset = normalizeAsset({
    id: `asset-${crypto.randomUUID()}`,
    hash,
    name: input.name || '未命名图片',
    src: input.src,
    mime: input.mime || 'image/png',
    size: input.size || 0,
    width: input.width || 0,
    height: input.height || 0,
    source: input.source || 'upload',
    createdAt: now,
    updatedAt: now,
  })
  try { await db.add('assets', clone(asset)) }
  catch (error) {
    if (await db.getFromIndex('assets', 'by-hash', hash)) return { asset: (await db.getFromIndex('assets', 'by-hash', hash))!, duplicate: true }
    throw new Error('素材保存失败，请检查浏览器存储空间或权限', { cause: error })
  }
  return { asset, duplicate: false }
}

export async function listImageAssets() {
  const items = await (await getEditorDb()).getAll('assets')
  return items.map(normalizeAsset).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getImageAsset(id: string) {
  const asset = await (await getEditorDb()).get('assets', id)
  return asset ? normalizeAsset(asset) : undefined
}

export async function renameImageAsset(id: string, name: string) {
  const db = await getEditorDb()
  const asset = await db.get('assets', id)
  if (!asset) throw new Error('找不到这个图片素材')
  const next = normalizeAsset({ ...asset, name, updatedAt: Date.now() })
  await db.put('assets', next)
  return next
}

export async function replaceImageAsset(id: string, input: { src: string; name?: string; width?: number; height?: number; size?: number; mime?: ImageAsset['mime'] }) {
  const db = await getEditorDb()
  const asset = await db.get('assets', id)
  if (!asset) throw new Error('找不到这个图片素材')
  const hash = await hashImageSource(input.src)
  const duplicate = await db.getFromIndex('assets', 'by-hash', hash)
  if (duplicate && duplicate.id !== id) throw new Error('替换后的图片已经存在于素材中心')
  const next = normalizeAsset({ ...asset, ...input, name: input.name || asset.name, hash, updatedAt: Date.now() })
  await db.put('assets', next)
  return next
}

function countNodeReferences(node: JSONContent, src: string): number {
  const own = node.type === 'wechatImage' && node.attrs?.src === src ? 1 : 0
  const config = node.type === 'svgScene' ? node.attrs?.config : undefined
  const scene = config ? (config.items || []).filter((item: { image?: string }) => item.image === src).length + (config.audio?.cover === src ? 1 : 0) : 0
  return own + scene + (node.content || []).reduce((total, child) => total + countNodeReferences(child, src), 0)
}

export async function getImageAssetReferences(id: string, current?: { id: string; article: ArticleDocument }): Promise<ImageAssetReference[]> {
  const asset = await getImageAsset(id)
  if (!asset) return []
  const records = await listDraftRecords()
  const articles = records.filter(record => record.id !== current?.id).map(record => ({ id: record.id, article: record.article }))
  if (current) articles.push(current)
  return articles.flatMap(record => {
    const count = countNodeReferences(record.article.content, asset.src)
    return count ? [{ articleId: record.id, articleTitle: record.article.title, count }] : []
  })
}

export async function deleteImageAsset(id: string, current?: { id: string; article: ArticleDocument }) {
  const references = await getImageAssetReferences(id, current)
  if (references.length) {
    const count = references.reduce((sum, item) => sum + item.count, 0)
    throw new Error(`这张图片仍被 ${references.length} 篇文章引用（共 ${count} 处），请先在文章中移除或替换`)
  }
  await (await getEditorDb()).delete('assets', id)
}

export async function getAssetStorageUsage() {
  const assets = await listImageAssets()
  const estimate = typeof navigator !== 'undefined' && navigator.storage?.estimate ? await navigator.storage.estimate().catch(() => undefined) : undefined
  return { count: assets.length, bytes: assets.reduce((sum, asset) => sum + asset.size, 0), quota: estimate?.quota, usage: estimate?.usage }
}

export function assetAsProcessedImage(asset: ImageAsset): ProcessedImage {
  return { src: asset.src, alt: asset.name, isLocal: asset.src.startsWith('data:'), width: asset.width, height: asset.height, size: asset.size, mime: asset.mime }
}
