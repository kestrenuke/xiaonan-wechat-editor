<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ArrowDown, ArrowUp, Eye, EyeOff, Layers3, Lock, LockOpen, Play, Square, Timer, Workflow } from '@lucide/vue'
import type { SvgSceneConfig, SvgSceneLayer, SvgSceneStep } from '../../types/article'

const props = defineProps<{ config: SvgSceneConfig }>()
const emit = defineEmits<{ update: [config: SvgSceneConfig] }>()
const selectedStep = ref(0)
const previewing = ref(false)
let previewTimer: number | undefined
const clone = () => JSON.parse(JSON.stringify(props.config)) as SvgSceneConfig
const overlaps = computed(() => props.config.items.some((item, index) => props.config.items.slice(index + 1).some(other => Math.abs(item.hotspot.x - other.hotspot.x) < 12 && Math.abs(item.hotspot.y - other.hotspot.y) < 16)))
const totalDuration = computed(() => Math.max(1, ...props.config.steps.map(step => step.delay + step.duration)))
const timelineConflict = computed(() => props.config.steps.some((step, index) => index > 0 && step.trigger === 'complete' && step.delay < props.config.steps[index - 1].delay + props.config.steps[index - 1].duration))
const currentState = computed(() => props.config.states[Math.min(selectedStep.value, props.config.states.length - 1)]?.name || '初始状态')
function updateLayer(index: number, patch: Partial<SvgSceneLayer>) { const config = clone(); config.layers[index] = { ...config.layers[index], ...patch }; emit('update', config) }
function updateStep(index: number, patch: Partial<SvgSceneStep>) { const config = clone(); config.steps[index] = { ...config.steps[index], ...patch }; emit('update', config) }
function updateState(index: number, name: string) { const config = clone(); config.states[index].name = name; emit('update', config) }
function numeric(event: Event) { return Number((event.target as HTMLInputElement | HTMLSelectElement).value) }
function text(event: Event) { return (event.target as HTMLInputElement | HTMLSelectElement).value }
function setInitialState(event: Event) { const config = clone(); config.initialState = text(event); emit('update', config) }
function trackStyle(step: SvgSceneStep) { return { '--step-offset': `${step.delay / totalDuration.value * 100}%`, '--step-width': `${Math.max(5, step.duration / totalDuration.value * 100)}%` } }
function moveStep(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.config.steps.length) return
  const config = clone()
  ;[config.steps[index], config.steps[target]] = [config.steps[target], config.steps[index]]
  ;[config.items[index], config.items[target]] = [config.items[target], config.items[index]]
  selectedStep.value = target
  emit('update', config)
}
function stopPreview() { previewing.value = false; if (previewTimer) window.clearInterval(previewTimer); previewTimer = undefined }
function playPreview() {
  stopPreview()
  selectedStep.value = 0
  previewing.value = true
  previewTimer = window.setInterval(() => {
    if (selectedStep.value >= props.config.steps.length - 1) { stopPreview(); return }
    selectedStep.value += 1
  }, 650)
}
onBeforeUnmount(stopPreview)
</script>

<template>
  <details class="scene-composer composer-section">
    <summary><Workflow />场景编排<span>{{ config.steps.length }} 步 · {{ (totalDuration / 1000).toFixed(1) }}s</span></summary>
    <div class="composer-body">
      <div class="composer-block">
        <h3>状态与初始画面</h3>
        <div v-for="(state, index) in config.states" :key="state.id" class="state-row"><input aria-label="状态名称" :value="state.name" maxlength="20" @input="updateState(index, text($event))" /><span>{{ state.id }}</span></div>
        <label class="composer-field">初始状态<select :value="config.initialState" @change="setInitialState"><option v-for="state in config.states" :key="state.id" :value="state.id">{{ state.name }}</option></select></label>
      </div>
      <div class="composer-block">
        <h3><Layers3 />图层管理</h3>
        <div v-for="(layer, index) in config.layers" :key="layer.id" class="layer-row" :class="{ muted: !layer.visible }">
          <input aria-label="图层名称" :value="layer.name" :disabled="layer.locked" maxlength="20" @input="updateLayer(index, { name: text($event) })" />
          <button type="button" :aria-label="`${layer.visible ? '隐藏' : '显示'}${layer.name}`" :disabled="layer.locked" @click="updateLayer(index, { visible: !layer.visible })"><Eye v-if="layer.visible" /><EyeOff v-else /></button>
          <button type="button" :aria-label="`${layer.locked ? '解锁' : '锁定'}${layer.name}`" @click="updateLayer(index, { locked: !layer.locked })"><Lock v-if="layer.locked" /><LockOpen v-else /></button>
        </div>
      </div>
      <div class="composer-block">
        <div class="timeline-heading"><h3><Timer />可视化时间线</h3><button type="button" @click="previewing ? stopPreview() : playPreview()"><Square v-if="previewing" /><Play v-else />{{ previewing ? '停止' : '播放预览' }}</button></div>
        <p class="composer-tip">点击轨道选中步骤；可调整顺序、延迟和时长。预览用于检查编排状态，不替代微信真机。</p>
        <div class="visual-timeline" aria-label="场景步骤时间线">
          <button v-for="(step, index) in config.steps" :key="step.id" type="button" class="timeline-track" :class="{ active: selectedStep === index }" :style="trackStyle(step)" :aria-label="`步骤${index + 1}，${config.items[index]?.title}，延迟${step.delay}毫秒，时长${step.duration}毫秒`" @click="selectedStep = index"><span>{{ index + 1 }}</span><small>{{ step.duration }}ms</small></button>
        </div>
        <div class="timeline-scale"><span>0s</span><span>{{ (totalDuration / 1000).toFixed(1) }}s</span></div>
        <p class="preview-state" aria-live="polite"><span :class="{ live: previewing }"></span>{{ previewing ? '正在预览' : '当前选中' }}：{{ currentState }} · {{ config.items[selectedStep]?.title || '无步骤' }}</p>
        <p v-if="timelineConflict" class="composer-warning">有“上一步完成”步骤在前一步结束前开始，请检查延迟，避免动作重叠。</p>
        <div v-for="(step, index) in config.steps" :key="step.id" class="step-card" :class="{ active: selectedStep === index }" @click="selectedStep = index">
          <div class="step-title"><b>{{ index + 1 }}</b><span>{{ config.items[index]?.title }}</span><div class="step-order"><button type="button" :disabled="index === 0" :aria-label="`上移步骤${index + 1}`" @click.stop="moveStep(index, -1)"><ArrowUp /></button><button type="button" :disabled="index === config.steps.length - 1" :aria-label="`下移步骤${index + 1}`" @click.stop="moveStep(index, 1)"><ArrowDown /></button></div></div>
          <div class="step-grid">
            <label>触发<select :value="step.trigger" @change="updateStep(index, { trigger: text($event) as SvgSceneStep['trigger'] })"><option value="click">点击</option><option value="swipe">滑动</option><option value="auto">自动</option><option value="complete">上一步完成</option></select></label>
            <label>动作<select :value="step.action" @change="updateStep(index, { action: text($event) as SvgSceneStep['action'] })"><option value="show">显示内容</option><option value="switch">切换状态</option><option value="expand">展开</option><option value="popup">弹窗</option><option value="sequence">播放轨迹</option><option value="result">显示结果</option></select></label>
            <label>延迟 ms<input type="number" min="0" max="10000" step="100" :aria-label="`步骤${index + 1}延迟`" :value="step.delay" @input="updateStep(index, { delay: numeric($event) })" /></label>
            <label>时长 ms<input type="number" min="200" max="5000" step="100" :aria-label="`步骤${index + 1}时长`" :value="step.duration" @input="updateStep(index, { duration: numeric($event) })" /></label>
          </div>
          <label class="duration-range">时间位置<input type="range" min="0" max="10000" step="100" :value="step.delay" :aria-label="`步骤${index + 1}时间位置滑块`" @input="updateStep(index, { delay: numeric($event) })" /></label>
        </div>
      </div>
      <p v-if="overlaps" class="composer-warning">部分热区距离过近，建议拉开位置，避免手机端误触。</p>
    </div>
  </details>
</template>

<style scoped>
.composer-section { border: 1px solid var(--border); border-radius: 9px; background: var(--surface-soft); }
.composer-section > summary { display: flex; align-items: center; gap: 6px; padding: 10px; color: var(--text); font-size: 12px; font-weight: 650; cursor: pointer; }
.composer-section > summary svg { inline-size: 14px; color: var(--primary); }
.composer-section > summary span { margin-inline-start: auto; color: var(--text-faint); font-size: 10px; font-weight: 400; }
.composer-body { display: grid; gap: 12px; padding: 0 9px 10px; }
.composer-block { display: grid; gap: 7px; padding-block-start: 10px; border-block-start: 1px solid var(--border); }
.composer-block h3 { display: flex; align-items: center; gap: 5px; font-size: 11px; }
.composer-block h3 svg { inline-size: 13px; }
.state-row, .layer-row { display: flex; align-items: center; gap: 4px; }
.state-row input, .layer-row input, .composer-field select, .step-grid input, .step-grid select { min-inline-size: 0; inline-size: 100%; block-size: 30px; padding: 5px 7px; border: 1px solid var(--border); border-radius: 5px; background: white; color: var(--text); font-size: 10px; }
.state-row span { flex: 0 0 55px; color: var(--text-faint); font-size: 9px; }
.layer-row input { flex: 1; }
.layer-row button { display: grid; place-items: center; flex: 0 0 28px; block-size: 28px; padding: 0; border: 0; border-radius: 5px; background: white; color: var(--text-soft); }
.layer-row button svg { inline-size: 13px; }
.layer-row.muted input { opacity: .5; }
.composer-field { display: grid; gap: 5px; color: var(--text-soft); font-size: 10px; }
.composer-tip { margin: 0; color: var(--text-faint); font-size: 10px; line-height: 1.6; }
.timeline-heading { display: flex; align-items: center; justify-content: space-between; }
.timeline-heading h3 { margin: 0; }
.timeline-heading button { display: inline-flex; align-items: center; gap: 4px; padding: 4px 7px; border: 0; border-radius: 5px; background: var(--primary-soft); color: var(--primary); font-size: 9px; }
.timeline-heading button svg { inline-size: 10px; }
.visual-timeline { position: relative; block-size: 58px; margin: 7px 2px 0; border-radius: 6px; background: repeating-linear-gradient(90deg, #e7e2ed 0 1px, transparent 1px 10%); }
.timeline-track { position: absolute; inset-block-start: 13px; inset-inline-start: var(--step-offset); display: flex; align-items: center; justify-content: space-between; gap: 3px; inline-size: var(--step-width); min-inline-size: 28px; block-size: 29px; padding: 3px 5px; overflow: hidden; border: 1px solid #cfc3ee; border-radius: 5px; background: #e9e1fa; color: #6043b4; font-size: 8px; }
.timeline-track.active { border-color: var(--primary); background: var(--primary); color: white; box-shadow: 0 0 0 2px rgb(114 87 232 / 15%); }
.timeline-track small { font-size: 7px; white-space: nowrap; }
.timeline-scale { display: flex; justify-content: space-between; color: var(--text-faint); font-size: 8px; }
.preview-state { display: flex; align-items: center; gap: 5px; margin: 0; color: var(--text-soft); font-size: 9px; }
.preview-state > span { inline-size: 6px; block-size: 6px; border-radius: 50%; background: var(--text-faint); }
.preview-state > span.live { background: var(--success); }
.step-card { padding: 8px; border: 1px solid var(--border); border-radius: 7px; background: white; }
.step-card.active { border-color: var(--primary); }
.step-title { display: flex; align-items: center; gap: 6px; margin-block-end: 7px; font-size: 10px; }
.step-title b { display: grid; place-items: center; inline-size: 18px; block-size: 18px; border-radius: 50%; background: var(--primary-soft); color: var(--primary); }
.step-title > span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.step-order { display: flex; }
.step-order button { display: grid; place-items: center; inline-size: 23px; block-size: 23px; padding: 0; border: 0; background: transparent; color: var(--text-soft); }
.step-order svg { inline-size: 12px; }
.step-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.step-grid label, .duration-range { display: grid; gap: 4px; color: var(--text-faint); font-size: 9px; }
.duration-range { margin-block-start: 8px; }
.duration-range input { inline-size: 100%; accent-color: var(--primary); }
.composer-warning { margin: 0; padding: 8px; border-radius: 6px; background: #fff3e8; color: #a05d24; font-size: 10px; line-height: 1.6; }
</style>
