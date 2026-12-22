<script setup lang="ts">
import { CornerDownLeft, X } from '@lucide/vue'
import type { BlockTemplate } from '../../types/article'

defineProps<{ templates: BlockTemplate[]; query: string; activeIndex: number }>()
const emit = defineEmits<{ select: [template: BlockTemplate]; hover: [index: number]; close: [] }>()
</script>

<template>
  <section class="quick-insert" aria-label="快速插入组件">
    <div class="quick-heading"><div><strong>快速插入组件</strong><span>/{{ query }}</span></div><button class="icon-button" type="button" aria-label="关闭快速插入" @click="emit('close')"><X class="icon" /></button></div>
    <div v-if="templates.length" class="quick-list" role="listbox" aria-label="匹配组件">
      <button v-for="(template, index) in templates" :key="template.id" type="button" role="option" :aria-selected="activeIndex === index" :aria-label="`快速插入${template.name}`" :class="{ active: activeIndex === index }" @mouseenter="emit('hover', index)" @click="emit('select', template)">
        <span class="quick-accent" :style="{ background: template.accent }"></span><span class="quick-info"><strong>{{ template.name }}</strong><small>{{ template.custom ? '我的组件' : template.description }}</small></span><CornerDownLeft v-if="activeIndex === index" class="icon enter-icon" />
      </button>
    </div>
    <p v-else class="quick-empty">没有匹配“{{ query }}”的组件，换个关键词试试。</p>
    <p class="quick-tip">↑ ↓ 选择 · Enter 插入 · Esc 关闭</p>
  </section>
</template>

<style scoped>
.quick-insert { position: relative; z-index: 5; padding: 10px; border-block-end: 1px solid var(--border); background: white; box-shadow: 0 10px 24px rgb(32 28 55 / 10%); }
.quick-heading { display: flex; align-items: center; justify-content: space-between; margin-block-end: 7px; }
.quick-heading > div { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.quick-heading span { padding: 2px 6px; border-radius: 5px; background: var(--primary-soft); color: var(--primary); font-size: 11px; }
.quick-list { display: grid; gap: 3px; max-block-size: 264px; overflow-y: auto; }
.quick-list > button { display: flex; align-items: center; gap: 9px; inline-size: 100%; padding: 8px; border: 0; border-radius: 7px; background: transparent; text-align: start; }
.quick-list > button.active { background: var(--primary-soft); }
.quick-accent { flex: 0 0 auto; inline-size: 8px; block-size: 28px; border-radius: 4px; }
.quick-info { display: grid; gap: 2px; min-inline-size: 0; }
.quick-info strong { font-size: 12px; }
.quick-info small { overflow: hidden; color: var(--text-soft); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.enter-icon { margin-inline-start: auto; color: var(--primary); }
.quick-tip, .quick-empty { margin: 8px 3px 0; color: var(--text-faint); font-size: 10px; }
.quick-empty { padding: 14px 4px; color: var(--text-soft); }
.icon { inline-size: 14px; block-size: 14px; }
@media (max-width: 540px) { .quick-list { max-block-size: 220px; } }
</style>
