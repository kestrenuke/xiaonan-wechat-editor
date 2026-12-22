<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { ChevronDown, ChevronUp, Replace, ReplaceAll, X } from '@lucide/vue'
import { findMatches, replaceAllMatches, replaceMatch, scrollToMatch } from '../../editor/findReplace'

const props = defineProps<{ editor?: Editor; revision: number }>()
const emit = defineEmits<{ close: []; notify: [message: string] }>()
const query = ref('')
const queryInput = ref<HTMLInputElement>()
const replacement = ref('')
const active = ref(0)

const matches = computed(() => {
  void props.revision
  return query.value.trim() && props.editor ? findMatches(props.editor, query.value) : []
})

watch(matches, () => { active.value = 0 })
onMounted(() => queryInput.value?.focus())

function currentMatch() {
  return matches.value[active.value]
}

function go(direction: -1 | 1) {
  if (!matches.value.length || !props.editor) return
  active.value = (active.value + direction + matches.value.length) % matches.value.length
  scrollToMatch(props.editor, matches.value[active.value])
}

function replaceCurrent() {
  if (!props.editor) return
  const match = currentMatch()
  if (!match) { emit('notify', '没有可替换的当前匹配项'); return }
  replaceMatch(props.editor, match, replacement.value)
  emit('notify', '已替换当前匹配项')
}

function replaceAll() {
  if (!props.editor) return
  const count = replaceAllMatches(props.editor, query.value, replacement.value)
  emit('notify', count > 0 ? `已替换 ${count} 处内容` : '没有找到可替换的内容')
}
</script>

<template>
  <section class="find-replace" role="search" aria-label="查找替换面板">
    <div class="find-row">
      <input ref="queryInput" v-model="query" type="search" aria-label="查找内容" placeholder="查找内容" @keydown.enter.prevent="go(1)" @keydown.esc.prevent="emit('close')" />
      <span class="match-count" aria-live="polite">{{ matches.length ? `${active + 1}/${matches.length}` : '0/0' }}</span>
      <button type="button" class="icon-button" aria-label="上一个匹配" title="上一个" :disabled="!matches.length" @click="go(-1)"><ChevronUp class="icon" /></button>
      <button type="button" class="icon-button" aria-label="下一个匹配" title="下一个" :disabled="!matches.length" @click="go(1)"><ChevronDown class="icon" /></button>
      <button type="button" class="icon-button" aria-label="关闭查找替换" title="关闭" @click="emit('close')"><X class="icon" /></button>
    </div>
    <div class="find-row replace-row">
      <input v-model="replacement" type="text" aria-label="替换为" placeholder="替换为" @keydown.enter.prevent="replaceCurrent" />
      <button type="button" class="button small" :disabled="!matches.length" @click="replaceCurrent"><Replace class="icon" />替换</button>
      <button type="button" class="button small" :disabled="!matches.length" @click="replaceAll"><ReplaceAll class="icon" />全部替换</button>
    </div>
  </section>
</template>

<style scoped>
.find-replace { display: grid; gap: 7px; padding: 8px 10px; border-block-end: 1px solid var(--border); background: var(--surface-soft); }
.find-row { display: flex; align-items: center; gap: 6px; }
.find-row input { min-inline-size: 0; flex: 1; min-block-size: 32px; padding: 6px 9px; border: 1px solid var(--border); border-radius: 7px; background: white; font-size: 12px; }
.match-count { min-inline-size: 42px; color: var(--text-soft); font-size: 11px; text-align: center; }
.button.small { display: inline-flex; align-items: center; gap: 5px; min-block-size: 32px; padding-inline: 10px; border: 1px solid var(--border); border-radius: 7px; background: white; color: var(--text); font-size: 11px; }
.button.small:disabled { opacity: .45; cursor: not-allowed; }
.icon { inline-size: 14px; block-size: 14px; }
</style>
