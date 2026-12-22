<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Check, Clipboard, Download, X } from '@lucide/vue'
import type { ExportResult } from '../../types/article'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'
import { copyRichText } from '../../services/clipboardService'

const emit = defineEmits<{ copied: []; download: [result: ExportResult] }>()
const dialog = ref<HTMLDialogElement>()
const emptyResult = (): ExportResult => ({ html: '', plainText: '', warnings: [] })
const interactiveResult = ref<ExportResult>(emptyResult())
const staticResult = ref<ExportResult>(emptyResult())
const svgMode = ref<'interactive' | 'static'>('interactive')
const result = computed(() => svgMode.value === 'static' ? staticResult.value : interactiveResult.value)
const hasSvg = computed(() => interactiveResult.value.html.includes('<svg'))
const copied = ref(false)
const busy = ref(false)
const errorMessage = ref('')
const preview = computed(() => result.value.html)
function open(value: ExportResult, staticValue?: ExportResult) {
  interactiveResult.value = value
  staticResult.value = staticValue ?? value
  svgMode.value = 'interactive'
  copied.value = false
  errorMessage.value = ''
  openModal(dialog.value)
}
async function confirm() {
  busy.value = true
  errorMessage.value = ''
  try {
    await copyRichText(result.value)
    copied.value = true
    emit('copied')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '复制失败，请重试'
  } finally {
    busy.value = false
  }
}
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="export-dialog" closedby="any" aria-labelledby="export-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="export-header"><div><h2 id="export-title">复制到公众号</h2><p>复制后，前往公众号后台的正文编辑区粘贴。</p></div><button class="icon-button" type="button" aria-label="关闭" @click="dialog?.close()"><X class="icon" /></button></div>
    <div class="export-body">
      <div v-if="hasSvg" class="export-modes" role="group" aria-label="SVG 导出模式">
        <button type="button" :class="{ active: svgMode === 'interactive' }" :aria-pressed="svgMode === 'interactive'" @click="svgMode = 'interactive'; copied = false">互动 SVG 版</button>
        <button type="button" :class="{ active: svgMode === 'static' }" :aria-pressed="svgMode === 'static'" @click="svgMode = 'static'; copied = false">静态兼容版</button>
      </div>
      <p v-if="hasSvg" class="mode-description">{{ svgMode === 'interactive' ? '保留点击、选择、滑动与动画结构。公众号后台粘贴和真机效果需要发布前实测。' : '将全部互动场景转换为普通图文，保留所有核心内容，适合兼容性优先的发布。' }}</p>
      <div v-if="result.warnings.length" class="warning-list"><div v-for="warning in result.warnings" :key="warning" class="warning-item"><AlertTriangle class="icon" /><span>{{ warning }}</span></div></div>
      <div v-else class="ready-message"><Check class="icon" />正文已完成格式检查，可以复制。</div>
      <div class="export-preview" v-html="preview"></div>
      <p class="copy-hint">{{ svgMode === 'static' ? '当前为静态兼容版，所有场景内容已展开。' : '样式已转为行内 CSS 和受控 SVG。' }}粘贴后请在公众号后台再次检查图片、链接和手机预览。</p>
      <p v-if="errorMessage" class="copy-error" role="alert">{{ errorMessage }}</p>
      <div class="dialog-actions">
        <button class="button" type="button" @click="dialog?.close()">继续编辑</button>
        <button v-if="hasSvg" class="button" type="button" @click="emit('download', result)"><Download class="icon" />下载当前 HTML</button>
        <button class="button button-primary" type="button" :disabled="busy" @click="confirm"><Clipboard class="icon" />{{ busy ? '正在复制…' : copied ? '再次复制' : '确认并复制富文本' }}</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.export-dialog { inline-size: 650px; }
.export-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 20px 24px; border-block-end: 1px solid var(--border); }
.export-header h2 { margin: 0; font-size: 19px; }
.export-header p { margin: 7px 0 0; color: var(--text-soft); font-size: 12px; }
.export-body { max-block-size: calc(100dvh - 140px); padding: 20px 24px 24px; overflow-y: auto; }
.export-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-block-end: 10px; padding: 4px; border-radius: 9px; background: var(--surface-soft); }
.export-modes button { min-block-size: 34px; border: 0; border-radius: 6px; background: transparent; color: var(--text-soft); font-size: 12px; }
.export-modes button.active { background: white; color: var(--primary); box-shadow: var(--shadow-sm); font-weight: 650; }
.mode-description { margin: 0 0 14px; color: var(--text-soft); font-size: 11px; line-height: 1.65; }
.warning-list { display: grid; gap: 7px; margin-block-end: 15px; }
.warning-item { display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 8px; background: #fff7e6; color: #8b5d15; font-size: 12px; line-height: 1.6; }
.warning-item .icon { margin-block-start: 2px; }
.ready-message { display: flex; align-items: center; gap: 7px; margin-block-end: 15px; color: var(--success); font-size: 12px; }
.export-preview { max-block-size: 350px; padding: 20px; border: 1px solid var(--border); border-radius: 10px; overflow: auto; overscroll-behavior: contain; background: white; }
.copy-hint { margin: 12px 0 0; color: var(--text-soft); font-size: 11px; line-height: 1.6; }
.copy-error { margin: 10px 0 0; color: var(--danger); font-size: 12px; }
.dialog-actions { flex-wrap: wrap; }
.dialog-actions .icon { inline-size: 14px; }
@media (max-width: 540px) { .export-body { padding-inline: 16px; } .dialog-actions { display: grid; grid-template-columns: 1fr; } }
</style>
