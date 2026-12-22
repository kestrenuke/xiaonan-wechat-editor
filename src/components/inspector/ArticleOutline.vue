<script setup lang="ts">
import { computed } from 'vue'
import { ListTree } from '@lucide/vue'
import type { Editor } from '@tiptap/vue-3'

interface OutlineItem { id: string; pos: number; level: number; text: string }
const props = defineProps<{ editor?: Editor; revision: number }>()
const headings = computed<OutlineItem[]>(() => {
  void props.revision
  if (!props.editor) return []
  const items: OutlineItem[] = []
  props.editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading' && [2, 3].includes(node.attrs.level)) items.push({ id: `${pos}-${node.textContent}`, pos, level: node.attrs.level, text: node.textContent.trim() || '未命名标题' })
  })
  return items
})
const wordCount = computed(() => {
  void props.revision
  return props.editor?.state.doc.textContent.replace(/\s/g, '').length ?? 0
})
const readingMinutes = computed(() => Math.max(1, Math.ceil(wordCount.value / 400)))
function navigate(item: OutlineItem) {
  if (!props.editor) return
  const dom = props.editor.view.nodeDOM(item.pos)
  props.editor.chain().setTextSelection(item.pos + 1).focus().run()
  if (dom instanceof HTMLElement) dom.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
}
</script>

<template>
  <details class="article-outline" open>
    <summary><span><ListTree class="icon" />文章大纲</span><small v-if="wordCount">约 {{ readingMinutes }} 分钟阅读</small></summary>
    <nav v-if="headings.length" aria-label="文章标题导航">
      <button v-for="item in headings" :key="item.id" type="button" :class="`level-${item.level}`" :title="item.text" @click="navigate(item)">{{ item.text }}</button>
    </nav>
    <p v-else>使用二级或三级标题后，这里会自动生成可点击的大纲。</p>
  </details>
</template>

<style scoped>
.article-outline { border: 1px solid var(--border); border-radius: 10px; background: var(--surface-soft); }
.article-outline summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px; cursor: pointer; list-style: none; }
.article-outline summary::-webkit-details-marker { display: none; }
.article-outline summary > span { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 650; }
.article-outline summary small { color: var(--text-faint); font-size: 9px; white-space: nowrap; }
.article-outline nav { display: grid; gap: 2px; max-block-size: 190px; padding: 0 7px 8px; overflow-y: auto; }
.article-outline nav button { overflow: hidden; padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; color: var(--text-soft); text-align: start; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.article-outline nav button:hover, .article-outline nav button:focus-visible { background: white; color: var(--primary); }
.article-outline nav button.level-3 { padding-inline-start: 22px; color: var(--text-faint); font-size: 10px; }
.article-outline > p { margin: 0; padding: 0 11px 12px; color: var(--text-faint); font-size: 10px; line-height: 1.7; }
</style>
