<script setup lang="ts">
import { ref } from 'vue'
import { ImageIcon, X } from '@lucide/vue'
import type { ImageAsset } from '../../types/creative'
import { listImageAssets } from '../../services/assetStorage'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'

const emit = defineEmits<{ select: [asset: ImageAsset]; error: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const assets = ref<ImageAsset[]>([])
async function open() {
  try { assets.value = await listImageAssets() } catch (error) { emit('error', error instanceof Error ? error.message : '素材读取失败'); return }
  openModal(dialog.value)
}
function select(asset: ImageAsset) { emit('select', asset); dialog.value?.close() }
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="asset-picker" aria-labelledby="asset-picker-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="picker-heading"><div><h2 id="asset-picker-title">选择图片素材</h2><p>从本机素材中心插入，不重复上传</p></div><button class="icon-button" type="button" aria-label="关闭素材选择" @click="dialog?.close()"><X class="icon" /></button></div>
    <div v-if="assets.length" class="picker-grid"><button v-for="asset in assets" :key="asset.id" type="button" @click="select(asset)"><img :src="asset.src" :alt="asset.name" /><span>{{ asset.name }}</span></button></div>
    <div v-else class="picker-empty"><ImageIcon /><p>还没有图片素材。请先在左侧“图片素材”中上传，或使用 AI 封面创作。</p></div>
  </dialog>
</template>

<style scoped>
.asset-picker { inline-size: min(620px, calc(100% - 28px)); padding: 20px; border: 0; border-radius: 14px; }
.asset-picker::backdrop { background: rgb(25 22 34 / 45%); }
.picker-heading { display: flex; align-items: flex-start; justify-content: space-between; margin-block-end: 16px; }
.picker-heading h2 { margin: 0; font-size: 17px; }
.picker-heading p { margin: 5px 0 0; color: var(--text-soft); font-size: 11px; }
.picker-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; max-block-size: 60dvh; overflow-y: auto; }
.picker-grid button { min-inline-size: 0; padding: 6px; overflow: hidden; border: 1px solid var(--border); border-radius: 9px; background: white; }
.picker-grid button:hover { border-color: var(--primary); }
.picker-grid img { inline-size: 100%; block-size: 110px; border-radius: 6px; object-fit: cover; }
.picker-grid span { display: block; padding: 7px 3px 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
.picker-empty { display: grid; place-items: center; padding: 40px 20px; color: var(--text-soft); text-align: center; }
.picker-empty p { max-inline-size: 320px; font-size: 12px; line-height: 1.7; }
@media (max-width: 520px) { .picker-grid { grid-template-columns: 1fr 1fr; } .picker-grid img { block-size: 90px; } }
</style>
