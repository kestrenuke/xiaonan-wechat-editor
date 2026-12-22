<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Clock3, Copy, Download, FilePlus2, FileText, History, LoaderCircle, Package, RotateCcw, Save, Search, Trash2, X } from '@lucide/vue'
import type { DraftSnapshot, DraftSummary } from '../../types/article'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'

const props = defineProps<{
  currentId: string
  drafts: DraftSummary[]
  getVersions: (id: string) => Promise<DraftSnapshot[]>
  actions: {
    create: () => Promise<void>
    open: (id: string) => Promise<void>
    duplicate: (id: string) => Promise<void>
    remove: (id: string) => Promise<void>
    export: (id: string) => Promise<void>
    saveVersion: () => Promise<void>
    restore: (id: string) => Promise<void>
  }
}>()
const emit = defineEmits<{ notify: [message: string]; packages: [] }>()
const dialog = ref<HTMLDialogElement>()
const query = ref('')
const versions = ref<DraftSnapshot[]>([])
const busy = ref('')
const errorMessage = ref('')
const filtered = computed(() => props.drafts.filter(item => item.title.toLowerCase().includes(query.value.trim().toLowerCase())))

async function loadVersions() {
  if (!props.currentId) return
  try { versions.value = await props.getVersions(props.currentId) } catch { versions.value = [] }
}
async function run(key: string, action: () => Promise<void>, success?: string) {
  busy.value = key
  errorMessage.value = ''
  try {
    await action()
    if (success) emit('notify', success)
    await loadVersions()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '操作失败，请重试' }
  finally { busy.value = '' }
}
async function openArticle(id: string) {
  await run(`open-${id}`, () => props.actions.open(id))
  if (!errorMessage.value) dialog.value?.close()
}
function removeArticle(item: DraftSummary) {
  if (!window.confirm(`确定永久删除“${item.title}”及其历史版本吗？建议先导出 JSON 备份。`)) return
  void run(`delete-${item.id}`, () => props.actions.remove(item.id), '文章已删除')
}
function restoreVersion(snapshot: DraftSnapshot) {
  if (!window.confirm(`用“${snapshot.label}”替换当前正文吗？系统会先自动备份当前版本。`)) return
  void run(`restore-${snapshot.id}`, () => props.actions.restore(snapshot.id), '历史版本已恢复')
}
function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(timestamp)
}
function show() {
  query.value = ''
  errorMessage.value = ''
  openModal(dialog.value)
  void loadVersions()
}
watch(() => props.currentId, () => { if (dialog.value?.open) void loadVersions() })
defineExpose({ open: show })
</script>

<template>
  <dialog ref="dialog" class="documents-dialog" closedby="any" aria-labelledby="documents-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="documents-header">
      <div><h2 id="documents-title">文档中心</h2><p>多文章自动保存，重要修改都有迹可循</p></div>
      <button class="icon-button" type="button" aria-label="关闭文档中心" @click="dialog?.close()"><X class="icon" /></button>
    </div>
    <div class="documents-body">
      <div class="document-tools">
        <label class="document-search"><Search class="icon" /><input v-model="query" type="search" placeholder="搜索我的文章" aria-label="搜索我的文章" /></label>
        <button class="button" type="button" @click="dialog?.close(); emit('packages')"><Package class="icon" />模板包</button>
        <button class="button button-primary" type="button" :disabled="Boolean(busy)" @click="run('create', actions.create, '新文章已创建')"><FilePlus2 class="icon" />新建文章</button>
      </div>
      <p v-if="errorMessage" class="documents-error" role="alert">{{ errorMessage }}</p>
      <div class="documents-layout">
        <section class="document-list-section" aria-labelledby="my-documents">
          <div class="section-heading"><h3 id="my-documents">我的文章</h3><span>{{ drafts.length }} 篇</span></div>
          <div class="document-list">
            <article v-for="item in filtered" :key="item.id" class="document-item" :class="{ active: item.id === currentId }">
              <button class="document-main" type="button" @click="openArticle(item.id)">
                <span class="document-icon"><FileText class="icon" /></span>
                <span class="document-copy"><strong>{{ item.title || '未命名文章' }}</strong><small><Check v-if="item.id === currentId" class="icon" />{{ item.id === currentId ? '正在编辑 · ' : '' }}{{ formatTime(item.updatedAt) }} 更新</small></span>
              </button>
              <div class="document-actions">
                <button class="icon-button" type="button" title="创建副本" aria-label="创建副本" :disabled="Boolean(busy)" @click="run(`duplicate-${item.id}`, () => actions.duplicate(item.id), '已创建文章副本')"><Copy class="icon" /></button>
                <button class="icon-button" type="button" title="导出 JSON" aria-label="导出 JSON" :disabled="Boolean(busy)" @click="run(`export-${item.id}`, () => actions.export(item.id), '草稿已导出')"><Download class="icon" /></button>
                <button class="icon-button danger-action" type="button" title="删除文章" aria-label="删除文章" :disabled="Boolean(busy) || drafts.length <= 1" @click="removeArticle(item)"><Trash2 class="icon" /></button>
              </div>
            </article>
            <p v-if="!filtered.length" class="empty-documents">没有找到匹配的文章</p>
          </div>
        </section>
        <section class="history-section" aria-labelledby="version-history">
          <div class="section-heading"><h3 id="version-history">当前文章的历史版本</h3><button class="button save-version" type="button" :disabled="Boolean(busy)" @click="run('version', actions.saveVersion)"><Save class="icon" />保存版本</button></div>
          <p class="history-tip">导入、应用模板和恢复前会自动备份；每篇最多保留最近 20 个版本。</p>
          <div v-if="versions.length" class="version-list">
            <article v-for="snapshot in versions" :key="snapshot.id" class="version-item">
              <span class="version-icon"><History class="icon" /></span>
              <div><strong>{{ snapshot.label }}</strong><small><Clock3 class="icon" />{{ formatTime(snapshot.createdAt) }}</small></div>
              <button class="button" type="button" :disabled="Boolean(busy)" @click="restoreVersion(snapshot)"><RotateCcw class="icon" />恢复</button>
            </article>
          </div>
          <div v-else class="empty-history"><History class="icon" /><strong>还没有历史版本</strong><p>点击“保存版本”，为当前内容留一个可恢复的节点。</p></div>
        </section>
      </div>
      <div v-if="busy" class="busy-indicator" role="status"><LoaderCircle class="icon spinning" />正在处理，请稍候…</div>
    </div>
  </dialog>
</template>

<style scoped>
.documents-dialog { inline-size: 820px; }
.documents-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 22px 24px; border-block-end: 1px solid var(--border); }
.documents-header h2 { margin: 0; font-size: 20px; letter-spacing: -.02em; }
.documents-header p { margin: 6px 0 0; color: var(--text-soft); font-size: 12px; }
.documents-body { position: relative; max-block-size: calc(100dvh - 140px); padding: 20px 24px 24px; overflow-y: auto; }
.document-tools { display: flex; gap: 10px; }
.document-search { display: flex; flex: 1; align-items: center; gap: 8px; padding-inline: 11px; border: 1px solid var(--border); border-radius: 9px; color: var(--text-faint); background: var(--surface-soft); }
.document-search input { min-inline-size: 0; inline-size: 100%; min-block-size: 38px; border: 0; outline: 0; background: transparent; font-size: 12px; }
.documents-layout { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); gap: 24px; margin-block-start: 20px; }
.section-heading { display: flex; min-block-size: 36px; align-items: center; justify-content: space-between; gap: 8px; margin-block-end: 10px; }
.section-heading h3 { margin: 0; font-size: 13px; }
.section-heading > span { color: var(--text-faint); font-size: 11px; }
.document-list, .version-list { display: grid; gap: 8px; }
.document-item { display: flex; align-items: center; border: 1px solid var(--border); border-radius: 10px; background: white; transition: border-color .15s, box-shadow .15s; }
.document-item:hover { border-color: var(--border-strong); box-shadow: var(--shadow-sm); }
.document-item.active { border-color: color-mix(in srgb, var(--primary) 45%, white); background: color-mix(in srgb, var(--primary-soft) 45%, white); }
.document-main { display: flex; flex: 1; min-inline-size: 0; align-items: center; gap: 10px; padding: 12px 6px 12px 12px; border: 0; background: transparent; text-align: start; }
.document-icon { display: grid; flex: 0 0 auto; inline-size: 34px; block-size: 34px; place-items: center; border-radius: 9px; background: var(--primary-soft); color: var(--primary); }
.document-copy { display: grid; min-inline-size: 0; gap: 5px; }
.document-copy strong { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.document-copy small, .version-item small { display: flex; align-items: center; gap: 4px; color: var(--text-faint); font-size: 10px; }
.document-copy small .icon, .version-item small .icon { inline-size: 11px; block-size: 11px; }
.document-actions { display: flex; padding-inline-end: 6px; }
.document-actions .icon { inline-size: 14px; block-size: 14px; }
.danger-action:hover { background: #fff0f1; color: var(--danger); }
.save-version { min-block-size: 30px; padding: 4px 8px; font-size: 11px; }
.history-tip { margin: 0 0 12px; color: var(--text-soft); font-size: 10px; line-height: 1.6; }
.version-item { display: flex; align-items: center; gap: 9px; padding: 10px; border: 1px solid var(--border); border-radius: 9px; }
.version-icon { color: var(--text-faint); }
.version-item > div { display: grid; flex: 1; min-inline-size: 0; gap: 4px; }
.version-item strong { overflow: hidden; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.version-item .button { min-block-size: 28px; padding: 3px 7px; font-size: 10px; }
.empty-history { display: grid; place-items: center; padding: 40px 20px; border: 1px dashed var(--border-strong); border-radius: 10px; color: var(--text-faint); text-align: center; }
.empty-history > .icon { inline-size: 26px; block-size: 26px; margin-block-end: 10px; }
.empty-history strong { color: var(--text-soft); font-size: 12px; }
.empty-history p { max-inline-size: 230px; margin: 7px 0 0; font-size: 10px; line-height: 1.7; }
.empty-documents { padding: 30px 10px; color: var(--text-faint); font-size: 12px; text-align: center; }
.documents-error { padding: 10px; border-radius: 8px; background: #fff0f1; color: var(--danger); font-size: 12px; }
.busy-indicator { position: sticky; inset-block-end: 0; display: flex; inline-size: fit-content; align-items: center; gap: 7px; margin: 12px auto -8px; padding: 8px 12px; border-radius: 20px; background: #272532; color: white; font-size: 11px; }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
@media (max-width: 700px) { .documents-layout { grid-template-columns: 1fr; } .documents-header, .documents-body { padding-inline: 16px; } .document-actions .icon-button { min-inline-size: 30px; padding-inline: 4px; } }
@media (prefers-reduced-motion: reduce) { .spinning { animation: none; } .document-item { transition: none; } }
</style>
