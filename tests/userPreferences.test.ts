import { beforeEach, describe, expect, it } from 'vitest'
import { loadUserPreferences, useUserPreferences } from '../src/services/userPreferences'
import { makeArticle } from './helpers'

const { preferences, toggleFavorite, trackRecent, saveCustomTheme, deleteCustomTheme, saveCustomBlock, renameCustomBlock, deleteCustomBlock } = useUserPreferences()

beforeEach(() => {
  localStorage.clear()
  preferences.favoriteBlockIds = []
  preferences.recentBlockIds = []
  preferences.customThemes = []
  preferences.customBlocks = []
})

describe('userPreferences', () => {
  it('收藏可切换并持久化，最近使用去重且最多保留 8 个', () => {
    expect(toggleFavorite('heading-simple')).toBe(true)
    expect(preferences.favoriteBlockIds).toEqual(['heading-simple'])
    expect(loadUserPreferences().favoriteBlockIds).toEqual(['heading-simple'])
    toggleFavorite('heading-simple')
    expect(preferences.favoriteBlockIds).toEqual([])
    for (let index = 0; index < 10; index += 1) trackRecent(`block-${index}`)
    trackRecent('block-8')
    expect(preferences.recentBlockIds).toHaveLength(8)
    expect(preferences.recentBlockIds[0]).toBe('block-8')
    expect(preferences.recentBlockIds.filter(id => id === 'block-8')).toHaveLength(1)
  })

  it('自定义主题经过结构校验，可保存、读取和删除', () => {
    const saved = saveCustomTheme({ ...makeArticle().theme, name: '品牌主题', primary: '#112233' })
    expect(saved?.name).toBe('品牌主题')
    expect(saved?.primary).toBe('#112233')
    expect(saved?.id).toMatch(/^custom-/)
    expect(loadUserPreferences().customThemes[0].name).toBe('品牌主题')
    expect(deleteCustomTheme(saved!.id)).toBe(true)
    expect(preferences.customThemes).toEqual([])
  })

  it('自定义组件可保存、重命名、删除，且不会修改文章已有内容', () => {
    const block = { type: 'wechatBlock', attrs: { kind: 'card-qa', themeColor: '#112233' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: '我的问题' }] }] }
    const inserted = structuredClone(block)
    const saved = saveCustomBlock('  我的问答卡  ', block)
    expect(saved.id).toMatch(/^custom-block-/)
    expect(saved.name).toBe('我的问答卡')
    expect(saved.category).toBe('card')
    expect(loadUserPreferences().customBlocks[0].name).toBe('我的问答卡')
    renameCustomBlock(saved.id, '常见问题')
    expect(preferences.customBlocks[0].name).toBe('常见问题')
    toggleFavorite(saved.id)
    trackRecent(saved.id)
    expect(deleteCustomBlock(saved.id)).toBe(true)
    expect(preferences.favoriteBlockIds).not.toContain(saved.id)
    expect(preferences.recentBlockIds).not.toContain(saved.id)
    expect(inserted).toEqual(block)
  })

  it('自定义组件限制重名和数量，旧偏好自动兼容', () => {
    localStorage.setItem('xiaonan-user-preferences-v1', JSON.stringify({ favoriteBlockIds: ['heading-line'] }))
    expect(loadUserPreferences().customBlocks).toEqual([])
    const block = { type: 'wechatBlock', attrs: { kind: 'card' }, content: [{ type: 'paragraph', content: [{ type: 'text', text: '内容' }] }] }
    saveCustomBlock('重复名称', block)
    expect(() => saveCustomBlock('重复名称', block)).toThrow('同名')
    for (let index = 1; index < 20; index += 1) saveCustomBlock(`组件 ${index}`, block)
    expect(() => saveCustomBlock('超出上限', block)).toThrow('最多保存 20 个')
  })
})
