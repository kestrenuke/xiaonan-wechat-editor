<script setup lang="ts">
import { computed, ref } from 'vue'
import { Layers3, LayoutTemplate, Search, Star, History, X, Images, Package } from '@lucide/vue'
import type { ArticleDocument, ArticleTheme, BlockKind, BlockTemplate, ArticleTemplate, ProcessedImage } from '../../types/article'
import AssetLibrary from './AssetLibrary.vue'
import TemplatePackageDialog from './TemplatePackageDialog.vue'
import { createBlockTemplatePackage, serializeTemplatePackage } from '../../services/templatePackage'
import { downloadFile, safeFilename } from '../../services/fileService'
import { blockTemplates } from '../../editor/templates/blocks'
import { svgSceneTemplates } from '../../editor/templates/svgScenes'
import { articleTemplates } from '../../editor/templates/articles'
import { useUserPreferences } from '../../services/userPreferences'
import TemplateCard from './TemplateCard.vue'
import ComponentNameDialog from './ComponentNameDialog.vue'
import ConfirmDialog from '../common/ConfirmDialog.vue'

const props = defineProps<{ article: ArticleDocument; currentId: string }>()
const emit = defineEmits<{ selectBlock: [template: BlockTemplate]; selectArticle: [template: ArticleTemplate]; selectImage: [image: ProcessedImage]; applyPackageArticle: [article: ArticleDocument]; applyPackageTheme: [theme: ArticleTheme]; close: []; notify: [message: string] }>()
const packageDialog = ref<InstanceType<typeof TemplatePackageDialog>>()
const { preferences, toggleFavorite, trackRecent, renameCustomBlock, deleteCustomBlock } = useUserPreferences()
const nameDialog = ref<InstanceType<typeof ComponentNameDialog>>()
const confirmDialog = ref<InstanceType<typeof ConfirmDialog>>()
const activeTab = ref<'blocks' | 'articles' | 'assets'>('blocks')
type LibraryFilter = 'all' | 'favorites' | 'recent' | 'custom' | 'audio-player' | 'audio-interactive' | BlockKind
const activeCategory = ref<LibraryFilter>('all')
const query = ref('')
const articleQuery = ref('')
const categories: { id: LibraryFilter; name: string }[] = [
  { id: 'all', name: '全部' }, { id: 'favorites', name: '收藏' }, { id: 'recent', name: '最近' }, { id: 'custom', name: '我的' }, { id: 'interactive', name: 'SVG互动' },
  { id: 'audio-player', name: '音频播放器' }, { id: 'audio-interactive', name: '音频互动' },
  { id: 'heading', name: '标题' }, { id: 'card', name: '卡片' }, { id: 'quote', name: '引用' },
  { id: 'notice', name: '提示' }, { id: 'steps', name: '步骤' }, { id: 'divider', name: '分割' }, { id: 'follow', name: '结尾' },
  { id: 'cover', name: '全屏' }, { id: 'aurora', name: '极光' }, { id: 'poster', name: '海报' }, { id: 'stats', name: '数据' }, { id: 'compare', name: '对比' }, { id: 'timeline', name: '时间线' },
]
const allBlocks = computed(() => [...preferences.customBlocks, ...svgSceneTemplates, ...blockTemplates])
function templateKind(template: BlockTemplate) { return template.content.type === 'svgScene' ? String(template.content.attrs?.config.kind ?? '') : '' }
const filteredBlocks = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  let items: BlockTemplate[]
  if (activeCategory.value === 'favorites') items = preferences.favoriteBlockIds.map(id => allBlocks.value.find(item => item.id === id)).filter((item): item is BlockTemplate => Boolean(item))
  else if (activeCategory.value === 'recent') items = preferences.recentBlockIds.map(id => allBlocks.value.find(item => item.id === id)).filter((item): item is BlockTemplate => Boolean(item))
  else if (activeCategory.value === 'custom') items = preferences.customBlocks
  else if (activeCategory.value === 'audio-player') items = allBlocks.value.filter(template => templateKind(template) === 'audio-player')
  else if (activeCategory.value === 'audio-interactive') items = allBlocks.value.filter(template => ['audio-cover', 'audio-switch', 'audio-expand'].includes(templateKind(template)))
  else items = allBlocks.value.filter(template => activeCategory.value === 'all' || template.category === activeCategory.value && (activeCategory.value !== 'interactive' || !templateKind(template).startsWith('audio-')))
  return items.filter(template => `${template.name}${template.description}`.toLowerCase().includes(keyword))
})
const filteredArticles = computed(() => {
  const keyword = articleQuery.value.trim().toLowerCase()
  return articleTemplates.filter(template => `${template.name}${template.description}`.toLowerCase().includes(keyword))
})
const emptyText = computed(() => {
  if (query.value) return '没有找到相关样式，换个关键词试试。'
  if (activeCategory.value === 'favorites') return '还没有收藏样式。点击样式卡片右上角的星标，把常用样式放在这里。'
  if (activeCategory.value === 'recent') return '使用过的样式会自动出现在这里，最多保留最近 8 个。'
  if (activeCategory.value === 'custom') return '还没有我的组件。在正文选中样式块，点击“存为我的组件”即可保存。'
  return '这个分类暂时没有样式。'
})
function selectBlock(template: BlockTemplate) { trackRecent(template.id); emit('selectBlock', template) }
function favorite(template: BlockTemplate) {
  const removing = preferences.favoriteBlockIds.includes(template.id)
  if (toggleFavorite(template.id)) emit('notify', removing ? `已取消收藏“${template.name}”` : `已收藏“${template.name}”`)
  else emit('notify', '收藏偏好保存失败，请检查浏览器存储权限')
}
async function renameBlock(template: BlockTemplate) {
  const name = await nameDialog.value?.open({ title: '重命名我的组件', initialName: template.name })
  if (!name) return
  try {
    const saved = renameCustomBlock(template.id, name)
    emit('notify', `已重命名为“${saved.name}”`)
  } catch (error) { emit('notify', error instanceof Error ? error.message : '组件重命名失败') }
}
async function removeBlock(template: BlockTemplate) {
  const confirmed = await confirmDialog.value?.open({ title: `删除“${template.name}”？`, description: '只会从素材库删除这个组件，已经插入文章的内容不会受影响。', actionLabel: '删除组件' })
  if (!confirmed) return
  if (deleteCustomBlock(template.id)) emit('notify', '组件已删除，文章内容不受影响')
  else emit('notify', '组件删除失败，请检查浏览器存储权限')
}
function exportBlock(template: BlockTemplate) {
  try {
    const value = createBlockTemplatePackage(template)
    downloadFile(serializeTemplatePackage(value), `${safeFilename(template.name)}.xiaonan.json`, 'application/json;charset=utf-8')
    emit('notify', `已导出“${template.name}”组件模板包`)
  } catch (error) { emit('notify', error instanceof Error ? error.message : '组件导出失败') }
}
defineExpose({ openPackages: () => packageDialog.value?.open() })
</script>

<template>
  <section class="style-library">
    <div class="library-title"><div><h2 class="panel-heading">样式素材</h2><p class="panel-description">点击样式，插入当前文章</p></div><button class="icon-button mobile-close" type="button" aria-label="关闭素材库" @click="emit('close')"><X class="icon" /></button></div>
    <div class="library-tabs" role="tablist" aria-label="素材类型">
      <button type="button" role="tab" :aria-selected="activeTab === 'blocks'" :class="{ active: activeTab === 'blocks' }" @click="activeTab = 'blocks'"><Layers3 class="icon" />单样式</button>
      <button type="button" role="tab" :aria-selected="activeTab === 'articles'" :class="{ active: activeTab === 'articles' }" @click="activeTab = 'articles'"><LayoutTemplate class="icon" />全文模板</button>
      <button type="button" role="tab" :aria-selected="activeTab === 'assets'" :class="{ active: activeTab === 'assets' }" @click="activeTab = 'assets'"><Images class="icon" />图片素材</button>
    </div>
    <button class="package-open" type="button" @click="packageDialog?.open()"><Package class="icon" />模板包导入 / 导出<span>安全分享</span></button>
    <template v-if="activeTab === 'blocks'">
      <label class="search-box"><Search class="icon" /><input v-model="query" type="search" placeholder="搜索样式" aria-label="搜索样式" /></label>
      <div class="category-list" aria-label="样式分类">
        <button v-for="category in categories" :key="category.id" type="button" :class="{ active: activeCategory === category.id }" :aria-pressed="activeCategory === category.id" @click="activeCategory = category.id"><Star v-if="category.id === 'favorites'" class="category-icon" /><History v-else-if="category.id === 'recent'" class="category-icon" />{{ category.name }}</button>
      </div>
      <div class="template-list">
        <TemplateCard v-for="template in filteredBlocks" :key="template.id" :template="template" show-favorite :favorite="preferences.favoriteBlockIds.includes(template.id)" :custom="template.custom" @select="selectBlock(template)" @toggle-favorite="favorite(template)" @rename="renameBlock(template)" @delete="removeBlock(template)" @export="exportBlock(template)" />
        <p v-if="filteredBlocks.length === 0" class="empty-state">{{ emptyText }}</p>
      </div>
    </template>
    <template v-else-if="activeTab === 'articles'">
      <label class="search-box"><Search class="icon" /><input v-model="articleQuery" type="search" placeholder="搜索全文模板" aria-label="搜索全文模板" /></label>
      <p class="template-tip">共 {{ filteredArticles.length }} 套匹配模板。应用前会请你确认，并自动备份当前正文。</p>
      <div class="template-list article-list">
        <TemplateCard v-for="template in filteredArticles" :key="template.id" :template="template" compact @select="emit('selectArticle', template)" />
        <p v-if="filteredArticles.length === 0" class="empty-state">没有找到相关全文模板，换个关键词试试。</p>
      </div>
    </template>
    <AssetLibrary v-else :article="props.article" :current-id="props.currentId" @select="emit('selectImage', $event)" @notify="emit('notify', $event)" />
    <TemplatePackageDialog ref="packageDialog" :article="props.article" @apply-article="emit('applyPackageArticle', $event)" @apply-theme="emit('applyPackageTheme', $event)" @notify="emit('notify', $event)" />
    <ComponentNameDialog ref="nameDialog" />
    <ConfirmDialog ref="confirmDialog" />
  </section>
</template>

<style scoped>
.style-library { padding: 18px 13px 24px; }
.library-title { display: flex; align-items: flex-start; justify-content: space-between; padding-inline: 7px; }
.mobile-close { display: none; }
.library-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-block: 17px; padding: 4px; border-radius: 9px; background: var(--surface-soft); }
.library-tabs button { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 7px; border: 0; border-radius: 6px; background: transparent; color: var(--text-soft); font-size: 12px; }
.library-tabs button.active { background: white; color: var(--primary); box-shadow: var(--shadow-sm); font-weight: 600; }
.package-open { display: flex; align-items: center; gap: 6px; inline-size: calc(100% - 8px); min-block-size: 32px; margin: -5px 4px 12px; padding: 6px 9px; border: 1px solid var(--border); border-radius: 7px; background: white; color: var(--primary); font-size: 11px; }
.package-open .icon { inline-size: 13px; }
.package-open span { margin-inline-start: auto; color: var(--text-faint); font-size: 9px; }
.search-box { display: flex; align-items: center; gap: 7px; margin: 0 4px 12px; padding: 0 9px; border: 1px solid var(--border); border-radius: 8px; color: var(--text-faint); }
.search-box input { min-inline-size: 0; inline-size: 100%; min-block-size: 34px; border: 0; outline: 0; background: transparent; font-size: 12px; }
.category-list { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 4px 13px; }
.category-list button { display: inline-flex; align-items: center; gap: 3px; min-block-size: 27px; padding: 3px 9px; border: 0; border-radius: 6px; background: var(--surface-soft); color: var(--text-soft); font-size: 11px; }
.category-list button.active { background: var(--primary-soft); color: var(--primary); font-weight: 650; }
.category-icon { inline-size: 11px; block-size: 11px; }
.template-list { display: grid; gap: 4px; }
.article-list { grid-template-columns: 1fr; }
.template-tip, .empty-state { margin: 0 5px 10px; color: var(--text-soft); font-size: 11px; line-height: 1.7; }
.empty-state { padding: 30px 12px; border: 1px dashed var(--border); border-radius: 9px; text-align: center; }
@media (max-width: 1100px) { .mobile-close { display: inline-flex; } }
</style>
