<script setup lang="ts">
import { computed } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { ArrowDown, ArrowUp, Copy, Trash2, BookmarkPlus } from '@lucide/vue'
import type { ArticleTheme, SvgSceneConfig } from '../../types/article'
import { canMoveSelectedBlock, deleteSelectedBlock, duplicateSelectedBlock, getSelectedBlock, getSelectedScene, moveSelectedBlock, updateSelectedBlockColor } from '../../editor/commands/blocks'
import SvgSceneControls from './SvgSceneControls.vue'
import ThemePanel from './ThemePanel.vue'
import ImageControls from '../editor/ImageControls.vue'
import ArticleOutline from './ArticleOutline.vue'
import PublishCheckPanel from './PublishCheckPanel.vue'
import { useArticleStore } from '../../composables/useArticleStore'

const props = defineProps<{ theme: ArticleTheme; editor?: Editor; revision: number }>()
const emit = defineEmits<{ updateTheme: [patch: Partial<ArticleTheme>]; notify: [message: string]; saveBlock: [] }>()
const selectedImage = computed(() => { void props.revision; return props.editor?.isActive('wechatImage') ?? false })
const selectedBlock = computed(() => { void props.revision; return props.editor ? getSelectedBlock(props.editor) : null })
const selectedScene = computed(() => { void props.revision; return props.editor ? getSelectedScene(props.editor) : null })
const sceneConfig = computed(() => selectedScene.value?.node.attrs.config as SvgSceneConfig | undefined)
const { preserveHistory } = useArticleStore()

function updateScene(config: SvgSceneConfig) {
  if (!props.editor || !selectedScene.value) return
  void preserveHistory('编辑 SVG 场景前')
  props.editor.chain().focus().setNodeSelection(selectedScene.value.pos).updateAttributes('svgScene', { config }).run()
}
function moveBlock(direction: -1 | 1) {
  if (props.editor) moveSelectedBlock(props.editor, direction)
}
function duplicateBlock() {
  if (!props.editor) return
  duplicateSelectedBlock(props.editor)
  emit('notify', '已复制当前样式块')
}
function removeBlock() {
  if (!props.editor) return
  deleteSelectedBlock(props.editor)
  emit('notify', '已删除当前样式块')
}
</script>

<template>
  <div class="properties-panel">
    <div class="inspector-title"><h2 class="panel-heading">排版设置</h2><span>{{ selectedImage ? '图片' : selectedScene ? 'SVG互动' : selectedBlock ? '样式块' : '全文' }}</span></div>
    <ArticleOutline :editor="editor" :revision="revision" />
    <ImageControls v-if="selectedImage" :editor="editor" :revision="revision" @notify="emit('notify', $event)" />
    <SvgSceneControls v-else-if="sceneConfig" :config="sceneConfig" @update="updateScene" @save="emit('saveBlock')" />
    <section v-else-if="selectedBlock" class="block-properties">
      <h3 class="section-title">当前样式块</h3>
      <p class="panel-description">修改强调色只影响当前块，正文仍可直接编辑。</p>
      <label class="field">块强调色<input type="color" :value="selectedBlock.node.attrs.themeColor || theme.primary" @input="editor && updateSelectedBlockColor(editor, ($event.target as HTMLInputElement).value)" /></label>
      <button class="button" type="button" @click="editor && updateSelectedBlockColor(editor, '')">跟随全文主题</button>
      <button class="button save-component" type="button" @click="emit('saveBlock')"><BookmarkPlus class="icon" />存为我的组件</button>
      <div class="block-action-grid">
        <button class="button" type="button" :disabled="!editor || !canMoveSelectedBlock(editor, -1)" @click="moveBlock(-1)"><ArrowUp class="icon" />上移</button>
        <button class="button" type="button" :disabled="!editor || !canMoveSelectedBlock(editor, 1)" @click="moveBlock(1)"><ArrowDown class="icon" />下移</button>
        <button class="button" type="button" @click="duplicateBlock"><Copy class="icon" />复制</button>
        <button class="button button-danger" type="button" @click="removeBlock"><Trash2 class="icon" />删除</button>
      </div>
      <div class="divider"></div>
      <ThemePanel :theme="theme" @update="emit('updateTheme', $event)" @notify="emit('notify', $event)" />
    </section>
    <ThemePanel v-else :theme="theme" @update="emit('updateTheme', $event)" @notify="emit('notify', $event)" />
    <PublishCheckPanel :editor="editor" />
    <div class="inspector-tip"><strong>排版小贴士</strong><p>正文字号建议 14–16px，行高 1.75–2 倍。重点不必太多，恰到好处的留白更耐看。</p></div>
  </div>
</template>

<style scoped>
.properties-panel { display: grid; gap: 20px; padding: 20px; }
.inspector-title { display: flex; align-items: center; justify-content: space-between; }
.inspector-title > span { padding: 3px 7px; border-radius: 5px; background: var(--primary-soft); color: var(--primary); font-size: 10px; }
.block-properties { display: grid; gap: 16px; }
.block-action-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.block-action-grid .button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
.block-action-grid .icon { inline-size: 14px; block-size: 14px; }
.save-component { display: inline-flex; align-items: center; justify-content: center; gap: 6px; color: var(--primary); }
.save-component .icon { inline-size: 14px; block-size: 14px; }
.section-title { margin: 0; font-size: 13px; }
.divider { border-block-start: 1px solid var(--border); }
.inspector-tip { margin-block-start: 4px; padding: 13px; border-radius: 9px; background: var(--surface-soft); color: var(--text-soft); font-size: 11px; line-height: 1.7; }
.inspector-tip strong { color: var(--text); font-size: 12px; }
.inspector-tip p { margin: 5px 0 0; }
</style>
