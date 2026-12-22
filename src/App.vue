<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Minimize2 } from '@lucide/vue'
import type { JSONContent } from '@tiptap/core'
import EditorCanvas from './components/editor/EditorCanvas.vue'
import StyleLibrary from './components/library/StyleLibrary.vue'
import ConfirmDialog from './components/common/ConfirmDialog.vue'
import PropertiesPanel from './components/inspector/PropertiesPanel.vue'
import AppHeader from './components/layout/AppHeader.vue'
import PreviewDialog from './components/layout/PreviewDialog.vue'
import ExportDialog from './components/export/ExportDialog.vue'
import KimiAssistantDialog from './components/ai/KimiAssistantDialog.vue'
import WechatPublishDialog from './components/publish/WechatPublishDialog.vue'
import DocumentManagerDialog from './components/documents/DocumentManagerDialog.vue'
import ComponentNameDialog from './components/library/ComponentNameDialog.vue'
import { useArticleStore } from './composables/useArticleStore'
import { insertBlock, getSelectedReusableBlock } from './editor/commands/blocks'
import type { ArticleDocument, ArticleTemplate, BlockTemplate, ExportResult, ProcessedImage } from './types/article'
import { exportWechatHtml } from './services/wechatExporter'
import { downloadFile, readJsonFile, safeFilename } from './services/fileService'
import { streamAssistant } from './services/kimiService'
import { useUserPreferences } from './services/userPreferences'
import { normalizeSvgScene, svgSceneText } from './editor/svgScene'

const {
  article, currentId, drafts, saveStatus, loaded, message, loadDraft, updateContent, updateTitle, updateTheme,
  applyTemplate, applyAiLayout, importArticle, resetArticle, switchArticle, removeArticle, duplicateArticle, saveVersion,
  restoreVersion, exportArticle, getVersions, saveNow, notify,
} = useArticleStore()
const canvas = ref<InstanceType<typeof EditorCanvas>>()
const styleLibrary = ref<InstanceType<typeof StyleLibrary>>()
const confirmDialog = ref<InstanceType<typeof ConfirmDialog>>()
const previewDialog = ref<InstanceType<typeof PreviewDialog>>()
const exportDialog = ref<InstanceType<typeof ExportDialog>>()
const kimiDialog = ref<InstanceType<typeof KimiAssistantDialog>>()
const wechatDialog = ref<InstanceType<typeof WechatPublishDialog>>()
const documentDialog = ref<InstanceType<typeof DocumentManagerDialog>>()
const componentNameDialog = ref<InstanceType<typeof ComponentNameDialog>>()
const { saveCustomBlock } = useUserPreferences()
const kimiContext = ref('')
const kimiHasSelection = ref(false)
const importInput = ref<HTMLInputElement>()
const libraryOpen = ref(false)
const inspectorOpen = ref(false)
const focusMode = ref(false)
const revision = ref(0)

const wordCount = computed(() => {
  const collect = (node: JSONContent): string => node.type === 'svgScene' ? svgSceneText(normalizeSvgScene(node.attrs?.config)) : `${node.text ?? ''}${node.content?.map(collect).join('') ?? ''}`
  return collect(article.value.content).replace(/\s/g, '').length
})
const exportResult = computed(() => exportWechatHtml(article.value))
const staticExportResult = computed(() => exportWechatHtml(article.value, { svgMode: 'static' }))
const previewHtml = computed(() => exportResult.value.html)
const previewText = computed(() => exportResult.value.plainText)
const documentActions = {
  create: async () => { await resetArticle() },
  open: switchArticle,
  duplicate: duplicateArticle,
  remove: removeArticle,
  export: async (id: string) => { downloadArticle(await exportArticle(id)) },
  saveVersion: async () => { await saveVersion() },
  restore: restoreVersion,
}

function downloadArticle(value: ArticleDocument) {
  downloadFile(JSON.stringify(value, null, 2), `${safeFilename(value.title)}.json`, 'application/json;charset=utf-8')
}
function onInsertImage(image: ProcessedImage) {
  canvas.value?.insertProcessedImage(image)
  libraryOpen.value = false
}
function onSelectBlock(template: BlockTemplate) {
  const editor = canvas.value?.getEditor()
  if (!editor) return
  insertBlock(editor, template)
  notify(`已插入“${template.name}”样式`)
  libraryOpen.value = false
}
async function onSaveBlock() {
  const editor = canvas.value?.getEditor()
  const block = editor ? getSelectedReusableBlock(editor) : null
  if (!block) { notify('请先在正文中选中一个样式块或 SVG 互动场景'); return }
  const name = await componentNameDialog.value?.open()
  if (!name) return
  try {
    const saved = saveCustomBlock(name, block.node.toJSON())
    notify(`已保存“${saved.name}”，可在素材库“我的”中使用`)
  } catch (error) { notify(error instanceof Error ? error.message : '组件保存失败') }
}
async function onSelectArticle(template: ArticleTemplate) {
  const confirmed = await confirmDialog.value?.open({ title: `使用“${template.name}”？`, description: '全文模板会替换当前正文，系统会自动保存替换前的版本，可在文档中心恢复。', actionLabel: '使用模板' })
  if (confirmed) {
    await applyTemplate(template)
    libraryOpen.value = false
    notify(`已应用“${template.name}”全文模板`)
  }
}
async function onReset() {
  const confirmed = await confirmDialog.value?.open({ title: '新建一篇文章？', description: '当前文章会保留在文档中心，不会被清空或覆盖。', actionLabel: '新建文章' })
  if (confirmed) { await resetArticle(); notify('已创建新文章，原文档已保留') }
}
function onPreview() { previewDialog.value?.open() }
function onOpenKimi() {
  const editor = canvas.value?.getEditor()
  if (!editor) return
  const { from, to, empty } = editor.state.selection
  kimiHasSelection.value = !empty
  kimiContext.value = empty ? editor.getText({ blockSeparator: '\n\n' }) : editor.state.doc.textBetween(from, to, '\n')
  kimiDialog.value?.open()
}
function onInsertKimi(text: string, replace: boolean) {
  const editor = canvas.value?.getEditor()
  if (!editor) return
  const content = text.split(/\r?\n/).filter(line => line.trim()).map(line => ({ type: 'paragraph', content: [{ type: 'text', text: line.trim() }] }))
  if (!content.length) return
  if (replace) editor.chain().focus().insertContent(content).run()
  else {
    const { $from } = editor.state.selection
    const position = $from.depth > 0 ? $from.after(1) : editor.state.doc.content.size - 1
    editor.chain().focus().insertContentAt(position, content).run()
  }
  notify(replace ? '已替换选中文字' : 'AI 生成内容已插入正文')
}
async function onApplyPackageArticle(value: ArticleDocument) {
  await importArticle(value)
}
function onApplyPackageTheme(theme: ArticleDocument['theme']) { updateTheme(theme) }
async function onApplyAiLayout(value: ArticleDocument) {
  try {
    await applyAiLayout(value)
    notify('AI 排版已应用，原版本已保存到文档中心')
  } catch (error) {
    notify(error instanceof Error ? `AI 排版应用失败：${error.message}` : 'AI 排版应用失败，原文章未修改')
  }
}
function onCopy() { exportDialog.value?.open(exportResult.value, staticExportResult.value) }
function onExportJson() { downloadArticle(article.value); notify('可编辑草稿已导出') }
function downloadExport(result: ExportResult) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${article.value.title.replace(/[<>&]/g, '')}</title></head><body style="margin:0;padding:24px 16px;background:#fff">${result.html}</body></html>`
  downloadFile(html, `${safeFilename(article.value.title)}.html`, 'text/html;charset=utf-8')
  notify('当前模式 HTML 文件已导出')
}
function onExportHtml() { downloadExport(exportResult.value) }
function onImport() { importInput.value?.click() }
async function onImportChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const value = await readJsonFile(file)
    const confirmed = await confirmDialog.value?.open({ title: '导入这份草稿？', description: `“${file.name}”将替换当前文章，系统会自动备份当前版本。`, actionLabel: '导入草稿' })
    if (!confirmed) return
    await importArticle(value)
    notify('草稿导入成功，原版本已保留')
  } catch (error) { notify(error instanceof Error ? error.message : '草稿导入失败') }
  finally { input.value = '' }
}
async function onManualSave() {
  try { await saveNow(); notify('当前文章已保存') } catch { /* 保存失败时store已提示 */ }
}
function setFocusMode(enabled: boolean) {
  focusMode.value = enabled
  if (enabled) { libraryOpen.value = false; inspectorOpen.value = false }
}
function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    void onManualSave()
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    setFocusMode(!focusMode.value)
  }
  if (event.key === 'Escape' && focusMode.value) setFocusMode(false)
}
onMounted(() => { void loadDraft(); window.addEventListener('keydown', onKeydown) })
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <main class="app-shell" :class="{ 'focus-mode': focusMode }">
    <AppHeader class="app-header" :title="article.title" :save-status="saveStatus" :word-count="wordCount" @update-title="updateTitle" @preview="onPreview" @copy="onCopy" @ai="onOpenKimi" @publish="wechatDialog?.open()" @reset="onReset" @import="onImport" @export-json="onExportJson" @export-html="onExportHtml" @documents="documentDialog?.open()" @library="libraryOpen = true" @inspector="inspectorOpen = true" />
    <aside class="library-panel" :class="{ 'is-open': libraryOpen }"><StyleLibrary ref="styleLibrary" :article="article" :current-id="currentId" @select-block="onSelectBlock" @select-article="onSelectArticle" @select-image="onInsertImage" @apply-package-article="onApplyPackageArticle" @apply-package-theme="onApplyPackageTheme" @close="libraryOpen = false" @notify="notify" /></aside>
    <section class="editor-panel">
      <EditorCanvas v-if="loaded" ref="canvas" :content="article.content" :theme="article.theme" @update="updateContent" @notify="notify" @selection="revision += 1" @focus="setFocusMode(true)" @save-block="onSaveBlock" />
      <div v-else class="loading">正在恢复你的草稿…</div>
    </section>
    <aside class="inspector-panel" :class="{ 'is-open': inspectorOpen }"><PropertiesPanel :theme="article.theme" :editor="canvas?.getEditor()" :revision="revision" @update-theme="updateTheme" @notify="notify" @save-block="onSaveBlock" /></aside>
    <footer class="status-bar"><span class="status-save" :class="{ error: saveStatus === 'error' }"><i></i>{{ saveStatus === 'saving' ? '正在保存到本机' : saveStatus === 'error' ? '保存失败，请导出备份' : '所有更改已保存到本机' }}</span><span>{{ wordCount }} 字</span><span class="shortcut-hint">Ctrl / ⌘ + S 立即保存</span></footer>
    <button v-if="focusMode" class="exit-focus button" type="button" aria-label="退出专注模式" @click="setFocusMode(false)"><Minimize2 class="icon" />退出专注</button>
    <button v-if="libraryOpen || inspectorOpen" class="drawer-backdrop" type="button" aria-label="关闭侧栏" @click="libraryOpen = false; inspectorOpen = false"></button>
    <PreviewDialog ref="previewDialog" :title="article.title" :html="previewHtml" />
    <ExportDialog ref="exportDialog" @copied="notify('复制成功，现在可以粘贴到公众号后台')" @download="downloadExport" />
    <KimiAssistantDialog ref="kimiDialog" :title="article.title" :context="kimiContext" :has-selection="kimiHasSelection" :runner="streamAssistant" :article="article" @insert="onInsertKimi" @insert-image="onInsertImage" @apply-title="updateTitle" @apply-layout="onApplyAiLayout" @notify="notify" />
    <WechatPublishDialog ref="wechatDialog" :article-title="article.title" :html="previewHtml" :plain-text="previewText" />
    <DocumentManagerDialog ref="documentDialog" :current-id="currentId" :drafts="drafts" :get-versions="getVersions" :actions="documentActions" @notify="notify" @packages="styleLibrary?.openPackages()" />
    <ConfirmDialog ref="confirmDialog" />
    <ComponentNameDialog ref="componentNameDialog" />
    <input ref="importInput" class="sr-only" type="file" accept="application/json,.json" aria-label="导入 JSON 草稿" @change="onImportChange" />
    <div v-if="message" class="toast" role="status">{{ message }}</div>
  </main>
</template>

<style scoped>
.app-shell { block-size: 100dvh; display: grid; grid-template: "header header header" var(--header-height) "library editor inspector" minmax(0, 1fr) "status status status" 28px / 264px minmax(0, 1fr) 288px; }
.app-header { grid-area: header; }
.library-panel, .inspector-panel { min-block-size: 0; overflow-y: auto; scrollbar-gutter: stable; overscroll-behavior: contain; background: var(--surface); }
.library-panel { grid-area: library; border-inline-end: 1px solid var(--border); }
.inspector-panel { grid-area: inspector; border-inline-start: 1px solid var(--border); }
.editor-panel { grid-area: editor; min-inline-size: 0; overflow: auto; scrollbar-gutter: stable; overscroll-behavior: contain; }
.status-bar { grid-area: status; display: flex; align-items: center; gap: 18px; padding-inline: 16px; border-block-start: 1px solid var(--border); background: var(--surface); color: var(--text-faint); font-size: 10px; }
.status-save { display: flex; align-items: center; gap: 6px; margin-inline-end: auto; }
.status-save i { inline-size: 6px; block-size: 6px; border-radius: 50%; background: var(--success); }
.status-save.error { color: var(--danger); }
.status-save.error i { background: var(--danger); }
.loading { display: grid; place-items: center; min-block-size: 100%; color: var(--text-soft); font-size: 13px; }
.drawer-backdrop { display: none; }
.app-shell.focus-mode { grid-template: "header" var(--header-height) "editor" minmax(0, 1fr) "status" 28px / minmax(0, 1fr); }
.focus-mode .library-panel, .focus-mode .inspector-panel { display: none; }
.exit-focus { position: fixed; z-index: 9; inset-block-start: calc(var(--header-height) + 14px); inset-inline-end: 18px; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--border); background: rgb(255 255 255 / 94%); box-shadow: var(--shadow-sm); }
.exit-focus .icon { inline-size: 14px; block-size: 14px; }
@media (max-width: 1100px) {
  .app-shell { grid-template: "header" var(--header-height) "editor" minmax(0, 1fr) "status" 28px / minmax(0, 1fr); }
  .library-panel, .inspector-panel { position: fixed; z-index: 12; inset-block: var(--header-height) 28px; inline-size: min(320px, calc(100% - 48px)); visibility: hidden; transition: translate .2s ease, visibility .2s; box-shadow: var(--shadow-md); }
  .library-panel { inset-inline-start: 0; translate: -100% 0; }
  .inspector-panel { inset-inline-end: 0; translate: 100% 0; }
  .library-panel.is-open, .inspector-panel.is-open { visibility: visible; translate: 0 0; }
  .drawer-backdrop { position: fixed; z-index: 11; inset: var(--header-height) 0 28px; display: block; padding: 0; border: 0; background: rgb(28 26 39 / 30%); }
}
@media (max-width: 650px) { .shortcut-hint { display: none; } .status-bar { gap: 10px; padding-inline: 12px; } }
@media (prefers-reduced-motion: reduce) { .library-panel, .inspector-panel { transition: none; } }
</style>
