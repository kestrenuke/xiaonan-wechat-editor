<script setup lang="ts">
import { ref } from 'vue'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'

const dialog = ref<HTMLDialogElement>()
const input = ref<HTMLInputElement>()
const title = ref('保存为我的组件')
const name = ref('')
const error = ref('')
let resolveOpen: ((value: string | null) => void) | undefined

function open(options?: { title?: string; initialName?: string }) {
  title.value = options?.title ?? '保存为我的组件'
  name.value = options?.initialName ?? ''
  error.value = ''
  openModal(dialog.value)
  window.setTimeout(() => input.value?.focus(), 0)
  return new Promise<string | null>(resolve => { resolveOpen = resolve })
}
function confirm() {
  const value = name.value.trim().replace(/\s+/g, ' ')
  if (!value) { error.value = '请输入组件名称'; return }
  resolveOpen?.(value)
  resolveOpen = undefined
  dialog.value?.close()
}
function onClose() { resolveOpen?.(null); resolveOpen = undefined }
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" closedby="any" aria-labelledby="component-name-title" @close="onClose" @click="closeOnBackdrop($event, dialog!)">
    <form class="dialog-body" @submit.prevent="confirm">
      <h2 id="component-name-title" class="dialog-title">{{ title }}</h2>
      <label class="name-field">组件名称<input ref="input" v-model="name" class="input" maxlength="24" aria-label="组件名称" placeholder="例如：常见问题解答" @input="error = ''" /></label>
      <p v-if="error" class="name-error" role="alert">{{ error }}</p>
      <p v-else class="dialog-description">组件会保存在当前浏览器，可跨文章搜索和插入。</p>
      <div class="dialog-actions"><button class="button" type="button" @click="dialog?.close()">取消</button><button class="button button-primary" type="submit">保存组件</button></div>
    </form>
  </dialog>
</template>

<style scoped>
.dialog-body { display: grid; gap: 14px; min-inline-size: min(360px, calc(100vw - 40px)); }
.name-field { display: grid; gap: 7px; color: var(--text-soft); font-size: 12px; }
.name-error { margin: 0; color: var(--danger); font-size: 11px; }
</style>
