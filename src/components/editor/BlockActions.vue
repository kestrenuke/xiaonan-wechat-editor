<script setup lang="ts">
import type { Editor } from '@tiptap/vue-3'
import { ArrowUp, ArrowDown, Copy, Trash2, X, BookmarkPlus } from '@lucide/vue'
import { canMoveSelectedBlock, deleteSelectedBlock, duplicateSelectedBlock, getSelectedBlock, moveSelectedBlock, updateSelectedBlockColor } from '../../editor/commands/blocks'

const props = defineProps<{ editor: Editor; revision: number }>()
const emit = defineEmits<{ close: []; save: [] }>()

function selectedColor() {
  void props.revision
  return getSelectedBlock(props.editor)?.node.attrs.themeColor || ''
}
</script>

<template>
  <div class="block-actions" role="toolbar" aria-label="选中样式操作">
    <span class="block-label">样式块</span>
    <label class="block-color" title="样式主题色"><span :style="{ background: selectedColor() || 'var(--primary)' }"></span><input type="color" aria-label="当前样式主题色" :value="selectedColor() || '#7257e8'" @input="updateSelectedBlockColor(editor, ($event.target as HTMLInputElement).value)" /></label>
    <button type="button" class="icon-button" aria-label="上移样式" title="上移 (↑)" :disabled="!canMoveSelectedBlock(editor, -1)" @click="moveSelectedBlock(editor, -1)"><ArrowUp class="icon" /></button>
    <button type="button" class="icon-button" aria-label="下移样式" title="下移 (↓)" :disabled="!canMoveSelectedBlock(editor, 1)" @click="moveSelectedBlock(editor, 1)"><ArrowDown class="icon" /></button>
    <button type="button" class="icon-button" aria-label="复制样式" title="复制 (Ctrl+D)" aria-keyshortcuts="Control+d Meta+d" @click="duplicateSelectedBlock(editor)"><Copy class="icon" /></button>
    <button type="button" class="icon-button" aria-label="存为我的组件" title="保存当前块为可复用组件" @click="emit('save')"><BookmarkPlus class="icon" /></button>
    <button type="button" class="icon-button danger" aria-label="删除样式" title="删除 (Delete)" aria-keyshortcuts="Delete" @click="deleteSelectedBlock(editor); emit('close')"><Trash2 class="icon" /></button>
    <button type="button" class="icon-button" aria-label="取消选择" title="取消选择" @click="emit('close')"><X class="icon" /></button>
  </div>
</template>

<style scoped>
.block-actions { display: flex; align-items: center; gap: 2px; padding: 6px 9px; border-block-end: 1px solid var(--border); background: var(--primary-soft); }
.block-label { margin-inline-end: auto; color: var(--primary-dark); font-size: 12px; font-weight: 650; }
.block-color { position: relative; display: grid; place-items: center; min-inline-size: var(--target-size); min-block-size: var(--target-size); cursor: pointer; }
.block-color span { inline-size: 17px; block-size: 17px; border: 2px solid white; border-radius: 50%; box-shadow: 0 0 0 1px var(--border-strong); }
.block-color input { position: absolute; inset: 0; opacity: 0; inline-size: 100%; block-size: 100%; cursor: pointer; }
.danger:hover { background: #fff0f1; color: var(--danger); }
</style>
