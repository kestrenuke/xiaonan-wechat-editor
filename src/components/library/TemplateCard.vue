<script setup lang="ts">
import { Star, Pencil, Trash2, Download } from '@lucide/vue'
import { computed } from 'vue'
import type { ArticleTemplate, BlockTemplate } from '../../types/article'

const props = withDefaults(defineProps<{ template: BlockTemplate | ArticleTemplate; compact?: boolean; favorite?: boolean; showFavorite?: boolean; custom?: boolean }>(), { favorite: false, showFavorite: false, custom: false })
const sceneKind = computed(() => props.template.content.type === 'svgScene' ? String(props.template.content.attrs?.config.kind ?? '') : '')
const isAudio = computed(() => sceneKind.value.startsWith('audio-'))
const audioStyle = computed(() => props.template.content.type === 'svgScene' ? String(props.template.content.attrs?.config.audio?.style ?? 'vinyl') : 'vinyl')
const emit = defineEmits<{ select: []; toggleFavorite: []; rename: []; delete: []; export: [] }>()
</script>

<template>
  <article class="template-card" :class="{ compact }">
    <button class="template-select" type="button" :aria-label="`使用${template.name}`" @click="emit('select')">
      <span v-if="isAudio" class="template-preview audio-template-preview" :class="`preview-${audioStyle}`" :style="{ '--preview-accent': template.accent }">
        <span v-if="audioStyle === 'vinyl'" class="mini-disc"><i></i></span>
        <span v-else-if="audioStyle === 'podcast'" class="mini-podcast"><i></i><b></b><em></em></span>
        <span v-else class="mini-radio"><i v-for="index in 7" :key="index"></i></span>
        <small>{{ sceneKind === 'audio-player' ? 'AUDIO PLAYER' : 'AUDIO + SVG' }}</small>
      </span>
      <span v-else class="template-preview" :style="{ '--preview-accent': template.accent }">
        <span class="preview-line short"></span><span class="preview-line"></span><span class="preview-line"></span>
        <span class="preview-chip"></span>
      </span>
      <span class="template-info"><strong>{{ template.name }}</strong><small>{{ template.description }}</small><small v-if="isAudio" class="audio-meta">{{ sceneKind === 'audio-player' ? '真实媒体事件 · 公众号代码独立配置' : '可交互预览 · 支持静态兼容版' }}</small></span>
    </button>
    <button v-if="showFavorite" class="favorite-button" type="button" :class="{ active: favorite }" :aria-label="`${favorite ? '取消收藏' : '收藏'}${template.name}`" :aria-pressed="favorite" @click="emit('toggleFavorite')"><Star class="icon" /></button>
    <div v-if="custom" class="custom-actions"><button type="button" :aria-label="`导出${template.name}`" @click="emit('export')"><Download class="icon" />导出</button><button type="button" :aria-label="`重命名${template.name}`" @click="emit('rename')"><Pencil class="icon" />重命名</button><button type="button" class="delete-custom" :aria-label="`删除${template.name}`" @click="emit('delete')"><Trash2 class="icon" />删除</button></div>
  </article>
</template>

<style scoped>
.template-card { position: relative; inline-size: 100%; border: 1px solid transparent; border-radius: 10px; background: transparent; }
.template-card:hover { border-color: #ded8fa; background: var(--primary-soft); }
.template-select { inline-size: 100%; display: grid; grid-template-columns: 74px minmax(0, 1fr); align-items: center; gap: 11px; padding: 9px; border: 0; background: transparent; text-align: start; }
.template-preview { position: relative; display: grid; align-content: center; gap: 5px; block-size: 62px; padding: 10px; border: 1px solid var(--border); border-radius: 7px; background: white; }
.preview-line { display: block; inline-size: 100%; block-size: 3px; border-radius: 3px; background: #e3e2e8; }
.preview-line.short { inline-size: 58%; block-size: 5px; margin-block-end: 3px; background: var(--preview-accent); }
.preview-chip { position: absolute; inset-block-end: 8px; inset-inline-end: 8px; inline-size: 13px; block-size: 13px; border-radius: 50% 50% 50% 2px; background: var(--preview-accent); opacity: .75; }
.template-info { display: grid; gap: 4px; min-inline-size: 0; padding-inline-end: 18px; }
.template-info strong { font-size: 13px; font-weight: 600; }
.template-info small { color: var(--text-soft); font-size: 11px; line-height: 1.5; }
.audio-template-preview { display: flex; align-items: center; justify-content: center; overflow: hidden; background: linear-gradient(145deg, #191522, color-mix(in srgb, var(--preview-accent) 40%, #211b2d)); }
.audio-template-preview > small { position: absolute; inset-inline-start: 6px; inset-block-end: 4px; color: rgb(255 255 255 / 60%); font-size: 5px; letter-spacing: .08em; }
.mini-disc { position: relative; inline-size: 35px; block-size: 35px; border: 2px solid #48404f; border-radius: 50%; background: repeating-radial-gradient(circle, #121016 0 3px, #302936 4px 5px); }
.mini-disc::before { position: absolute; inset: 9px; border-radius: 50%; background: var(--preview-accent); content: ''; }
.mini-disc i { position: absolute; z-index: 1; inset: 15px; border-radius: 50%; background: white; }
.mini-podcast { display: grid; grid-template-columns: 23px 1fr; gap: 5px; inline-size: 47px; }
.mini-podcast i { grid-row: 1 / 3; inline-size: 23px; block-size: 23px; border-radius: 4px; background: var(--preview-accent); }
.mini-podcast b, .mini-podcast em { align-self: end; block-size: 3px; border-radius: 3px; background: rgb(255 255 255 / 70%); }
.mini-podcast em { align-self: start; inline-size: 70%; }
.mini-radio { display: flex; align-items: center; gap: 3px; block-size: 32px; }
.mini-radio i { inline-size: 3px; block-size: calc(7px + var(--radio-index, 1) * 2px); border-radius: 2px; background: var(--preview-accent); }
.mini-radio i:nth-child(2n) { block-size: 23px; }
.mini-radio i:nth-child(3n) { block-size: 30px; }
.audio-meta { color: var(--preview-accent) !important; font-size: 8px !important; }
.favorite-button { position: absolute; inset-block-start: 10px; inset-inline-end: 7px; display: grid; place-items: center; inline-size: 27px; block-size: 27px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: #aaa6b4; }
.favorite-button:hover { background: white; color: #d29618; }
.favorite-button.active { color: #d29618; }
.favorite-button.active .icon { fill: currentColor; }
.favorite-button .icon { inline-size: 15px; block-size: 15px; }
.compact .template-select { grid-template-columns: 1fr; }
.compact .template-preview { block-size: 86px; }
.custom-actions { display: flex; justify-content: flex-end; gap: 6px; padding: 0 8px 7px; }
.custom-actions button { display: inline-flex; align-items: center; gap: 3px; padding: 4px 6px; border: 0; border-radius: 5px; background: var(--surface-soft); color: var(--text-soft); font-size: 10px; }
.custom-actions .delete-custom:hover { background: #fff0f1; color: var(--danger); }
</style>
