<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { ExternalLink, Link2, Unlink, X } from '@lucide/vue'
import { normalizeHttpHref } from '../../editor/linkUtils'

const props = defineProps<{ editor?: Editor }>()
const emit = defineEmits<{ close: []; notify: [message: string] }>()
const selection = props.editor?.state.selection
const currentHref = String(props.editor?.getAttributes('link').href ?? '')
const needsLinkText = Boolean(selection?.empty && !currentHref)
const href = ref(currentHref)
const linkText = ref(selection && !selection.empty && props.editor ? props.editor.state.doc.textBetween(selection.from, selection.to, ' ') : '')
const error = ref('')
const hrefInput = ref<HTMLInputElement>()
const validHref = computed(() => normalizeHttpHref(href.value))

onMounted(() => hrefInput.value?.focus())

function apply() {
  if (!props.editor) return
  const normalized = validHref.value
  if (!normalized) { error.value = '请输入有效的 http:// 或 https:// 链接'; return }
  if (needsLinkText && !linkText.value.trim()) { error.value = '当前没有选中文字，请填写链接文字'; return }
  error.value = ''
  if (needsLinkText) {
    props.editor.chain().focus().insertContent({ type: 'text', text: linkText.value.trim(), marks: [{ type: 'link', attrs: { href: normalized } }] }).run()
  } else {
    props.editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run()
  }
  emit('notify', '链接已应用')
  emit('close')
}

function remove() {
  if (!props.editor) return
  props.editor.chain().focus().extendMarkRange('link').unsetLink().run()
  emit('notify', '链接已移除')
  emit('close')
}
</script>

<template>
  <section class="link-editor" aria-label="链接编辑面板" @keydown.esc.prevent="emit('close')">
    <div class="link-heading"><span><Link2 class="icon" />编辑链接</span><button class="icon-button" type="button" aria-label="关闭链接编辑" @click="emit('close')"><X class="icon" /></button></div>
    <label v-if="needsLinkText" class="link-field">链接文字<input v-model="linkText" aria-label="链接文字" placeholder="输入要显示的文字" @keydown.enter.prevent="apply" /></label>
    <label class="link-field">链接地址<div class="href-row"><input ref="hrefInput" v-model="href" type="url" aria-label="链接地址" placeholder="https://example.com" @input="error = ''" @keydown.enter.prevent="apply" /><a v-if="validHref" class="icon-button" :href="validHref" target="_blank" rel="noopener noreferrer" aria-label="打开链接" title="在新窗口打开"><ExternalLink class="icon" /></a></div></label>
    <p v-if="error" class="link-error" role="alert">{{ error }}</p>
    <p v-else class="link-hint">支持 http/https；输入 www. 开头地址会自动补全 https://</p>
    <div class="link-actions"><button v-if="currentHref" class="button danger-link" type="button" @click="remove"><Unlink class="icon" />移除链接</button><button class="button button-primary apply-link" type="button" @click="apply">应用链接</button></div>
  </section>
</template>

<style scoped>
.link-editor { display: grid; gap: 10px; padding: 12px; border-block-end: 1px solid var(--border); background: var(--surface-soft); }
.link-heading { display: flex; align-items: center; justify-content: space-between; color: var(--text); font-size: 12px; font-weight: 650; }
.link-heading > span { display: flex; align-items: center; gap: 6px; }
.link-field { display: grid; gap: 5px; color: var(--text-soft); font-size: 11px; }
.link-field input { min-inline-size: 0; inline-size: 100%; min-block-size: 34px; padding: 7px 9px; border: 1px solid var(--border); border-radius: 7px; background: white; font-size: 12px; }
.href-row { display: flex; align-items: center; gap: 6px; }
.link-hint, .link-error { margin: 0; font-size: 10px; line-height: 1.6; }
.link-hint { color: var(--text-faint); }
.link-error { color: var(--danger); }
.link-actions { display: flex; justify-content: flex-end; gap: 7px; }
.link-actions .button { display: inline-flex; align-items: center; gap: 5px; min-block-size: 32px; padding-inline: 11px; font-size: 11px; }
.danger-link { margin-inline-end: auto; color: var(--danger); }
.apply-link { border: 0; }
.icon { inline-size: 14px; block-size: 14px; }
</style>
