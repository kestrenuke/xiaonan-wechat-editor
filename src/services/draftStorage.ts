import { openDB, type DBSchema } from 'idb'
import type { ArticleDocument, DraftRecord, DraftSnapshot } from '../types/article'
import type { ImageAsset } from '../types/creative'

interface EditorDB extends DBSchema {
  drafts: { key: string; value: ArticleDocument }
  articles: { key: string; value: DraftRecord }
  snapshots: { key: string; value: DraftSnapshot; indexes: { 'by-article': string } }
  assets: { key: string; value: ImageAsset; indexes: { 'by-hash': string } }
  meta: { key: string; value: string | boolean }
}

const dbPromise = openDB<EditorDB>('xiaonan-editor', 3, {
  upgrade(db, oldVersion) {
    if (oldVersion < 1) db.createObjectStore('drafts')
    if (oldVersion < 2) {
      db.createObjectStore('articles', { keyPath: 'id' })
      const snapshots = db.createObjectStore('snapshots', { keyPath: 'id' })
      snapshots.createIndex('by-article', 'articleId')
      db.createObjectStore('meta')
    }
    if (oldVersion < 3) {
      const assets = db.createObjectStore('assets', { keyPath: 'id' })
      assets.createIndex('by-hash', 'hash', { unique: true })
    }
  },
})

export function getEditorDb() { return dbPromise }

export function cloneArticle(article: ArticleDocument): ArticleDocument {
  return JSON.parse(JSON.stringify(article)) as ArticleDocument
}

function summary(id: string, article: ArticleDocument, createdAt: number): DraftRecord {
  return { id, title: article.title, createdAt, updatedAt: article.updatedAt, article: cloneArticle(article) }
}

async function migrateLegacy() {
  const db = await dbPromise
  const tx = db.transaction(['drafts', 'articles', 'meta'], 'readwrite')
  if (await tx.objectStore('meta').get('legacyMigrated')) { await tx.done; return }
  const legacy = await tx.objectStore('drafts').get('latest')
  if (legacy?.content?.type === 'doc') {
    const id = crypto.randomUUID()
    const now = Date.now()
    const article = structuredClone(legacy)
    article.updatedAt = legacy.updatedAt || now
    await tx.objectStore('articles').put(summary(id, article, now))
    await tx.objectStore('meta').put(id, 'currentArticleId')
  }
  await tx.objectStore('meta').put(true, 'legacyMigrated')
  await tx.done
}

export async function listDraftRecords() {
  await migrateLegacy()
  const db = await dbPromise
  const records = await db.getAll('articles')
  return records.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getDraftRecord(id: string) {
  await migrateLegacy()
  return (await dbPromise).get('articles', id)
}

export async function getCurrentDraftId() {
  await migrateLegacy()
  return (await (await dbPromise).get('meta', 'currentArticleId')) as string | undefined
}

export async function setCurrentDraftId(id: string) {
  await (await dbPromise).put('meta', id, 'currentArticleId')
}

export async function createDraftRecord(article: ArticleDocument) {
  await migrateLegacy()
  const now = Date.now()
  const record = summary(crypto.randomUUID(), article, now)
  const db = await dbPromise
  const tx = db.transaction(['articles', 'meta'], 'readwrite')
  await tx.objectStore('articles').add(record)
  await tx.objectStore('meta').put(record.id, 'currentArticleId')
  await tx.done
  return record
}

export async function saveDraftRecord(id: string, article: ArticleDocument) {
  const db = await dbPromise
  const existing = await db.get('articles', id)
  const record = summary(id, article, existing?.createdAt ?? Date.now())
  await db.put('articles', record)
  return record
}

export async function duplicateDraftRecord(id: string) {
  const source = await getDraftRecord(id)
  if (!source) throw new Error('找不到要复制的文章')
  const article = cloneArticle(source.article)
  article.title = `${source.article.title.replace(/ 副本(?: \d+)?$/, '')} 副本`.slice(0, 100)
  article.updatedAt = Date.now()
  return createDraftRecord(article)
}

export async function deleteDraftRecord(id: string) {
  const db = await dbPromise
  const tx = db.transaction(['articles', 'snapshots', 'meta'], 'readwrite')
  await tx.objectStore('articles').delete(id)
  let cursor = await tx.objectStore('snapshots').index('by-article').openCursor(id)
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  if (await tx.objectStore('meta').get('currentArticleId') === id) await tx.objectStore('meta').delete('currentArticleId')
  await tx.done
}

export async function createDraftSnapshot(articleId: string, article: ArticleDocument, label: string) {
  const db = await dbPromise
  const tx = db.transaction('snapshots', 'readwrite')
  const existing = await tx.store.index('by-article').getAll(articleId)
  const createdAt = Math.max(Date.now(), ...existing.map(item => item.createdAt + 1))
  const snapshot: DraftSnapshot = { id: crypto.randomUUID(), articleId, label, createdAt, article: cloneArticle(article) }
  await tx.store.add(snapshot)
  const items = [...existing, snapshot].sort((a, b) => b.createdAt - a.createdAt)
  for (const item of items.slice(20)) await tx.store.delete(item.id)
  await tx.done
  return snapshot
}

export async function listDraftSnapshots(articleId: string) {
  const items = await (await dbPromise).getAllFromIndex('snapshots', 'by-article', articleId)
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

export async function getDraftSnapshot(id: string) {
  return (await dbPromise).get('snapshots', id)
}
