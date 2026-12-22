<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, FileJson, PackageCheck, Upload, X } from '@lucide/vue'
import type { ArticleDocument, ArticleTheme } from '../../types/article'
import type { XiaonanTemplatePackage } from '../../types/creative'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'
import { createArticleTemplatePackage, importTemplateAssets, parseTemplatePackage, serializeTemplatePackage } from '../../services/templatePackage'
import { downloadFile, readJsonFile, safeFilename } from '../../services/fileService'
import { exportWechatHtml } from '../../services/wechatExporter'
import { useUserPreferences } from '../../services/userPreferences'

const props = defineProps<{ article: ArticleDocument }>()
const emit = defineEmits<{ applyArticle: [article: ArticleDocument]; applyTheme: [theme: ArticleTheme]; notify: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const fileInput = ref<HTMLInputElement>()
const template = ref<XiaonanTemplatePackage>()
const errorMessage = ref('')
const busy = ref(false)
const { saveCustomBlock, saveCustomTheme } = useUserPreferences()
const kindName = computed(() => ({ block: '单组件', article: '全文模板', bundle: '组件＋主题组合' })[template.value?.kind || 'block'])
const packageSize = computed(() => template.value ? new TextEncoder().encode(JSON.stringify(template.value)).length : 0)
const previewHtml = computed(() => {
  if (!template.value) return ''
  const article = template.value.article || (template.value.block ? { ...props.article, title: template.value.name, content: { type: 'doc', content: [template.value.block.content] }, theme: template.value.theme || props.article.theme } : props.article)
  return exportWechatHtml(article, { svgMode: 'static' }).html
})
function open() {
  template.value = undefined
  errorMessage.value = ''
  openModal(dialog.value)
}
async function readPackage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  errorMessage.value = ''
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error('模板包不能超过 8MB')
    template.value = parseTemplatePackage(await readJsonFile(file))
  } catch (error) { template.value = undefined; errorMessage.value = error instanceof Error ? error.message : '模板包读取失败' }
  finally { input.value = '' }
}
function exportCurrentArticle() {
  try {
    const value = createArticleTemplatePackage(props.article)
    downloadFile(serializeTemplatePackage(value), `${safeFilename(props.article.title)}.xiaonan.json`, 'application/json;charset=utf-8')
    emit('notify', '全文模板包已导出，不包含密钥或历史版本')
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '模板包导出失败' }
}
async function apply() {
  if (!template.value) return
  busy.value = true
  errorMessage.value = ''
  try {
    const value = await importTemplateAssets(template.value)
    if (value.article) {
      emit('applyArticle', value.article)
      emit('notify', `已导入全文模板“${value.name}”，原文章版本已保留`)
    } else if (value.block) {
      let saved
      for (let index = 1; index <= 20 && !saved; index += 1) {
        try { saved = saveCustomBlock(index === 1 ? value.block.name : `${value.block.name} ${index}`.slice(0, 24), value.block.content) }
        catch (error) { if (index === 20 || !(error instanceof Error) || !error.message.includes('同名')) throw error }
      }
      if (value.theme) {
        const theme = saveCustomTheme({ ...value.theme, name: `${value.name}主题`.slice(0, 20) })
        if (theme) emit('applyTheme', theme)
      }
      emit('notify', `已导入组件“${saved?.name || value.block.name}”，未覆盖已有组件`)
    }
    template.value = undefined
    dialog.value?.close()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '模板导入失败，已有内容未修改' }
  finally { busy.value = false }
}
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="package-dialog" aria-labelledby="package-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="package-heading"><div><h2 id="package-title">开放模板包</h2><p>安全分享组件、全文和主题，不包含任何账号密钥</p></div><button class="icon-button" type="button" aria-label="关闭模板包" @click="dialog?.close()"><X class="icon" /></button></div>
    <div class="package-body">
      <div class="package-actions"><button class="button button-primary" type="button" @click="fileInput?.click()"><Upload class="icon" />导入 .xiaonan.json</button><button class="button" type="button" @click="exportCurrentArticle"><Download class="icon" />导出当前文章</button></div>
      <button v-if="!template" class="package-drop" type="button" @click="fileInput?.click()"><FileJson /><strong>选择社区模板包</strong><span>导入前会校验结构、危险内容和素材大小，并展示真实预览</span></button>
      <section v-else class="package-preview">
        <div class="package-summary"><PackageCheck /><div><strong>{{ template.name }}</strong><p>{{ template.description }}</p></div></div>
        <dl><div><dt>类型</dt><dd>{{ kindName }}</dd></div><div><dt>作者</dt><dd>{{ template.author }}</dd></div><div><dt>格式</dt><dd>v{{ template.version }}</dd></div><div><dt>素材</dt><dd>{{ template.assets.length }} 张 · {{ (packageSize / 1024).toFixed(1) }} KB</dd></div></dl>
        <div class="package-article-preview" v-html="previewHtml"></div>
        <p class="package-note">重复组件会生成新 ID，不覆盖已有内容。文章模板导入前会自动保存当前版本。</p>
        <button class="button button-primary confirm-package" type="button" :disabled="busy" @click="apply">{{ busy ? '正在校验并导入…' : '确认导入模板' }}</button>
      </section>
      <p v-if="errorMessage" class="package-error" role="alert">{{ errorMessage }}</p>
      <p class="package-privacy">允许内容：白名单组件、SVG 场景、主题和图片。拒绝脚本、事件属性、任意 SVG、危险 URL 与超限资源。</p>
    </div>
    <input ref="fileInput" class="sr-only" type="file" accept="application/json,.json,.xiaonan.json" aria-label="选择模板包" @change="readPackage" />
  </dialog>
</template>

<style scoped>
.package-dialog { inline-size: min(680px, calc(100% - 28px)); padding: 0; border: 0; border-radius: 15px; }
.package-dialog::backdrop { background: rgb(25 22 34 / 45%); }
.package-heading { display: flex; align-items: flex-start; justify-content: space-between; padding: 20px 22px; border-block-end: 1px solid var(--border); }
.package-heading h2 { margin: 0; font-size: 18px; }
.package-heading p { margin: 5px 0 0; color: var(--text-soft); font-size: 11px; }
.package-body { max-block-size: calc(100dvh - 130px); padding: 20px 22px; overflow-y: auto; }
.package-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.package-actions .button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.package-actions .icon { inline-size: 14px; }
.package-drop { display: grid; place-items: center; inline-size: 100%; margin-block-start: 15px; padding: 34px 20px; border: 1px dashed var(--border); border-radius: 10px; background: var(--surface-soft); color: var(--text-soft); }
.package-drop > svg { inline-size: 28px; margin-block-end: 10px; color: var(--primary); }
.package-drop strong { color: var(--text); }
.package-drop span { margin-block-start: 7px; font-size: 10px; line-height: 1.7; }
.package-preview { margin-block-start: 16px; }
.package-summary { display: flex; gap: 10px; padding: 12px; border-radius: 9px; background: #eef8f2; color: #176b56; }
.package-summary > svg { flex: 0 0 20px; }
.package-summary p { margin: 4px 0 0; font-size: 10px; line-height: 1.6; }
.package-preview dl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
.package-preview dl > div { padding: 8px; border-radius: 7px; background: var(--surface-soft); }
.package-preview dt { color: var(--text-faint); font-size: 9px; }
.package-preview dd { margin: 4px 0 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }
.package-article-preview { max-block-size: 320px; padding: 12px; overflow: auto; border: 1px solid var(--border); border-radius: 9px; }
.package-note, .package-privacy { color: var(--text-soft); font-size: 10px; line-height: 1.7; }
.confirm-package { inline-size: 100%; }
.package-error { padding: 10px; border-radius: 8px; background: #fff0f1; color: var(--danger); font-size: 11px; line-height: 1.6; }
@media (max-width: 520px) { .package-heading, .package-body { padding-inline: 16px; } .package-actions { grid-template-columns: 1fr; } .package-preview dl { grid-template-columns: 1fr 1fr; } }
</style>
