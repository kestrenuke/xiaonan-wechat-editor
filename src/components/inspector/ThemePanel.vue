<script setup lang="ts">
import { ref } from 'vue'
import { BookmarkPlus, Trash2 } from '@lucide/vue'
import type { ArticleTheme } from '../../types/article'
import { themes } from '../../editor/themes'
import { useUserPreferences } from '../../services/userPreferences'

const props = defineProps<{ theme: ArticleTheme }>()
const emit = defineEmits<{ update: [patch: Partial<ArticleTheme>]; notify: [message: string] }>()
const { preferences, saveCustomTheme, deleteCustomTheme } = useUserPreferences()
const themeName = ref('')
const themeKeys = ['primary', 'heading', 'text', 'muted', 'background', 'fontSize', 'lineHeight', 'letterSpacing', 'paragraphSpacing'] as const

function numberValue(event: Event) { return Number((event.target as HTMLInputElement).value) }
function selectTheme(theme: ArticleTheme) { emit('update', { ...theme }) }
function isActive(theme: ArticleTheme) { return themeKeys.every(key => props.theme[key] === theme[key]) }
function saveTheme() {
  const saved = saveCustomTheme({ ...props.theme, name: themeName.value || `我的主题 ${preferences.customThemes.length + 1}` })
  if (!saved) { emit('notify', '主题未保存：最多保存 12 套，并需允许浏览器使用本地存储'); return }
  themeName.value = ''
  emit('update', { ...saved })
  emit('notify', `已保存主题“${saved.name}”，可在其他文章中复用`)
}
function removeTheme(id: string, name: string) {
  if (!window.confirm(`删除主题预设“${name}”吗？已应用此预设的文章不会受影响。`)) return
  if (deleteCustomTheme(id)) emit('notify', `已删除主题预设“${name}”`)
  else emit('notify', '主题预设删除失败，请重试')
}
</script>

<template>
  <section class="theme-panel">
    <h3 class="section-title">整体主题</h3>
    <div class="theme-grid">
      <button v-for="item in themes" :key="item.id" type="button" :class="{ active: isActive(item) }" :aria-label="`应用${item.name}主题`" @click="selectTheme(item)"><span :style="{ background: item.primary }"></span>{{ item.name }}</button>
    </div>
    <div class="theme-fields">
      <label class="field">正文字号 <span class="field-value">{{ theme.fontSize }}px</span><input type="range" min="13" max="20" step="1" :value="theme.fontSize" @input="emit('update', { fontSize: numberValue($event) })" /></label>
      <label class="field">正文行高 <span class="field-value">{{ theme.lineHeight }}</span><input type="range" min="1.4" max="2.4" step="0.05" :value="theme.lineHeight" @input="emit('update', { lineHeight: numberValue($event) })" /></label>
      <label class="field">字间距 <span class="field-value">{{ theme.letterSpacing }}px</span><input type="range" min="0" max="2" step="0.1" :value="theme.letterSpacing" @input="emit('update', { letterSpacing: numberValue($event) })" /></label>
      <label class="field">段间距 <span class="field-value">{{ theme.paragraphSpacing }}px</span><input type="range" min="8" max="40" step="1" :value="theme.paragraphSpacing" @input="emit('update', { paragraphSpacing: numberValue($event) })" /></label>
    </div>
    <label class="color-field">主题强调色<input type="color" :value="theme.primary" aria-label="主题强调色" @input="emit('update', { primary: ($event.target as HTMLInputElement).value })" /><code>{{ theme.primary }}</code></label>
    <div class="custom-themes">
      <div class="custom-heading"><h4>我的主题</h4><span>{{ preferences.customThemes.length }}/12</span></div>
      <div class="save-theme"><input v-model="themeName" maxlength="20" placeholder="给当前排版起个名字" aria-label="自定义主题名称" @keydown.enter.prevent="saveTheme" /><button class="button" type="button" aria-label="保存当前主题" @click="saveTheme"><BookmarkPlus class="icon" />保存</button></div>
      <div v-if="preferences.customThemes.length" class="custom-list">
        <div v-for="item in preferences.customThemes" :key="item.id" class="custom-item" :class="{ active: isActive(item) && props.theme.id === item.id }">
          <button type="button" :aria-label="`应用自定义主题${item.name}`" @click="selectTheme(item)"><i :style="{ background: item.primary }"></i><span>{{ item.name }}</span></button>
          <button class="icon-button" type="button" :aria-label="`删除自定义主题${item.name}`" @click="removeTheme(item.id, item.name)"><Trash2 class="icon" /></button>
        </div>
      </div>
      <p v-else class="custom-empty">调好字号、行距和颜色后，保存为可复用的主题。</p>
    </div>
  </section>
</template>

<style scoped>
.theme-panel { display: grid; gap: 17px; }
.section-title { margin: 0; font-size: 13px; }
.theme-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.theme-grid button { display: grid; place-items: center; gap: 5px; padding: 8px 3px; border: 1px solid var(--border); border-radius: 8px; background: white; color: var(--text-soft); font-size: 11px; }
.theme-grid button span { inline-size: 24px; block-size: 24px; border-radius: 50% 50% 50% 5px; }
.theme-grid button.active { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); }
.theme-fields { display: grid; gap: 14px; }
.field { position: relative; }
.field-value { float: inline-end; color: var(--text); font-variant-numeric: tabular-nums; }
input[type="range"] { inline-size: 100%; accent-color: var(--primary); }
.color-field { display: flex; align-items: center; gap: 8px; color: var(--text-soft); font-size: 12px; }
.color-field input { inline-size: 27px; block-size: 27px; padding: 0; border: 0; background: transparent; }
.color-field code { color: var(--text); }
.custom-themes { display: grid; gap: 10px; padding-block-start: 15px; border-block-start: 1px solid var(--border); }
.custom-heading { display: flex; align-items: center; justify-content: space-between; }
.custom-heading h4 { margin: 0; font-size: 12px; }
.custom-heading span { color: var(--text-faint); font-size: 10px; }
.save-theme { display: flex; gap: 6px; }
.save-theme input { min-inline-size: 0; flex: 1; padding: 7px 9px; border: 1px solid var(--border); border-radius: 7px; outline: 0; background: white; font-size: 11px; }
.save-theme input:focus { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
.save-theme .button { flex: 0 0 auto; min-block-size: 32px; padding-inline: 8px; font-size: 11px; }
.custom-list { display: grid; gap: 5px; }
.custom-item { display: flex; align-items: center; border: 1px solid var(--border); border-radius: 8px; background: white; }
.custom-item.active { border-color: var(--primary); background: var(--primary-soft); }
.custom-item > button:first-child { display: flex; min-inline-size: 0; flex: 1; align-items: center; gap: 8px; padding: 8px; border: 0; background: transparent; text-align: start; font-size: 11px; }
.custom-item i { inline-size: 18px; block-size: 18px; flex: 0 0 auto; border-radius: 50% 50% 50% 3px; }
.custom-item span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.custom-item .icon-button { min-inline-size: 30px; padding-inline: 5px; color: var(--text-faint); }
.custom-item .icon { inline-size: 13px; block-size: 13px; }
.custom-empty { margin: 0; color: var(--text-faint); font-size: 10px; line-height: 1.7; }
</style>
