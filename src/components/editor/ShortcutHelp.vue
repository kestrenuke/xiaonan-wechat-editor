<script setup lang="ts">
import { Keyboard, X } from '@lucide/vue'

const emit = defineEmits<{ close: [] }>()
const shortcuts = [
  ['Ctrl / ⌘ + S', '立即保存当前文章'],
  ['Ctrl / ⌘ + F', '查找替换正文'],
  ['Ctrl / ⌘ + K', '编辑选中文字的链接'],
  ['Ctrl / ⌘ + Shift + F', '进入或退出专注写作'],
  ['/', '在段首快速搜索并插入组件'],
  ['↑ / ↓', '移动选中的样式块'],
  ['Ctrl / ⌘ + D', '复制选中的样式块'],
  ['Delete / Backspace', '删除选中的样式块'],
  ['Esc', '关闭面板或退出当前模式'],
]
</script>

<template>
  <section class="shortcut-help" aria-label="编辑器快捷键">
    <div class="shortcut-heading"><span><Keyboard class="icon" />编辑器快捷键</span><button class="icon-button" type="button" aria-label="关闭快捷键说明" @click="emit('close')"><X class="icon" /></button></div>
    <dl class="shortcut-grid"><div v-for="item in shortcuts" :key="item[0]"><dt><kbd>{{ item[0] }}</kbd></dt><dd>{{ item[1] }}</dd></div></dl>
    <p>提示：选中样式块后，也可点击“存为我的组件”，在素材库“我的”分类中反复使用。</p>
  </section>
</template>

<style scoped>
.shortcut-help { padding: 12px; border-block-end: 1px solid var(--border); background: var(--surface-soft); }
.shortcut-heading { display: flex; align-items: center; justify-content: space-between; margin-block-end: 10px; font-size: 12px; font-weight: 650; }
.shortcut-heading > span { display: flex; align-items: center; gap: 6px; }
.shortcut-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 12px; margin: 0; }
.shortcut-grid > div { display: flex; align-items: center; gap: 7px; min-inline-size: 0; }
.shortcut-grid dt { flex: 0 0 auto; }
.shortcut-grid dd { margin: 0; color: var(--text-soft); font-size: 10px; }
kbd { display: inline-block; padding: 3px 6px; border: 1px solid var(--border); border-block-end-width: 2px; border-radius: 5px; background: white; color: var(--text); font-family: inherit; font-size: 10px; white-space: nowrap; }
.shortcut-help > p { margin: 11px 0 0; color: var(--text-faint); font-size: 10px; line-height: 1.7; }
.icon { inline-size: 14px; block-size: 14px; }
@media (max-width: 540px) { .shortcut-grid { grid-template-columns: 1fr; } }
</style>
