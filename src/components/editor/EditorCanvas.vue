<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { EditorContent, type Editor } from '@tiptap/vue-3'
import type { JSONContent } from '@tiptap/core'
import type { ArticleTheme, BlockTemplate, ProcessedImage } from '../../types/article'
import { saveImageAsset } from '../../services/assetStorage'
import { createArticleEditor } from '../../editor/createEditor'
import { getSelectedBlock } from '../../editor/commands/blocks'
import { processImage } from '../../services/imageService'
import EditorToolbar from './EditorToolbar.vue'
import BlockActions from './BlockActions.vue'
import FindReplacePanel from './FindReplacePanel.vue'
import LinkEditor from './LinkEditor.vue'
import QuickInsertPanel from './QuickInsertPanel.vue'
import ShortcutHelp from './ShortcutHelp.vue'
import { filterSlashTemplates, getSlashCommand, insertSlashTemplate, type SlashCommandState } from '../../editor/slashCommand'
import { blockTemplates } from '../../editor/templates/blocks'
import { svgSceneTemplates } from '../../editor/templates/svgScenes'
import { useUserPreferences } from '../../services/userPreferences'

const props = defineProps<{ content: JSONContent; theme: ArticleTheme }>()
const emit = defineEmits<{ update: [content: JSONContent]; notify: [message: string]; selection: []; focus: []; saveBlock: [] }>()
const editor = shallowRef<Editor>()
const revision = ref(0)
const imageBusy = ref(false)
const findOpen = ref(false)
const linkOpen = ref(false)
const shortcutsOpen = ref(false)
const fileInput = ref<HTMLInputElement>()
const { preferences } = useUserPreferences()
const slashState = ref<SlashCommandState | null>(null)
const slashActive = ref(0)
const slashTemplates = computed(() => filterSlashTemplates([...preferences.customBlocks, ...svgSceneTemplates, ...blockTemplates], slashState.value?.query ?? '').slice(0, 6))
watch(slashTemplates, () => { slashActive.value = 0 })
const hasSelectedBlock = computed(() => {
  void revision.value
  return editor.value ? Boolean(getSelectedBlock(editor.value)) : false
})
const canvasStyle = computed(() => ({
  '--article-primary': props.theme.primary,
  '--article-heading': props.theme.heading,
  '--article-text': props.theme.text,
  '--article-muted': props.theme.muted,
  '--article-background': props.theme.background,
  '--article-font-size': `${props.theme.fontSize}px`,
  '--article-line-height': props.theme.lineHeight,
  '--article-letter-spacing': `${props.theme.letterSpacing}px`,
  '--article-paragraph-spacing': `${props.theme.paragraphSpacing}px`,
}))

onMounted(() => {
  editor.value = createArticleEditor({
    content: props.content,
    onUpdate: content => emit('update', content),
    onSelection: () => { revision.value += 1; syncSlashCommand(); emit('selection') },
    onImage: insertImage,
    onKeyDown: handleQuickInsertKeydown,
  })
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  editor.value?.destroy()
})

watch(() => props.content, content => {
  if (!editor.value) return
  const current = JSON.stringify(editor.value.getJSON())
  if (JSON.stringify(content) !== current) editor.value.commands.setContent(content)
})

function syncSlashCommand() {
  slashState.value = editor.value ? getSlashCommand(editor.value) : null
}
function closeSlashCommand() { slashState.value = null }
function selectSlashTemplate(template: BlockTemplate) {
  if (!editor.value || !slashState.value) return
  insertSlashTemplate(editor.value, template, slashState.value)
  closeSlashCommand()
  emit('notify', `已插入“${template.name}”`)
}
function handleQuickInsertKeydown(event: KeyboardEvent) {
  if (!slashState.value) return false
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (slashTemplates.value.length) slashActive.value = (slashActive.value + (event.key === 'ArrowDown' ? 1 : -1) + slashTemplates.value.length) % slashTemplates.value.length
    return true
  }
  if (event.key === 'Enter' && slashTemplates.value.length) {
    event.preventDefault()
    event.stopPropagation()
    selectSlashTemplate(slashTemplates.value[slashActive.value])
    return true
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeSlashCommand()
    return true
  }
  return false
}

function insertProcessedImage(image: ProcessedImage, position?: number) {
  const node = { type: 'wechatImage', attrs: { ...image, width: 100, alignment: 'center' } }
  if (image.notice) emit('notify', image.notice)
  const chain = editor.value?.chain().focus()
  if (!chain) return
  if (typeof position === 'number') chain.insertContentAt(position, node).run()
  else {
    const selected = getSelectedBlock(editor.value!)
    const { $from } = editor.value!.state.selection
    const insertPosition = selected ? selected.pos + selected.node.nodeSize : $from.depth > 0 ? $from.after(1) : editor.value!.state.doc.content.size - 1
    chain.insertContentAt(insertPosition, node).run()
  }
}

async function insertImage(file: File, position?: number) {
  if (imageBusy.value) { emit('notify', '正在处理上一张图片，请稍候'); return }
  imageBusy.value = true
  try {
    const image = await processImage(file)
    const saved = await saveImageAsset({ src: image.src, name: image.alt, width: image.width, height: image.height, size: image.size, mime: image.mime, source: 'upload' })
    insertProcessedImage(image, position)
    if (saved.duplicate) emit('notify', '相同图片已在素材中心，已自动复用')
  } catch (error) {
    emit('notify', error instanceof Error ? error.message : '图片处理失败')
  } finally {
    imageBusy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

function chooseImage() { fileInput.value?.click() }
function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    closeSlashCommand()
    findOpen.value = true
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    closeSlashCommand()
    linkOpen.value = true
  }
}
function onFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (file) void insertImage(file)
}
function clearBlockSelection() {
  if (!editor.value) return
  let target = editor.value.state.doc.content.size - 1
  editor.value.state.doc.descendants((node, pos) => {
    if (node.type.name === 'paragraph' && editor.value!.state.doc.resolve(pos).parent.type.name !== 'wechatBlock') {
      target = pos + 1
      return false
    }
    return true
  })
  editor.value.chain().setTextSelection(target).focus().run()
  revision.value += 1
}

defineExpose({ insertImage, insertProcessedImage, getEditor: () => editor.value })
</script>

<template>
  <section class="editor-wrap">
    <div class="canvas-shell" :style="canvasStyle">
      <EditorToolbar :editor="editor" :revision="revision" :image-busy="imageBusy" @image="chooseImage" @find="findOpen = true" @link="linkOpen = true" @focus="emit('focus')" @shortcuts="shortcutsOpen = !shortcutsOpen" />
      <ShortcutHelp v-if="shortcutsOpen" @close="shortcutsOpen = false" />
      <QuickInsertPanel v-if="slashState" :templates="slashTemplates" :query="slashState.query" :active-index="slashActive" @select="selectSlashTemplate" @hover="slashActive = $event" @close="closeSlashCommand" />
      <LinkEditor v-if="linkOpen" :editor="editor" @close="linkOpen = false" @notify="emit('notify', $event)" />
      <FindReplacePanel v-if="findOpen" :editor="editor" :revision="revision" @close="findOpen = false" @notify="emit('notify', $event)" />
      <BlockActions v-if="editor && hasSelectedBlock" :editor="editor" :revision="revision" @close="clearBlockSelection" @save="emit('saveBlock')" />
      <div v-if="imageBusy" class="image-processing" role="status">正在优化并插入图片，请稍候…</div>
      <EditorContent :editor="editor" class="editor-content" />
    </div>
    <input ref="fileInput" class="sr-only" type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="选择要插入的图片" :disabled="imageBusy" @change="onFileChange" />
  </section>
</template>

<style scoped>
.editor-wrap { inline-size: 100%; display: flex; justify-content: center; padding: 24px 24px 56px; }
.canvas-shell { inline-size: 430px; max-inline-size: 100%; min-block-size: 680px; align-self: start; background: white; box-shadow: 0 4px 24px rgb(30 29 48 / 8%); border: 1px solid var(--border); border-radius: 4px; }
.editor-content { padding: 30px 27px 64px; }
.image-processing { padding: 9px 14px; border-block-end: 1px solid var(--border); background: var(--primary-soft); color: var(--primary); text-align: center; font-size: 11px; }
:global(.article-prose) { min-block-size: 570px; outline: none; color: var(--article-text); font-size: var(--article-font-size); line-height: var(--article-line-height); letter-spacing: var(--article-letter-spacing); }
:global(.article-prose p) { margin: 0 0 var(--article-paragraph-spacing); text-wrap: pretty; }
:global(.article-prose h1), :global(.article-prose h2), :global(.article-prose h3) { margin: 1.4em 0 .7em; color: var(--article-heading); line-height: 1.45; letter-spacing: .02em; text-wrap: balance; }
:global(.article-prose h2) { font-size: 21px; }
:global(.article-prose h3) { font-size: 18px; }
:global(.article-prose ul), :global(.article-prose ol) { margin: 0 0 var(--article-paragraph-spacing); padding-inline-start: 24px; }
:global(.article-prose li) { margin-block-end: 6px; }
:global(.article-prose li p) { margin: 0; }
:global(.article-prose blockquote) { margin: 0 0 var(--article-paragraph-spacing); padding: 8px 14px; border-inline-start: 3px solid var(--article-primary); background: var(--article-background); color: var(--article-muted); }
:global(.article-prose blockquote p:last-child) { margin-block-end: 0; }
:global(.article-prose hr) { margin: 32px 0; border: 0; border-block-start: 1px solid #e5e3e8; }
:global(.article-prose a) { color: var(--article-primary); text-decoration: underline; text-underline-offset: 3px; }
:global(.article-prose mark) { padding: 1px 2px; }
:global(.article-prose .ProseMirror-selectednode) { outline: 2px solid var(--article-primary); outline-offset: 5px; }
:global(.article-prose img) { border-radius: 2px; }
:global(.wechat-block) { position: relative; margin: 0 0 var(--article-paragraph-spacing); padding: 17px 18px; border-radius: 5px; background: var(--article-background); color: var(--article-text); }
:global(.wechat-block > :last-child) { margin-block-end: 0 !important; }
:global(.wechat-block[data-kind="heading"]) { padding: 10px 0 12px; border-block-end: 2px solid var(--block-color, var(--article-primary)); background: transparent; color: var(--article-heading); font-size: 19px; font-weight: 700; text-align: center; }
:global(.wechat-block[data-kind="heading"] p) { margin: 0; }
:global(.wechat-block[data-kind="card"]) { border-block-start: 3px solid var(--block-color, var(--article-primary)); border-radius: 3px; }
:global(.wechat-block[data-kind="quote"]) { border-inline-start: 4px solid var(--block-color, var(--article-primary)); border-radius: 0 4px 4px 0; background: transparent; color: var(--article-muted); font-style: italic; }
:global(.wechat-block[data-kind="notice"]) { border: 1px dashed var(--block-color, var(--article-primary)); background: color-mix(in srgb, var(--article-background) 65%, white); }
:global(.wechat-block[data-kind="steps"]) { border-inline-start: 4px solid var(--block-color, var(--article-primary)); border-radius: 0; background: transparent; }
:global(.wechat-block[data-kind="divider"]) { display: grid; place-items: center; min-block-size: 18px; padding: 0; background: transparent; }
:global(.wechat-block[data-kind="divider"]::before) { content: ""; inline-size: 100%; block-size: 1px; background: var(--block-color, var(--article-primary)); }
:global(.wechat-block[data-kind="divider"] > *) { display: none; }
:global(.wechat-block[data-kind="follow"]) { padding: 22px 16px; border-radius: 40px 4px 40px 4px; background: var(--block-color, var(--article-primary)); color: white; text-align: center; }
:global(.wechat-block[data-kind="follow"] p) { margin: 0; }
:global(.wechat-block:focus-within) { outline: 2px solid color-mix(in srgb, var(--article-primary) 55%, transparent); outline-offset: 3px; }
@media (prefers-reduced-motion: no-preference) {
  :global(.wechat-block[data-kind="cover"]::before), :global(.wechat-block[data-kind="aurora"]::before) { animation: visual-drift 9s ease-in-out infinite alternate; }
  :global(.wechat-block[data-kind="poster"]::before) { animation: poster-pulse 3s ease-in-out infinite; }
  @keyframes visual-drift { to { transform: translate(18%, 12%) scale(1.25); } }
  @keyframes poster-pulse { 50% { opacity: .45; transform: scale(1.15); } }
}
:global(.wechat-block[data-kind="cover"]), :global(.wechat-block[data-kind="aurora"]) { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: center; min-block-size: calc(100dvh - 190px); padding: 56px 25px; overflow: hidden; background: linear-gradient(145deg, #15132d, #5541a8 58%, #d6789d); color: white; text-align: center; }
:global(.wechat-block[data-kind="aurora"]) { background: linear-gradient(155deg, #082f36, #0c766e 45%, #5b55a7 80%, #cc6f8d); }
:global(.wechat-block[data-kind="cover"]::before), :global(.wechat-block[data-kind="aurora"]::before) { content: ""; position: absolute; z-index: -1; inset: -25%; background: radial-gradient(circle at 30% 30%, rgb(255 255 255 / 35%), transparent 30%), radial-gradient(circle at 70% 60%, rgb(105 239 220 / 30%), transparent 34%); }
:global(.wechat-block[data-kind="cover"] p), :global(.wechat-block[data-kind="aurora"] p) { position: relative; margin-block-end: 18px; }
:global(.wechat-block[data-kind="cover"] p:nth-child(2)), :global(.wechat-block[data-kind="aurora"] p:nth-child(2)) { font-size: 29px; line-height: 1.35; letter-spacing: 2px; }
:global(.wechat-block[data-kind="cover"] p:first-child), :global(.wechat-block[data-kind="aurora"] p:first-child) { font-size: 10px; letter-spacing: 3px; opacity: .72; }
:global(.wechat-block[data-kind="cover"] p:last-child), :global(.wechat-block[data-kind="aurora"] p:last-child) { font-size: 12px; opacity: .8; }
:global(.wechat-block[data-kind="poster"]) { position: relative; isolation: isolate; min-block-size: 360px; display: flex; flex-direction: column; justify-content: center; overflow: hidden; background: #17181c; color: #f2c657; text-align: center; }
:global(.wechat-block[data-kind="poster"]::before) { content: ""; position: absolute; z-index: -1; inset: 15% -20%; background: radial-gradient(ellipse, rgb(232 182 62 / 35%), transparent 60%); }
:global(.wechat-block[data-kind="poster"] p:nth-child(2)) { margin-block: 14px 24px; font-size: 35px; line-height: 1.3; letter-spacing: 5px; }
:global(.wechat-block[data-kind="poster"] p:first-child), :global(.wechat-block[data-kind="poster"] p:last-child) { color: #e7e2d5; font-size: 10px; letter-spacing: 3px; }
:global(.wechat-block[data-kind="stats"]) { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; padding: 25px 20px; background: #17273f; color: white; text-align: center; }
:global(.wechat-block[data-kind="stats"] p) { margin: 0; }
:global(.wechat-block[data-kind="stats"] p:nth-child(odd)) { align-self: end; color: #80c8ff; font-size: 27px; font-weight: 750; }
:global(.wechat-block[data-kind="stats"] p:nth-child(even)) { align-self: start; color: #b8c5d6; font-size: 11px; }
:global(.wechat-block[data-kind="compare"]) { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; padding: 0; background: transparent; }
:global(.wechat-block[data-kind="compare"] p) { margin: 0; padding: 12px; background: var(--article-background); }
:global(.wechat-block[data-kind="compare"] p:nth-child(4n + 1)), :global(.wechat-block[data-kind="compare"] p:nth-child(4n + 4)) { color: var(--article-primary); font-weight: 700; }
:global(.wechat-block[data-kind="timeline"]) { padding: 8px 8px 8px 23px; border-inline-start: 2px solid var(--article-primary); border-radius: 0; background: transparent; }
:global(.wechat-block[data-kind="timeline"] p) { position: relative; margin-block-end: 12px; }
:global(.wechat-block[data-kind="timeline"] p:nth-child(odd)) { color: var(--article-primary); }
:global(.wechat-block[data-kind="timeline"] p:nth-child(odd)::before) { content: ""; position: absolute; inset-block-start: 8px; inset-inline-start: -29px; inline-size: 9px; block-size: 9px; border: 2px solid white; border-radius: 50%; background: var(--article-primary); box-shadow: 0 0 0 1px var(--article-primary); }
:global(.wechat-block[data-kind="heading-outline"]) { padding: 14px 16px; border: 1.5px solid var(--block-color, var(--article-primary)); border-radius: 12px; background: white; text-align: center; }
:global(.wechat-block[data-kind="heading-number"]) { display: grid; gap: 4px; background: transparent; text-align: left; }
:global(.wechat-block[data-kind="heading-number"]) p:first-child { font-size: 30px; font-weight: 800; color: var(--block-color, var(--article-primary)); }
:global(.wechat-block[data-kind="heading-number"]) p:last-child { font-size: 18px; color: var(--article-heading); font-weight: 700; }
:global(.wechat-block[data-kind="card-quote"]) { background: color-mix(in srgb, var(--article-background) 70%, white); border-left: 3px solid var(--block-color, var(--article-primary)); }
:global(.wechat-block[data-kind="card-profile"]) { display: grid; gap: 6px; text-align: center; }
:global(.wechat-block[data-kind="card-profile"]) p:first-child { font-size: 18px; font-weight: 750; }
:global(.wechat-block[data-kind="card-profile"]) p:nth-child(2) { color: var(--block-color, var(--article-primary)); font-size: 11px; }
:global(.wechat-block[data-kind="card-qa"]) { background: white; }
:global(.wechat-block[data-kind="card-qa"]) p:first-child { color: var(--block-color, var(--article-primary)); }
:global(.wechat-block[data-kind="card-number"]) { display: grid; grid-template-columns: 34px 1fr; gap: 2px 12px; align-items: center; }
:global(.wechat-block[data-kind="card-number"]) p:nth-child(odd) { font-size: 18px; font-weight: 800; color: var(--block-color, var(--article-primary)); }
:global(.wechat-block[data-kind="list-grid"]) { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; padding: 0; background: transparent; }
:global(.wechat-block[data-kind="list-grid"]) p { padding: 12px; background: var(--article-background); border-radius: 10px; }
:global(.wechat-block[data-kind="list-grid"]) p:nth-child(odd) { font-weight: 700; }
:global(.wechat-block[data-kind="notice-success"]) { border: 1px solid var(--block-color, var(--article-primary)); background: color-mix(in srgb, var(--article-background) 70%, white); }
:global(.wechat-block[data-kind="notice-warning"]) { border: 1px dashed #d86745; background: #fff2ed; }
:global(.wechat-block[data-kind="notice-info"]) { border: 1px solid var(--block-color, var(--article-primary)); background: color-mix(in srgb, var(--article-background) 82%, white); }
:global(.wechat-block[data-kind="quote-mark"]) { border-left: 0; text-align: center; font-size: 18px; }
:global(.wechat-block[data-kind="stats-three"]) { grid-template-columns: repeat(3, 1fr); }
:global(.wechat-block[data-kind="stats-hero"]) { padding: 32px 20px; text-align: center; }
:global(.wechat-block[data-kind="stats-hero"]) p:first-child { font-size: 38px; font-weight: 800; color: white; }
:global(.wechat-block[data-kind="compare-card"]) { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 0; background: transparent; }
:global(.wechat-block[data-kind="compare-card"]) p { padding: 12px; background: var(--article-background); }
:global(.wechat-block[data-kind="timeline-event"]) { position: relative; }
:global(.wechat-block[data-kind="follow-comment"]) { background: var(--primary-soft); color: var(--text); }
:global(.wechat-block[data-kind="cover-minimal"]) { min-block-size: 300px; padding: 56px 25px; background: #f7f5f0; color: var(--article-heading); }
:global(.wechat-block[data-kind="cover-minimal"]) p:nth-child(2) { font-size: 26px; font-weight: 800; }
:global(.wechat-block[data-kind="poster-quote"]) { background: #201a1f; color: #f4d7df; }
:global(.wechat-block[data-kind="poster-quote"]) p:nth-child(2) { color: #f2c657; }
@media (max-width: 540px) { .editor-wrap { padding-inline: 12px; } .editor-content { padding-inline: 20px; } }
</style>
