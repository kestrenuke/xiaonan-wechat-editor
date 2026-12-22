<script setup lang="ts">
import { ref } from 'vue'
import { Cloud, CloudAlert, Download, Eye, FileJson, FileCode2, FolderOpen, Import, Menu, MoreHorizontal, RotateCcw, Settings2, ClipboardCheck, Sparkles, CloudUpload } from '@lucide/vue'
import type { SaveStatus } from '../../types/article'

defineProps<{ title: string; saveStatus: SaveStatus; wordCount: number }>()
const emit = defineEmits<{ updateTitle: [title: string]; preview: []; copy: []; reset: []; import: []; exportJson: []; exportHtml: []; library: []; inspector: []; ai: []; publish: []; documents: [] }>()
const mobileMenu = ref<HTMLDetailsElement>()
function closeMobileMenu() { mobileMenu.value?.removeAttribute('open') }
</script>

<template>
  <header class="app-header">
    <button class="icon-button mobile-action" type="button" aria-label="打开素材库" @click="emit('library')"><Menu class="icon" /></button>
    <div class="brand"><span class="brand-mark">南</span><span class="brand-name">小南编辑器</span></div>
    <span class="draft-badge">本地专业版</span>
    <input class="title-input" aria-label="文章标题" :value="title" placeholder="请输入文章标题" maxlength="100" @input="emit('updateTitle', ($event.target as HTMLInputElement).value)" />
    <span class="save-status" :title="`${wordCount} 字`"><CloudAlert v-if="saveStatus === 'error'" class="icon" /><Cloud v-else class="icon" />{{ saveStatus === 'saving' ? '保存中…' : saveStatus === 'error' ? '保存失败' : '已保存' }}</span>
    <nav class="header-actions" aria-label="文章操作">
      <button class="button secondary-action" type="button" aria-label="文档中心" title="文档中心" @click="emit('documents')"><FolderOpen class="icon" /><span>文档</span></button>
      <button class="button secondary-action" type="button" aria-label="导入草稿" title="导入草稿" @click="emit('import')"><Import class="icon" /><span>导入</span></button>
      <details class="export-menu"><summary class="button secondary-action" aria-label="导出文章" title="导出文章"><Download class="icon" /><span>导出</span></summary><div class="export-popover"><button type="button" @click="emit('exportJson')"><FileJson class="icon" />可编辑草稿 (.json)</button><button type="button" @click="emit('exportHtml')"><FileCode2 class="icon" />网页文件 (.html)</button></div></details>
      <button class="icon-button" type="button" aria-label="新建文章" title="新建文章" @click="emit('reset')"><RotateCcw class="icon" /></button>
      <button class="button secondary-action ai-button" type="button" aria-label="AI 创作助手" title="AI 创作助手" @click="emit('ai')"><Sparkles class="icon" /><span>AI 助手</span></button>
      <button class="button secondary-action" type="button" aria-label="手机预览" title="手机预览" @click="emit('preview')"><Eye class="icon" /><span>预览</span></button>
      <button class="button secondary-action" type="button" aria-label="公众号发布" title="公众号发布" @click="emit('publish')"><CloudUpload class="icon" /><span>公众号</span></button>
      <button class="button button-primary copy-button" type="button" aria-label="复制到公众号" title="复制到公众号" @click="emit('copy')"><ClipboardCheck class="icon" /><span>复制到公众号</span></button>
      <details ref="mobileMenu" class="mobile-more"><summary class="icon-button" aria-label="更多文章操作" title="更多文章操作"><MoreHorizontal class="icon" /></summary><div class="mobile-popover"><button type="button" @click="closeMobileMenu(); emit('documents')"><FolderOpen class="icon" />文档中心</button><button type="button" @click="closeMobileMenu(); emit('import')"><Import class="icon" />导入草稿</button><button type="button" @click="closeMobileMenu(); emit('exportJson')"><FileJson class="icon" />导出 JSON</button><button type="button" @click="closeMobileMenu(); emit('exportHtml')"><FileCode2 class="icon" />导出 HTML</button><button type="button" @click="closeMobileMenu(); emit('preview')"><Eye class="icon" />手机预览</button><button type="button" @click="closeMobileMenu(); emit('publish')"><CloudUpload class="icon" />公众号发布</button><button type="button" @click="closeMobileMenu(); emit('reset')"><RotateCcw class="icon" />新建文章</button></div></details>
      <button class="icon-button mobile-action" type="button" aria-label="打开排版设置" @click="emit('inspector')"><Settings2 class="icon" /></button>
    </nav>
  </header>
</template>

<style scoped>
.app-header { display: flex; align-items: center; gap: 12px; padding-inline: 18px; background: var(--surface); border-block-end: 1px solid var(--border); }
.brand { display: flex; align-items: center; gap: 9px; font-size: 16px; font-weight: 750; white-space: nowrap; }
.brand-mark { display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: 10px 4px 10px 4px; background: var(--primary); color: white; }
.draft-badge { padding: 2px 6px; border: 1px solid var(--border); border-radius: 4px; color: var(--text-faint); font-size: 10px; }
.title-input { flex: 1; min-inline-size: 80px; max-inline-size: 360px; margin-inline: auto; padding: 8px 12px; border: 1px solid transparent; border-radius: 8px; text-align: center; font-weight: 600; }
.title-input:hover, .title-input:focus { border-color: var(--border); background: var(--surface-soft); }
.save-status { display: flex; align-items: center; gap: 5px; color: var(--text-faint); font-size: 11px; white-space: nowrap; }
.save-status .icon { inline-size: 15px; }
.header-actions { display: flex; align-items: center; gap: 7px; }
.mobile-action { display: none; }
.ai-button { color: var(--primary); }
.export-menu, .mobile-more { position: relative; }
.export-menu summary, .mobile-more summary { list-style: none; cursor: pointer; }
.export-menu summary::-webkit-details-marker, .mobile-more summary::-webkit-details-marker { display: none; }
.export-popover, .mobile-popover { position: absolute; z-index: 18; inset-block-start: calc(100% + 7px); inset-inline-end: 0; min-inline-size: 190px; padding: 5px; border: 1px solid var(--border); border-radius: 9px; background: white; box-shadow: var(--shadow-md); }
.export-popover button, .mobile-popover button { display: flex; align-items: center; gap: 8px; inline-size: 100%; padding: 8px; border: 0; border-radius: 6px; background: transparent; text-align: start; font-size: 12px; }
.export-popover button:hover, .mobile-popover button:hover { background: var(--surface-soft); }
.mobile-more { display: none; }
@media (max-width: 1350px) { .secondary-action span, .draft-badge { display: none; } .secondary-action { padding-inline: 9px; } .save-status { font-size: 0; } }
@media (max-width: 1100px) { .mobile-action { display: inline-flex; } .brand-name, .save-status { display: none; } .app-header { gap: 8px; padding-inline: 10px; } .title-input { text-align: start; } }
@media (max-width: 650px) { .secondary-action, .export-menu, .header-actions > .icon-button:not(.mobile-action) { display: none; } .secondary-action.ai-button { display: inline-flex; } .mobile-more { display: block; } .copy-button span { font-size: 0; } .copy-button span::after { content: '复制'; font-size: 12px; } .header-actions { gap: 4px; } }
</style>
