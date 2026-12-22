<script setup lang="ts">
import { computed, ref } from 'vue'
import DOMPurify from 'dompurify'
import { X } from '@lucide/vue'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'

const props = defineProps<{ title: string; html: string }>()
const dialog = ref<HTMLDialogElement>()
const sanitized = computed(() => DOMPurify.sanitize(props.html, { USE_PROFILES: { html: true }, ADD_TAGS: ['mpvoice', 'qqmusic'], ADD_ATTR: ['voice_encode_fileid', 'name', 'author', 'play_length', 'musicid', 'song_name', 'singer'], FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'], FORBID_ATTR: ['srcset'] }))
function open() { openModal(dialog.value) }
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="preview-dialog" closedby="any" aria-labelledby="preview-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="preview-header"><div><h2 id="preview-title">手机预览</h2><span>约 375px 公众号正文宽度</span></div><button class="icon-button" type="button" aria-label="关闭预览" @click="dialog?.close()"><X class="icon" /></button></div>
    <div class="phone"><article class="preview-article"><h1>{{ title || '未命名文章' }}</h1><div class="preview-byline">小南编辑器 · 刚刚</div><div class="preview-content" v-html="sanitized"></div></article></div>
  </dialog>
</template>

<style scoped>
.preview-dialog { inline-size: 470px; }
.preview-header { display: flex; align-items: center; justify-content: space-between; padding: 16px 20px; border-block-end: 1px solid var(--border); }
.preview-header h2 { margin: 0; font-size: 16px; }
.preview-header span { color: var(--text-soft); font-size: 11px; }
.phone { max-block-size: calc(100dvh - 120px); overflow-y: auto; overscroll-behavior: contain; background: #f1f1f4; padding: 18px; }
.preview-article { min-block-size: 600px; padding: 25px 20px 50px; background: white; }
.preview-article h1 { margin: 0; color: #20212b; font-size: 22px; line-height: 1.4; text-wrap: balance; }
.preview-byline { margin-block: 12px 25px; color: #888a94; font-size: 12px; }
.preview-content { color: var(--preview-text, #3f3f46); font-size: var(--preview-size, 15px); line-height: var(--preview-line, 1.85); letter-spacing: var(--preview-spacing, .4px); }
.preview-content :deep(p) { margin: 0 0 var(--preview-paragraph, 20px); }
.preview-content :deep(h2) { font-size: 21px; line-height: 1.45; }
.preview-content :deep(h3) { font-size: 18px; }
.preview-content :deep(img) { max-inline-size: 100%; }
.preview-content :deep(section) { overflow-wrap: break-word; }
.preview-content :deep(li) { margin-block-end: 6px; }
.preview-content :deep(li p) { margin: 0; }
</style>
