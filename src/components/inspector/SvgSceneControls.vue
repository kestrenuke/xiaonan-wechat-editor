<script setup lang="ts">
import { ref } from 'vue'
import type { SvgSceneConfig, SvgSceneItem } from '../../types/article'
import { ImageIcon, Plus, Trash2 } from '@lucide/vue'
import AssetPickerDialog from '../library/AssetPickerDialog.vue'
import type { ImageAsset } from '../../types/creative'
import SceneComposer from './SceneComposer.vue'
import AudioControls from './AudioControls.vue'
import { isAudioSceneKind } from '../../editor/svgScene'
import type { AudioConfig } from '../../types/article'

const props = defineProps<{ config: SvgSceneConfig }>()
const emit = defineEmits<{ update: [config: SvgSceneConfig]; save: [] }>()
const assetPicker = ref<InstanceType<typeof AssetPickerDialog>>()
const assetItemIndex = ref(0)
const kindNames = { expand: '点击收展', switch: '点击切换', selector: '无限选择器', swiper: '左右滑动', popup: '多热区弹窗', parallax: '视差场景', sequence: '轨迹接伸长', quiz: '答题结果', 'selector-expand': '选择器＋往返伸缩', 'switch-expand': '点击切换＋伸长', 'parallax-popup': '视差＋热区弹窗', 'sequence-expand': '轨迹＋多段伸长', 'quiz-poster': '答题＋结果海报', 'unlock-media': '密码解锁＋媒体', countdown: '翻牌倒计时', fireworks: '火箭烟花绽放', 'draw-line': '光轨描边叙事', 'audio-player': '音频播放器', 'audio-cover': '点击封面＋播放', 'audio-switch': '点击换图＋播放', 'audio-expand': '点击展开＋播放' }
const clone = () => JSON.parse(JSON.stringify(props.config)) as SvgSceneConfig
const isQuiz = () => ['quiz', 'quiz-poster', 'unlock-media'].includes(props.config.kind)
const minimumItems = () => isQuiz() || ['selector', 'selector-expand', 'swiper'].includes(props.config.kind) ? 2 : 1
const value = (event: Event) => (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value
const numeric = (event: Event) => Number(value(event))
function update(patch: Partial<SvgSceneConfig>) { emit('update', { ...clone(), ...patch }) }
function updateAudio(audio: AudioConfig) { emit('update', { ...clone(), audio, accent: audio.themeColor }) }
function updateItem(index: number, patch: Partial<SvgSceneItem>) {
  const config = clone()
  config.items[index] = { ...config.items[index], ...patch }
  emit('update', config)
}
function addItem() {
  if (props.config.items.length >= 6) return
  const config = clone()
  const index = config.items.length
  config.items.push({ id: `item-${Date.now().toString(36)}`, label: `选项 ${index + 1}`, title: `互动内容 ${index + 1}`, text: '补充这一层的详细内容。', image: '', hotspot: { x: 20 + index * 12, y: index % 2 ? 62 : 35 }, correct: false })
  emit('update', config)
}
function removeItem(index: number) {
  const minimum = minimumItems()
  if (props.config.items.length <= minimum) return
  const config = clone()
  config.items.splice(index, 1)
  if (config.kind === 'quiz' && !config.items.some(item => item.correct)) config.items[0].correct = true
  emit('update', config)
}
function setCorrect(index: number) {
  const config = clone()
  config.items.forEach((item, itemIndex) => { item.correct = itemIndex === index })
  emit('update', config)
}
function chooseAsset(index: number) { assetItemIndex.value = index; assetPicker.value?.open() }
function setAsset(asset: ImageAsset) { updateItem(assetItemIndex.value, { image: asset.src }) }
</script>

<template>
  <section class="scene-controls">
    <div class="scene-heading"><span>SVG 互动场景</span><strong>{{ kindNames[config.kind] }}</strong></div>
    <p class="scene-note">互动预览用于搭建效果，公众号发布前仍需真机验收。</p>
    <label class="field">场景标题<input :value="config.title" maxlength="80" @input="update({ title: value($event) })" /></label>
    <label class="field">副标题<textarea :value="config.subtitle" maxlength="160" rows="2" @input="update({ subtitle: value($event) })"></textarea></label>
    <label class="field">触发提示<input :value="config.triggerLabel" maxlength="20" @input="update({ triggerLabel: value($event) })" /></label>
    <div class="field-row">
      <label class="field">强调色<input type="color" :value="config.accent" @input="update({ accent: value($event) })" /></label>
      <label class="field">动效时长<select :value="config.duration" @change="update({ duration: numeric($event) })"><option :value="300">轻快 · 0.3s</option><option :value="600">标准 · 0.6s</option><option :value="900">舒缓 · 0.9s</option><option :value="1200">叙事 · 1.2s</option></select></label>
    </div>
    <label v-if="config.kind === 'parallax'" class="field">视差方向<select :value="config.direction" @change="update({ direction: value($event) as SvgSceneConfig['direction'] })"><option value="vertical">纵向视差</option><option value="horizontal">横向视差</option></select></label>
    <label v-if="config.kind === 'expand'" class="check-field"><input type="checkbox" :checked="config.collapsible" @change="update({ collapsible: ($event.target as HTMLInputElement).checked })" />允许展开后再次收起</label>
    <label class="field">交互意图<textarea :value="config.intent" maxlength="120" rows="2" @input="update({ intent: value($event) })"></textarea></label>
    <AudioControls v-if="isAudioSceneKind(config.kind)" :config="config.audio" @update="updateAudio" />
    <label v-if="config.kind === 'unlock-media'" class="field">解锁媒体地址<input :value="config.mediaUrl" type="url" placeholder="https://example.com/media.mp4" @input="update({ mediaUrl: value($event) })" /></label>
    <SceneComposer :config="config" @update="emit('update', $event)" />

    <div class="items-heading"><h3>场景内容 · {{ config.items.length }}/6</h3><button type="button" :disabled="config.items.length >= 6" @click="addItem"><Plus />添加</button></div>
    <details v-for="(item, index) in config.items" :key="item.id" class="scene-item" :open="index === 0">
      <summary><span>{{ item.label }} · {{ item.title }}</span><button type="button" aria-label="删除场景内容" :disabled="config.items.length <= minimumItems()" @click.prevent="removeItem(index)"><Trash2 /></button></summary>
      <div class="item-fields">
        <label class="field">短标签<input :value="item.label" maxlength="24" @input="updateItem(index, { label: value($event) })" /></label>
        <label class="field">标题<input :value="item.title" maxlength="80" @input="updateItem(index, { title: value($event) })" /></label>
        <label class="field">正文 / 解析<textarea :value="item.text" maxlength="500" rows="3" @input="updateItem(index, { text: value($event) })"></textarea></label>
        <label class="field">HTTPS 图片（可选）<input :value="item.image" type="url" placeholder="https://example.com/image.jpg" @input="updateItem(index, { image: value($event) })" /></label>
        <button class="button asset-select" type="button" @click="chooseAsset(index)"><ImageIcon class="icon" />从素材中心选择</button>
        <template v-if="config.kind === 'popup'">
          <div class="field-row"><label class="field">热区 X<input type="range" min="5" max="95" :value="item.hotspot.x" @input="updateItem(index, { hotspot: { ...item.hotspot, x: numeric($event) } })" /></label><label class="field">热区 Y<input type="range" min="8" max="92" :value="item.hotspot.y" @input="updateItem(index, { hotspot: { ...item.hotspot, y: numeric($event) } })" /></label></div>
        </template>
        <label v-if="isQuiz()" class="check-field"><input type="radio" name="correct-scene-answer" :checked="item.correct" @change="setCorrect(index)" />设为正确答案</label>
      </div>
    </details>
    <button class="button save-component" type="button" @click="emit('save')">存为我的组件</button>
    <AssetPickerDialog ref="assetPicker" @select="setAsset" />
  </section>
</template>

<style scoped>
.scene-controls { display: grid; gap: 13px; }
.scene-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.scene-heading span { color: var(--primary); font-size: 11px; }
.scene-heading strong { font-size: 13px; }
.scene-note { margin: 0; padding: 9px 10px; border-radius: 7px; background: #fff7e8; color: #8b671f; font-size: 10px; line-height: 1.6; }
.field { display: grid; gap: 6px; min-inline-size: 0; color: var(--text-soft); font-size: 11px; }
.field input:not([type="color"], [type="range"]), .field textarea, .field select { box-sizing: border-box; inline-size: 100%; min-block-size: 34px; padding: 7px 9px; border: 1px solid var(--border); border-radius: 7px; outline: none; background: white; color: var(--text); font: inherit; resize: vertical; }
.field input:focus, .field textarea:focus, .field select:focus { border-color: var(--primary); }
.field input[type="color"] { inline-size: 100%; block-size: 34px; padding: 2px; border: 1px solid var(--border); border-radius: 7px; background: white; }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.check-field { display: flex; align-items: center; gap: 7px; color: var(--text-soft); font-size: 11px; }
.items-heading { display: flex; align-items: center; justify-content: space-between; margin-block-start: 4px; }
.items-heading h3 { margin: 0; font-size: 12px; }
.items-heading button { display: inline-flex; align-items: center; gap: 3px; padding: 5px 8px; border: 0; border-radius: 6px; background: var(--primary-soft); color: var(--primary); font-size: 10px; }
.items-heading svg { inline-size: 12px; }
.scene-item { border: 1px solid var(--border); border-radius: 8px; background: white; }
.scene-item summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px; color: var(--text); font-size: 11px; cursor: pointer; }
.scene-item summary span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.scene-item summary button { display: grid; place-items: center; flex: 0 0 25px; block-size: 25px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--danger); }
.scene-item summary svg { inline-size: 13px; }
.item-fields { display: grid; gap: 11px; padding: 0 10px 11px; }
.save-component { color: var(--primary); }
.asset-select { display: inline-flex; align-items: center; justify-content: center; gap: 5px; color: var(--primary); }
.asset-select .icon { inline-size: 13px; }
</style>
