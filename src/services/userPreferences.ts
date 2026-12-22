import { reactive } from 'vue'
import type { JSONContent } from '@tiptap/core'
import type { ArticleTheme, BlockTemplate } from '../types/article'
import { blockCategoryFromContent, normalizeBlockContent, normalizeTheme } from './articleSchema'

const storageKey = 'xiaonan-user-preferences-v1'
export const MAX_CUSTOM_BLOCKS = 20

export interface UserPreferences {
  favoriteBlockIds: string[]
  recentBlockIds: string[]
  customThemes: ArticleTheme[]
  customBlocks: BlockTemplate[]
}

const emptyPreferences = (): UserPreferences => ({ favoriteBlockIds: [], recentBlockIds: [], customThemes: [], customBlocks: [] })
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function normalizeName(value: unknown, fallback = '我的组件') {
  return (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 24) : '') || fallback
}

function normalizeCustomBlock(value: unknown): BlockTemplate {
  if (!value || typeof value !== 'object') throw new Error('组件数据无效')
  const input = value as Partial<BlockTemplate>
  if (typeof input.id !== 'string' || !/^custom-block-[a-z0-9-]+$/i.test(input.id)) throw new Error('组件 ID 无效')
  const content = normalizeBlockContent(input.content)
  const now = Date.now()
  return {
    id: input.id,
    name: normalizeName(input.name),
    category: blockCategoryFromContent(content),
    description: '从文章保存的自定义组件',
    accent: typeof input.accent === 'string' && /^#[0-9a-f]{6}$/i.test(input.accent) ? input.accent : '#7257e8',
    content,
    custom: true,
    createdAt: typeof input.createdAt === 'number' && Number.isFinite(input.createdAt) ? input.createdAt : now,
    updatedAt: typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt) ? input.updatedAt : now,
  }
}

export function loadUserPreferences(): UserPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (!value || typeof value !== 'object') return emptyPreferences()
    const input = value as Partial<UserPreferences>
    const customBlocks = Array.isArray(input.customBlocks) ? input.customBlocks.slice(0, MAX_CUSTOM_BLOCKS).flatMap(item => {
      try { return [normalizeCustomBlock(item)] } catch { return [] }
    }) : []
    return {
      favoriteBlockIds: Array.isArray(input.favoriteBlockIds) ? input.favoriteBlockIds.filter(item => typeof item === 'string').slice(0, 100) : [],
      recentBlockIds: Array.isArray(input.recentBlockIds) ? input.recentBlockIds.filter(item => typeof item === 'string').slice(0, 8) : [],
      customThemes: Array.isArray(input.customThemes) ? input.customThemes.filter(item => item && typeof item === 'object').slice(0, 12).map(normalizeTheme) : [],
      customBlocks,
    }
  } catch {
    return emptyPreferences()
  }
}

const preferences = reactive<UserPreferences>(loadUserPreferences())

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(preferences))
    return true
  } catch {
    return false
  }
}

function toggleFavorite(id: string) {
  const previous = [...preferences.favoriteBlockIds]
  const index = preferences.favoriteBlockIds.indexOf(id)
  if (index >= 0) preferences.favoriteBlockIds.splice(index, 1)
  else preferences.favoriteBlockIds.unshift(id)
  if (persist()) return true
  preferences.favoriteBlockIds = previous
  return false
}

function trackRecent(id: string) {
  const previous = [...preferences.recentBlockIds]
  preferences.recentBlockIds = [id, ...previous.filter(item => item !== id)].slice(0, 8)
  if (!persist()) preferences.recentBlockIds = previous
}

function saveCustomTheme(theme: ArticleTheme) {
  if (preferences.customThemes.length >= 12) return null
  const saved = normalizeTheme({ ...theme, id: `custom-${crypto.randomUUID()}`, name: theme.name.trim().slice(0, 20) || `我的主题 ${preferences.customThemes.length + 1}` })
  preferences.customThemes.unshift(saved)
  if (!persist()) {
    preferences.customThemes.shift()
    return null
  }
  return saved
}

function deleteCustomTheme(id: string) {
  const index = preferences.customThemes.findIndex(item => item.id === id)
  if (index < 0) return false
  const [removed] = preferences.customThemes.splice(index, 1)
  if (!persist()) {
    preferences.customThemes.splice(index, 0, removed)
    return false
  }
  return true
}

function assertUniqueName(name: string, excludeId?: string) {
  if (preferences.customBlocks.some(item => item.id !== excludeId && item.name.toLowerCase() === name.toLowerCase())) throw new Error('已存在同名组件，请换一个名称')
}

function saveCustomBlock(name: string, value: JSONContent) {
  if (preferences.customBlocks.length >= MAX_CUSTOM_BLOCKS) throw new Error(`我的组件最多保存 ${MAX_CUSTOM_BLOCKS} 个，请先删除不常用的组件`)
  const normalizedName = normalizeName(name)
  assertUniqueName(normalizedName)
  const content = normalizeBlockContent(value)
  const now = Date.now()
  const saved: BlockTemplate = {
    id: `custom-block-${crypto.randomUUID()}`,
    name: normalizedName,
    category: blockCategoryFromContent(content),
    description: '从文章保存的自定义组件',
    accent: content.attrs?.config?.accent ?? content.attrs?.themeColor ?? '#7257e8',
    content,
    custom: true,
    createdAt: now,
    updatedAt: now,
  }
  preferences.customBlocks.unshift(saved)
  if (!persist()) {
    preferences.customBlocks.shift()
    throw new Error('组件保存失败，请检查浏览器存储权限')
  }
  return saved
}

function renameCustomBlock(id: string, name: string) {
  const index = preferences.customBlocks.findIndex(item => item.id === id)
  if (index < 0) throw new Error('找不到这个自定义组件')
  const normalizedName = normalizeName(name)
  assertUniqueName(normalizedName, id)
  const previous = clone(preferences.customBlocks)
  preferences.customBlocks[index].name = normalizedName
  preferences.customBlocks[index].updatedAt = Date.now()
  if (!persist()) {
    preferences.customBlocks = previous
    throw new Error('组件重命名失败，请检查浏览器存储权限')
  }
  return preferences.customBlocks[index]
}

function deleteCustomBlock(id: string) {
  const index = preferences.customBlocks.findIndex(item => item.id === id)
  if (index < 0) return false
  const previous = { blocks: clone(preferences.customBlocks), favorites: [...preferences.favoriteBlockIds], recent: [...preferences.recentBlockIds] }
  preferences.customBlocks.splice(index, 1)
  preferences.favoriteBlockIds = preferences.favoriteBlockIds.filter(item => item !== id)
  preferences.recentBlockIds = preferences.recentBlockIds.filter(item => item !== id)
  if (!persist()) {
    preferences.customBlocks = previous.blocks
    preferences.favoriteBlockIds = previous.favorites
    preferences.recentBlockIds = previous.recent
    return false
  }
  return true
}

export function useUserPreferences() {
  return { preferences, toggleFavorite, trackRecent, saveCustomTheme, deleteCustomTheme, saveCustomBlock, renameCustomBlock, deleteCustomBlock }
}
