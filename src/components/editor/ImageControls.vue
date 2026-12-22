<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { AlignLeft, AlignCenter, AlignRight, RefreshCw, Trash2 } from '@lucide/vue'
import type { ImageAlignment } from '../../types/article'
import { processImage } from '../../services/imageService'

const props = defineProps<{ editor?: Editor; revision: number }>()
const emit = defineEmits<{ notify: [message: string] }>()
const fileInput = ref<HTMLInputElement>()
const busy = ref(false)
const image = computed(() => {
  void props.revision
  return props.editor?.isActive('wechatImage') ? props.editor.getAttributes('wechatImage') : null
})

function update(attrs: Record<string, unknown>) { props.editor?.chain().focus().updateAttributes('wechatImage', attrs).run() }
function remove() { props.editor?.chain().focus().deleteSelection().run() }
async function replace(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  busy.value = true
  try {
    const result = await processImage(file)
    update({ ...result })
    emit('notify', result.notice ?? '图片已替换')
  } catch (error) {
    emit('notify', error instanceof Error ? error.message : '图片替换失败')
  } finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}
</script>

<template>
  <section v-if="image" class="image-controls">
    <h3 class="section-title">当前图片</h3>
    <div class="image-preview"><img :src="image.src" :alt="image.alt" /></div>
    <label class="field">替代文本<input class="input" :value="image.alt" placeholder="描述图片内容" @change="update({ alt: ($event.target as HTMLInputElement).value })" /></label>
    <div class="field"><span>图片宽度</span><div class="width-options"><button v-for="width in [25, 50, 75, 100]" :key="width" type="button" :class="{ active: image.width === width }" @click="update({ width })">{{ width }}%</button></div></div>
    <div class="field"><span>对齐方式</span><div class="alignment-options">
      <button v-for="option in [{ value: 'left', label: '左对齐', icon: AlignLeft }, { value: 'center', label: '居中', icon: AlignCenter }, { value: 'right', label: '右对齐', icon: AlignRight }]" :key="option.value" type="button" class="icon-button" :class="{ 'is-active': image.alignment === option.value }" :aria-label="option.label" @click="update({ alignment: option.value as ImageAlignment })"><component :is="option.icon" class="icon" /></button>
    </div></div>
    <p v-if="image.isLocal" class="local-note">图片保存在本地草稿中。创建公众号草稿时会自动上传 PNG/JPEG；复制粘贴模式请先配置 HTTPS 图床。</p>
    <div class="image-actions"><button class="button" type="button" :disabled="busy" @click="fileInput?.click()"><RefreshCw class="icon" />{{ busy ? '处理中…' : '替换' }}</button><button class="button button-danger" type="button" @click="remove"><Trash2 class="icon" />删除</button></div>
    <input ref="fileInput" class="sr-only" type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="替换当前图片" @change="replace" />
  </section>
</template>

<style scoped>
.image-controls { display: grid; gap: 16px; }
.section-title { margin: 0; font-size: 13px; }
.image-preview { display: grid; place-items: center; min-block-size: 100px; max-block-size: 180px; padding: 8px; border-radius: 8px; background: var(--surface-soft); overflow: auto; }
.image-preview img { max-block-size: 160px; object-fit: contain; }
.width-options { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.width-options button { padding: 5px 2px; border: 1px solid var(--border); border-radius: 6px; background: white; font-size: 11px; }
.width-options button.active { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); }
.alignment-options { display: flex; gap: 5px; }
.alignment-options button { border: 1px solid var(--border); }
.local-note { margin: 0; padding: 9px; border-radius: 7px; background: #fff8e9; color: var(--warning); font-size: 11px; line-height: 1.6; }
.image-actions { display: flex; gap: 8px; }
</style>
