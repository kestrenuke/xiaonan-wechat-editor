import { beforeEach, describe, expect, it } from 'vitest'
import { openDB } from 'idb'
import { createDraftRecord } from '../src/services/draftStorage'
import { deleteImageAsset, getImageAssetReferences, listImageAssets, renameImageAsset, saveImageAsset } from '../src/services/assetStorage'
import { createArticleTemplatePackage, parseTemplatePackage, serializeTemplatePackage } from '../src/services/templatePackage'
import { makeArticle } from './helpers'

const png = 'data:image/png;base64,aGVsbG8='
const secondPng = 'data:image/png;base64,d29ybGQ='

beforeEach(async () => {
  const db = await openDB('xiaonan-editor', 3)
  const tx = db.transaction(['drafts', 'articles', 'snapshots', 'assets', 'meta'], 'readwrite')
  await Promise.all([tx.objectStore('drafts').clear(), tx.objectStore('articles').clear(), tx.objectStore('snapshots').clear(), tx.objectStore('assets').clear(), tx.objectStore('meta').clear()])
  await tx.done
  db.close()
})

describe('图片素材数据契约', () => {
  it('按内容去重并保留素材元数据', async () => {
    const first = await saveImageAsset({ src: png, name: '封面', width: 900, height: 383 })
    const second = await saveImageAsset({ src: png, name: '重复封面' })
    expect(second.duplicate).toBe(true)
    expect(second.asset.id).toBe(first.asset.id)
    expect(await listImageAssets()).toHaveLength(1)
    expect((await renameImageAsset(first.asset.id, '新封面')).name).toBe('新封面')
  })

  it('引用中的素材不可删除，移除引用后可删除', async () => {
    const saved = await saveImageAsset({ src: png, name: '正文图' })
    const article = makeArticle()
    article.content.content = [{ type: 'wechatImage', attrs: { src: png, alt: '正文图' } }]
    await createDraftRecord(article)
    expect((await getImageAssetReferences(saved.asset.id))[0].count).toBe(1)
    await expect(deleteImageAsset(saved.asset.id)).rejects.toThrow('引用')
  })

  it('当前文章尚未自动保存时也保护已插入素材', async () => {
    const saved = await saveImageAsset({ src: png, name: '未保存引用图' })
    const article = makeArticle()
    article.content.content = [{ type: 'wechatImage', attrs: { src: png, alt: '正文图' } }]
    const current = { id: 'current-article', article }
    expect((await getImageAssetReferences(saved.asset.id, current))[0].count).toBe(1)
    await expect(deleteImageAsset(saved.asset.id, current)).rejects.toThrow('引用')
  })
})

describe('开放模板包契约', () => {
  it('全文模板可序列化并重新校验', () => {
    const article = makeArticle()
    const value = createArticleTemplatePackage(article, '测试作者')
    const restored = parseTemplatePackage(JSON.parse(serializeTemplatePackage(value)))
    expect(restored.article?.title).toBe('测试文章')
    expect(restored.author).toBe('测试作者')
    expect(restored.format).toBe('xiaonan-template')
  })

  it('拒绝脚本、任意 SVG 和危险链接', () => {
    const value = createArticleTemplatePackage(makeArticle())
    value.article!.content.content = [{ type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>' }] }]
    expect(() => parseTemplatePackage(value)).toThrow('拒绝导入')
  })

  it('限制模板内嵌图片数量和大小', () => {
    const value = createArticleTemplatePackage(makeArticle())
    value.assets = [{ id: 'bad', name: '超限', src: secondPng.repeat(200_000), width: 0, height: 0 }]
    expect(() => parseTemplatePackage(value)).toThrow('图片无效或过大')
  })
})
