<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ImagePlus, Pencil, RefreshCw, Search, Trash2, Upload, X } from '@lucide/vue'
import type { ArticleDocument, ProcessedImage } from '../../types/article'
import type { ImageAsset } from '../../types/creative'
import { assetAsProcessedImage, deleteImageAsset, getAssetStorageUsage, listImageAssets, renameImageAsset, replaceImageAsset, saveImageAsset } from '../../services/assetStorage'
import { processImage } from '../../services/imageService'
import ComponentNameDialog from './ComponentNameDialog.vue'

const props = defineProps<{ article: ArticleDocument; currentId: string }>()
const emit = defineEmits<{ select: [image: ProcessedImage]; notify: [message: string] }>()
const assets = ref<ImageAsset[]>([])
const query = ref('')
const busy = ref(false)
const usage = ref({ count: 0, bytes: 0, quota: undefined as number | undefined, usage: undefined as number | undefined })
const uploadInput = ref<HTMLInputElement>()
const replaceInput = ref<HTMLInputElement>()
const nameDialog = ref<InstanceType<typeof ComponentNameDialog>>()
const replacingId = ref('')
const preview = ref<ImageAsset>()
const filtered = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return assets.value.filter(asset => !keyword || asset.name.toLowerCase().includes(keyword))
})
const formatBytes = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

async function refresh() {
  assets.value = await listImageAssets()
  usage.value = await getAssetStorageUsage()
}
async function upload(file?: File) {
  if (!file || busy.value) return
  busy.value = true
  try {
    const image = await processImage(file)
    const saved = await saveImageAsset({ src: image.src, name: image.alt, width: image.width, height: image.height, size: image.size, mime: image.mime, source: 'upload' })
    await refresh()
    emit('notify', saved.duplicate ? '相同图片已在素材中心，已为你复用' : `已保存“${saved.asset.name}”到素材中心`)
  } catch (error) { emit('notify', error instanceof Error ? error.message : '图片上传失败') }
  finally { busy.value = false; if (uploadInput.value) uploadInput.value.value = '' }
}
async function rename(asset: ImageAsset) {
  const name = await nameDialog.value?.open({ title: '重命名图片素材', initialName: asset.name })
  if (!name) return
  try { await renameImageAsset(asset.id, name); await refresh(); emit('notify', '素材已重命名') }
  catch (error) { emit('notify', error instanceof Error ? error.message : '重命名失败') }
}
async function remove(asset: ImageAsset) {
  if (!window.confirm(`从素材中心删除“${asset.name}”？正在被文章引用的图片会受到保护。`)) return
  try { await deleteImageAsset(asset.id, { id: props.currentId, article: props.article }); preview.value = undefined; await refresh(); emit('notify', '未引用素材已删除') }
  catch (error) { emit('notify', error instanceof Error ? error.message : '素材删除失败') }
}
function chooseReplacement(asset: ImageAsset) {
  replacingId.value = asset.id
  replaceInput.value?.click()
}
async function replace(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !replacingId.value) return
  busy.value = true
  try {
    const image = await processImage(file)
    await replaceImageAsset(replacingId.value, { src: image.src, width: image.width, height: image.height, size: image.size, mime: image.mime })
    await refresh()
    emit('notify', '素材已替换；已经插入文章的内容保持不变')
  } catch (error) { emit('notify', error instanceof Error ? error.message : '素材替换失败') }
  finally { busy.value = false; replacingId.value = ''; input.value = '' }
}
function select(asset: ImageAsset) {
  emit('select', assetAsProcessedImage(asset))
  emit('notify', `已插入素材“${asset.name}”`)
}
onMounted(() => { void refresh().catch(error => emit('notify', error instanceof Error ? error.message : '素材读取失败')) })
defineExpose({ refresh })
</script>

<template>
  <section class="asset-library">
    <div class="asset-actions"><button class="button button-primary" type="button" :disabled="busy" @click="uploadInput?.click()"><ImagePlus class="icon" />{{ busy ? '正在处理…' : '上传图片' }}</button><button class="icon-button" type="button" aria-label="刷新素材" @click="refresh"><RefreshCw class="icon" /></button></div>
    <label class="asset-search"><Search class="icon" /><input v-model="query" type="search" placeholder="搜索图片素材" aria-label="搜索图片素材" /></label>
    <p class="asset-usage">{{ usage.count }} 张 · {{ formatBytes(usage.bytes) }}<span v-if="usage.quota"> · 浏览器总用量 {{ formatBytes(usage.usage || 0) }}</span></p>
    <div v-if="filtered.length" class="asset-grid">
      <article v-for="asset in filtered" :key="asset.id" class="asset-card">
        <button class="asset-image" type="button" :aria-label="`预览${asset.name}`" @click="preview = asset"><img :src="asset.src" :alt="asset.name" loading="lazy" /><span>{{ asset.source === 'ai' ? 'AI' : asset.source === 'import' ? '导入' : '本地' }}</span></button>
        <button class="asset-name" type="button" :title="`插入${asset.name}`" @click="select(asset)"><strong>{{ asset.name }}</strong><small>{{ asset.width && asset.height ? `${asset.width}×${asset.height} · ` : '' }}{{ formatBytes(asset.size) }}</small></button>
        <div class="asset-card-actions"><button type="button" :aria-label="`插入${asset.name}`" @click="select(asset)"><Upload class="icon" />插入</button><button type="button" :aria-label="`重命名${asset.name}`" @click="rename(asset)"><Pencil class="icon" /></button><button type="button" :aria-label="`替换${asset.name}`" @click="chooseReplacement(asset)"><RefreshCw class="icon" /></button><button type="button" :aria-label="`删除${asset.name}`" @click="remove(asset)"><Trash2 class="icon" /></button></div>
      </article>
    </div>
    <div v-else class="asset-empty"><ImagePlus class="empty-icon" /><strong>{{ query ? '没有匹配的图片' : '建立你的图片素材库' }}</strong><p>{{ query ? '换个关键词试试。' : '上传或 AI 生成的图片会保存在本机，可跨文章复用。' }}</p></div>

    <dialog v-if="preview" open class="asset-preview" @click="$event.target === $event.currentTarget && (preview = undefined)"><div class="preview-heading"><div><strong>{{ preview.name }}</strong><small>{{ preview.width }}×{{ preview.height }} · {{ formatBytes(preview.size) }}</small></div><button class="icon-button" type="button" aria-label="关闭预览" @click="preview = undefined"><X class="icon" /></button></div><img :src="preview.src" :alt="preview.name" /><button class="button button-primary" type="button" @click="select(preview); preview = undefined">插入当前文章</button></dialog>
    <ComponentNameDialog ref="nameDialog" />
    <input ref="uploadInput" class="sr-only" type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="上传图片素材" @change="upload(($event.target as HTMLInputElement).files?.[0])" />
    <input ref="replaceInput" class="sr-only" type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label="替换图片素材" @change="replace" />
  </section>
</template>

<style scoped>
.asset-library { display: grid; gap: 12px; }
.asset-actions { display: flex; gap: 7px; padding-inline: 4px; }
.asset-actions .button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.asset-actions .icon, .asset-search .icon { inline-size: 14px; }
.asset-search { display: flex; align-items: center; gap: 7px; margin-inline: 4px; padding: 0 9px; border: 1px solid var(--border); border-radius: 8px; color: var(--text-faint); }
.asset-search input { min-inline-size: 0; inline-size: 100%; min-block-size: 34px; border: 0; outline: 0; background: transparent; font-size: 12px; }
.asset-usage { margin: -3px 5px 0; color: var(--text-faint); font-size: 10px; }
.asset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.asset-card { min-inline-size: 0; overflow: hidden; border: 1px solid var(--border); border-radius: 9px; background: white; }
.asset-image { position: relative; display: block; inline-size: 100%; block-size: 90px; padding: 0; overflow: hidden; border: 0; background: var(--surface-soft); }
.asset-image img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.asset-image span { position: absolute; inset-block-start: 5px; inset-inline-start: 5px; padding: 2px 5px; border-radius: 4px; background: rgb(27 24 38 / 65%); color: white; font-size: 8px; }
.asset-name { display: grid; gap: 3px; inline-size: 100%; padding: 8px 8px 5px; border: 0; background: transparent; text-align: start; }
.asset-name strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.asset-name small { color: var(--text-faint); font-size: 9px; }
.asset-card-actions { display: flex; align-items: center; gap: 2px; padding: 3px 5px 6px; }
.asset-card-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 3px; min-block-size: 25px; padding: 3px 5px; border: 0; border-radius: 4px; background: transparent; color: var(--text-soft); font-size: 9px; }
.asset-card-actions button:first-child { margin-inline-end: auto; color: var(--primary); }
.asset-card-actions .icon { inline-size: 11px; }
.asset-empty { display: grid; place-items: center; padding: 40px 20px; border: 1px dashed var(--border); border-radius: 10px; color: var(--text-soft); text-align: center; }
.asset-empty .empty-icon { inline-size: 28px; margin-block-end: 10px; color: var(--primary); }
.asset-empty strong { font-size: 12px; }
.asset-empty p { margin: 7px 0 0; font-size: 10px; line-height: 1.7; }
.asset-preview { inline-size: min(680px, calc(100% - 28px)); max-block-size: 90dvh; padding: 18px; border: 0; border-radius: 14px; box-shadow: var(--shadow-lg); }
.asset-preview::backdrop { background: rgb(25 22 34 / 45%); }
.preview-heading { display: flex; align-items: center; justify-content: space-between; margin-block-end: 12px; }
.preview-heading > div { display: grid; gap: 4px; }
.preview-heading small { color: var(--text-soft); }
.asset-preview > img { max-inline-size: 100%; max-block-size: 60dvh; margin: 0 auto 14px; object-fit: contain; }
.asset-preview > .button { inline-size: 100%; }
@media (max-width: 520px) { .asset-grid { grid-template-columns: 1fr 1fr; } }
</style>
