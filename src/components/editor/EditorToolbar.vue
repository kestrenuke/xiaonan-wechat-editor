<script setup lang="ts">
import type { Editor } from '@tiptap/vue-3'
import { Bold, Italic, Underline, Strikethrough, Heading2, Heading3, List, ListOrdered, Quote, Link2, AlignLeft, AlignCenter, AlignRight, Highlighter, Undo2, Redo2, Minus, RemoveFormatting, ImagePlus, LoaderCircle, Search, Maximize2, Keyboard } from '@lucide/vue'

withDefaults(defineProps<{ editor?: Editor; revision: number; imageBusy?: boolean }>(), { editor: undefined, imageBusy: false })
const emit = defineEmits<{ image: []; find: []; link: []; focus: []; shortcuts: [] }>()
</script>

<template>
  <div class="toolbar" role="toolbar" aria-label="正文格式工具栏" :data-revision="revision">
    <template v-if="editor">
      <div class="toolbar-group">
        <button class="icon-button" type="button" title="查找替换" aria-label="查找替换" @click="emit('find')"><Search class="icon" /></button>
        <button class="icon-button" type="button" title="专注写作 (Ctrl+Shift+F)" aria-label="专注写作" @click="emit('focus')"><Maximize2 class="icon" /></button>
        <button class="icon-button" type="button" title="快捷键说明" aria-label="快捷键说明" @click="emit('shortcuts')"><Keyboard class="icon" /></button>
        <button class="icon-button" type="button" title="撤销 (Ctrl+Z)" aria-label="撤销" :disabled="!editor.can().undo()" @click="editor.chain().focus().undo().run()"><Undo2 class="icon" /></button>
        <button class="icon-button" type="button" title="重做 (Ctrl+Shift+Z)" aria-label="重做" :disabled="!editor.can().redo()" @click="editor.chain().focus().redo().run()"><Redo2 class="icon" /></button>
      </div>
      <div class="toolbar-group">
        <button class="icon-button" type="button" title="粗体" aria-label="粗体" :class="{ 'is-active': editor.isActive('bold') }" @click="editor.chain().focus().toggleBold().run()"><Bold class="icon" /></button>
        <button class="icon-button" type="button" title="斜体" aria-label="斜体" :class="{ 'is-active': editor.isActive('italic') }" @click="editor.chain().focus().toggleItalic().run()"><Italic class="icon" /></button>
        <button class="icon-button" type="button" title="下划线" aria-label="下划线" :class="{ 'is-active': editor.isActive('underline') }" @click="editor.chain().focus().toggleUnderline().run()"><Underline class="icon" /></button>
        <button class="icon-button" type="button" title="删除线" aria-label="删除线" :class="{ 'is-active': editor.isActive('strike') }" @click="editor.chain().focus().toggleStrike().run()"><Strikethrough class="icon" /></button>
      </div>
      <div class="toolbar-group">
        <button class="icon-button" type="button" title="二级标题" aria-label="二级标题" :class="{ 'is-active': editor.isActive('heading', { level: 2 }) }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"><Heading2 class="icon" /></button>
        <button class="icon-button" type="button" title="三级标题" aria-label="三级标题" :class="{ 'is-active': editor.isActive('heading', { level: 3 }) }" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"><Heading3 class="icon" /></button>
        <button class="icon-button" type="button" title="无序列表" aria-label="无序列表" :class="{ 'is-active': editor.isActive('bulletList') }" @click="editor.chain().focus().toggleBulletList().run()"><List class="icon" /></button>
        <button class="icon-button" type="button" title="有序列表" aria-label="有序列表" :class="{ 'is-active': editor.isActive('orderedList') }" @click="editor.chain().focus().toggleOrderedList().run()"><ListOrdered class="icon" /></button>
        <button class="icon-button" type="button" title="引用" aria-label="引用" :class="{ 'is-active': editor.isActive('blockquote') }" @click="editor.chain().focus().toggleBlockquote().run()"><Quote class="icon" /></button>
      </div>
      <div class="toolbar-group">
        <button class="icon-button" type="button" title="左对齐" aria-label="左对齐" :class="{ 'is-active': editor.isActive({ textAlign: 'left' }) }" @click="editor.chain().focus().setTextAlign('left').run()"><AlignLeft class="icon" /></button>
        <button class="icon-button" type="button" title="居中对齐" aria-label="居中对齐" :class="{ 'is-active': editor.isActive({ textAlign: 'center' }) }" @click="editor.chain().focus().setTextAlign('center').run()"><AlignCenter class="icon" /></button>
        <button class="icon-button" type="button" title="右对齐" aria-label="右对齐" :class="{ 'is-active': editor.isActive({ textAlign: 'right' }) }" @click="editor.chain().focus().setTextAlign('right').run()"><AlignRight class="icon" /></button>
      </div>
      <div class="toolbar-group">
        <label class="color-control" title="文字颜色"><span class="color-letter">A</span><input type="color" aria-label="文字颜色" :value="editor.getAttributes('textStyle').color || '#3f3f46'" @input="editor.chain().focus().setColor(($event.target as HTMLInputElement).value).run()" /></label>
        <button class="icon-button" type="button" title="高亮" aria-label="高亮" :class="{ 'is-active': editor.isActive('highlight') }" @click="editor.chain().focus().toggleHighlight({ color: '#fff0a8' }).run()"><Highlighter class="icon" /></button>
        <button class="icon-button" type="button" title="编辑链接 (Ctrl+K)" aria-label="编辑链接" :class="{ 'is-active': editor.isActive('link') }" @click="emit('link')"><Link2 class="icon" /></button>
        <button class="icon-button" type="button" title="分割线" aria-label="分割线" @click="editor.chain().focus().setHorizontalRule().run()"><Minus class="icon" /></button>
        <button class="icon-button" type="button" title="清除格式" aria-label="清除格式" @click="editor.chain().focus().unsetAllMarks().clearNodes().run()"><RemoveFormatting class="icon" /></button>
        <button class="icon-button" type="button" :title="imageBusy ? '正在处理图片' : '插入图片'" :aria-label="imageBusy ? '正在处理图片' : '插入图片'" :disabled="imageBusy" @click="emit('image')"><LoaderCircle v-if="imageBusy" class="icon spinning" /><ImagePlus v-else class="icon" /></button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 8px 10px; border-block-end: 1px solid var(--border); background: rgb(255 255 255 / 96%); }
.toolbar-group { display: flex; align-items: center; gap: 1px; padding-inline-end: 5px; border-inline-end: 1px solid var(--border); }
.toolbar-group:last-child { border: 0; }
.color-control { position: relative; display: grid; place-items: center; min-inline-size: var(--target-size); min-block-size: var(--target-size); border-radius: var(--radius-sm); cursor: pointer; }
.color-control:hover { background: var(--primary-soft); }
.color-control input { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; opacity: 0; cursor: pointer; }
.color-letter { font-weight: 750; font-size: 16px; border-block-end: 3px solid var(--primary); }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
@media (prefers-reduced-motion: reduce) { .spinning { animation: none; } }
</style>
