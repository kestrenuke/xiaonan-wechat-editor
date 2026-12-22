import { reactive, toRefs } from 'vue'
import type { ArticleDocument, ArticleTemplate, DraftSummary, SaveStatus } from '../types/article'
import type { JSONContent } from '@tiptap/core'
import { themes } from '../editor/themes'
import { normalizeArticle } from '../services/articleSchema'
import {
  createDraftRecord, createDraftSnapshot, deleteDraftRecord, duplicateDraftRecord, getCurrentDraftId,
  getDraftRecord, getDraftSnapshot, listDraftRecords, listDraftSnapshots, saveDraftRecord, setCurrentDraftId, cloneArticle,
} from '../services/draftStorage'

export const createDefaultArticle = (): ArticleDocument => ({
  version: 1,
  title: '未命名文章',
  content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '从这里开始，写下值得分享的内容。' }] }] },
  theme: { ...themes[0] },
  updatedAt: Date.now(),
})

const state = reactive({
  article: createDefaultArticle(),
  currentId: '',
  drafts: [] as DraftSummary[],
  saveStatus: 'loading' as SaveStatus,
  loaded: false,
  message: '',
})
let saveTimer: ReturnType<typeof setTimeout> | undefined
let messageTimer: ReturnType<typeof setTimeout> | undefined
let saveQueue: Promise<void> = Promise.resolve()
let editRevision = 0
let lifecycleRegistered = false
let lastCheckpoint = { label: '', at: 0 }

function notify(message: string) {
  state.message = message
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => { state.message = '' }, 3200)
}

function summaries(records: Awaited<ReturnType<typeof listDraftRecords>>): DraftSummary[] {
  return records.map(({ id, title, createdAt, updatedAt }) => ({ id, title, createdAt, updatedAt }))
}

async function refreshDrafts() {
  state.drafts = summaries(await listDraftRecords())
}

function enqueueSave(id: string, article: ArticleDocument) {
  saveQueue = saveQueue.catch(() => undefined).then(async () => { await saveDraftRecord(id, article) })
  return saveQueue
}

async function saveNow() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  if (!state.currentId) return
  const revision = editRevision
  const id = state.currentId
  const article = cloneArticle(state.article)
  state.saveStatus = 'saving'
  try {
    await enqueueSave(id, article)
    await refreshDrafts()
    if (revision === editRevision && id === state.currentId) state.saveStatus = 'saved'
  } catch {
    if (id === state.currentId) state.saveStatus = 'error'
    notify('草稿保存失败，请立即导出 JSON 备份当前文章')
    throw new Error('草稿保存失败')
  }
}

function scheduleSave() {
  state.saveStatus = 'saving'
  state.article.updatedAt = Date.now()
  editRevision += 1
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { void saveNow().catch(() => undefined) }, 500)
}

async function preserveSnapshot(label: string) {
  if (state.currentId) await createDraftSnapshot(state.currentId, state.article, label)
}

async function preserveHistory(label: string) {
  const now = Date.now()
  if (lastCheckpoint.label === label && now - lastCheckpoint.at < 2000) return
  lastCheckpoint = { label, at: now }
  await preserveSnapshot(label)
}

function registerLifecycle() {
  if (lifecycleRegistered || typeof window === 'undefined') return
  lifecycleRegistered = true
  const flush = () => { if (state.loaded) void saveNow().catch(() => undefined) }
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
}

async function loadDraft() {
  try {
    const records = await listDraftRecords()
    const currentId = await getCurrentDraftId()
    let record = records.find(item => item.id === currentId) ?? records[0]
    if (!record) record = await createDraftRecord(createDefaultArticle())
    try {
      state.article = normalizeArticle(record.article)
    } catch {
      notify('原草稿结构异常，已保留原记录并打开新文章')
      record = await createDraftRecord(createDefaultArticle())
      state.article = record.article
    }
    state.currentId = record.id
    await setCurrentDraftId(record.id)
    await refreshDrafts()
  } catch {
    notify('本地草稿暂不可用，当前内容仍可编辑和导出')
  } finally {
    state.loaded = true
    state.saveStatus = 'saved'
    registerLifecycle()
  }
}

function updateContent(content: JSONContent) {
  state.article.content = content
  scheduleSave()
}

function updateTitle(title: string) {
  state.article.title = title
  scheduleSave()
}

function updateTheme(patch: Partial<ArticleDocument['theme']>) {
  state.article.theme = { ...state.article.theme, ...patch }
  scheduleSave()
}

async function applyTemplate(template: ArticleTemplate) {
  await preserveSnapshot('应用全文模板前')
  state.article.content = structuredClone(template.content)
  scheduleSave()
}
async function applyAiLayout(value: ArticleDocument) {
  const next = normalizeArticle(cloneArticle(value))
  await preserveSnapshot('应用 AI 排版前')
  state.article.title = next.title
  state.article.content = next.content
  scheduleSave()
}

async function importArticle(value: unknown) {
  const article = normalizeArticle(value)
  await preserveSnapshot('导入草稿前')
  state.article = article
  scheduleSave()
}

async function resetArticle() {
  await saveNow()
  const record = await createDraftRecord(createDefaultArticle())
  state.article = record.article
  state.currentId = record.id
  editRevision += 1
  state.saveStatus = 'saved'
  await refreshDrafts()
}

async function switchArticle(id: string) {
  if (id === state.currentId) return
  await saveNow()
  const record = await getDraftRecord(id)
  if (!record) throw new Error('这篇文章已被删除或不存在')
  state.article = normalizeArticle(record.article)
  state.currentId = id
  editRevision += 1
  await setCurrentDraftId(id)
  state.saveStatus = 'saved'
}

async function removeArticle(id: string) {
  if (state.drafts.length <= 1) throw new Error('至少保留一篇文章')
  if (id === state.currentId) await saveNow()
  await deleteDraftRecord(id)
  const records = await listDraftRecords()
  if (id === state.currentId) {
    const next = records[0]
    if (!next) throw new Error('没有可打开的文章')
    state.article = normalizeArticle(next.article)
    state.currentId = next.id
    editRevision += 1
    await setCurrentDraftId(next.id)
  }
  state.drafts = summaries(records)
}

async function duplicateArticle(id: string) {
  await duplicateDraftRecord(id)
  await refreshDrafts()
}

async function saveVersion(label = '手动保存版本') {
  await saveNow()
  await preserveSnapshot(label)
  notify('当前版本已保存，可随时在历史版本中恢复')
}

async function restoreVersion(id: string) {
  const snapshot = await getDraftSnapshot(id)
  if (!snapshot || snapshot.articleId !== state.currentId) throw new Error('找不到这个历史版本')
  await preserveSnapshot('恢复历史版本前')
  state.article = normalizeArticle(snapshot.article)
  scheduleSave()
}

async function exportArticle(id: string) {
  const record = await getDraftRecord(id)
  if (!record) throw new Error('找不到要导出的文章')
  return record.article
}

export function useArticleStore() {
  return {
    ...toRefs(state), loadDraft, updateContent, updateTitle, updateTheme, applyTemplate, applyAiLayout, importArticle,
    resetArticle, switchArticle, removeArticle, duplicateArticle, saveVersion, restoreVersion, exportArticle,
    getVersions: listDraftSnapshots, saveNow, notify, preserveHistory,
  }
}
