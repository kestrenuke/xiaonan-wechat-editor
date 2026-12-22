import { beforeEach, describe, expect, it } from 'vitest'
import { openDB } from 'idb'
import { reactive } from 'vue'
import {
  createDraftRecord, createDraftSnapshot, deleteDraftRecord, duplicateDraftRecord,
  getCurrentDraftId, listDraftRecords, listDraftSnapshots, saveDraftRecord,
} from '../src/services/draftStorage'
import { makeArticle } from './helpers'

beforeEach(async () => {
  const db = await openDB('xiaonan-editor', 3)
  const tx = db.transaction(['drafts', 'articles', 'snapshots', 'assets', 'meta'], 'readwrite')
  await Promise.all([tx.objectStore('drafts').clear(), tx.objectStore('articles').clear(), tx.objectStore('snapshots').clear(), tx.objectStore('assets').clear(), tx.objectStore('meta').clear()])
  await tx.done
  db.close()
})

describe('draftStorage', () => {
  it('支持多文章、当前文档、复制和保存', async () => {
    const first = await createDraftRecord(makeArticle())
    const second = await createDraftRecord({ ...makeArticle(), title: '第二篇' })
    expect(await getCurrentDraftId()).toBe(second.id)
    const updated = { ...makeArticle(), title: '已更新', updatedAt: 456 }
    await saveDraftRecord(first.id, updated)
    const copy = await duplicateDraftRecord(first.id)
    const records = await listDraftRecords()
    expect(records).toHaveLength(3)
    expect(records.find(item => item.id === first.id)?.title).toBe('已更新')
    expect(copy.title).toBe('已更新 副本')
  })

  it('自动迁移旧版单草稿并设为当前文章', async () => {
    const db = await openDB('xiaonan-editor', 3)
    await db.put('drafts', { ...makeArticle(), title: '旧版珍贵草稿' }, 'latest')
    const records = await listDraftRecords()
    expect(records).toHaveLength(1)
    expect(records[0].article.title).toBe('旧版珍贵草稿')
    expect(await getCurrentDraftId()).toBe(records[0].id)
  })

  it('每篇文章最多保留最近 20 个版本', async () => {
    const record = await createDraftRecord(makeArticle())
    for (let index = 0; index < 22; index += 1) await createDraftSnapshot(record.id, record.article, `版本 ${index}`)
    const versions = await listDraftSnapshots(record.id)
    expect(versions).toHaveLength(20)
    expect(versions[0].label).toBe('版本 21')
    expect(versions.at(-1)?.label).toBe('版本 2')
  })

  it('可以保存 Vue 响应式文章并创建历史快照', async () => {
    const article = reactive(makeArticle())
    const record = await createDraftRecord(article)
    await createDraftSnapshot(record.id, article, '响应式对象回归')
    expect((await listDraftRecords())[0].article.title).toBe('测试文章')
    expect(await listDraftSnapshots(record.id)).toHaveLength(1)
  })

  it('删除文章时同步删除历史版本', async () => {
    const record = await createDraftRecord(makeArticle())
    await createDraftSnapshot(record.id, record.article, '测试版本')
    expect(await listDraftSnapshots(record.id)).toHaveLength(1)
    await deleteDraftRecord(record.id)
    expect(await listDraftSnapshots(record.id)).toHaveLength(0)
    expect(await listDraftRecords()).toHaveLength(0)
  })
})
