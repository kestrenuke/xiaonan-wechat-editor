<script setup lang="ts">
import { ref } from 'vue'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'

const dialog = ref<HTMLDialogElement>()
const title = ref('')
const description = ref('')
const actionLabel = ref('确认')
let resolveOpen: ((value: boolean) => void) | undefined

function open(options: { title: string; description: string; actionLabel?: string }) {
  title.value = options.title
  description.value = options.description
  actionLabel.value = options.actionLabel ?? '确认'
  openModal(dialog.value)
  return new Promise<boolean>(resolve => { resolveOpen = resolve })
}
function confirm() { resolveOpen?.(true); resolveOpen = undefined; dialog.value?.close() }
function onClose() { resolveOpen?.(false); resolveOpen = undefined }
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" closedby="any" aria-labelledby="confirm-title" @close="onClose" @click="closeOnBackdrop($event, dialog!)">
    <div class="dialog-body">
      <h2 id="confirm-title" class="dialog-title">{{ title }}</h2>
      <p class="dialog-description">{{ description }}</p>
      <div class="dialog-actions">
        <button class="button" type="button" autofocus @click="dialog?.close()">取消</button>
        <button class="button button-primary" type="button" @click="confirm">{{ actionLabel }}</button>
      </div>
    </div>
  </dialog>
</template>
