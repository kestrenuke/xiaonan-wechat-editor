<script setup lang="ts">
import { computed } from 'vue'
import { Eye, EyeOff, Layers3, Lock, LockOpen, Timer, Workflow } from '@lucide/vue'
import type { SvgSceneConfig, SvgSceneLayer, SvgSceneStep } from '../../types/article'

const props = defineProps<{ config: SvgSceneConfig }>()
const emit = defineEmits<{ update: [config: SvgSceneConfig] }>()
const clone = () => JSON.parse(JSON.stringify(props.config)) as SvgSceneConfig
const overlaps = computed(() => props.config.items.some((item, index) => props.config.items.slice(index + 1).some(other => Math.abs(item.hotspot.x - other.hotspot.x) < 12 && Math.abs(item.hotspot.y - other.hotspot.y) < 16)))
function updateLayer(index: number, patch: Partial<SvgSceneLayer>) { const config = clone(); config.layers[index] = { ...config.layers[index], ...patch }; emit('update', config) }
function updateStep(index: number, patch: Partial<SvgSceneStep>) { const config = clone(); config.steps[index] = { ...config.steps[index], ...patch }; emit('update', config) }
function updateState(index: number, name: string) { const config = clone(); config.states[index].name = name; emit('update', config) }
function numeric(event: Event) { return Number((event.target as HTMLInputElement | HTMLSelectElement).value) }
function text(event: Event) { return (event.target as HTMLInputElement | HTMLSelectElement).value }
function setInitialState(event: Event) { const config = clone(); config.initialState = text(event); emit('update', config) }
</script>

<template>
  <details class="scene-composer composer-section">
    <summary><Workflow />场景编排<span>{{ config.steps.length }} 步</span></summary>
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
        <h3><Timer />触发与时间线</h3>
        <p class="composer-tip">按顺序设置每一步。轨迹类场景会立即使用这里的延迟和时长。</p>
        <div v-for="(step, index) in config.steps" :key="step.id" class="step-card">
          <div class="step-title"><b>{{ index + 1 }}</b><span>{{ config.items[index]?.title }}</span></div>
          <div class="step-grid">
            <label>触发<select :value="step.trigger" @change="updateStep(index, { trigger: text($event) as SvgSceneStep['trigger'] })"><option value="click">点击</option><option value="swipe">滑动</option><option value="auto">自动</option><option value="complete">上一步完成</option></select></label>
            <label>动作<select :value="step.action" @change="updateStep(index, { action: text($event) as SvgSceneStep['action'] })"><option value="show">显示内容</option><option value="switch">切换状态</option><option value="expand">展开</option><option value="popup">弹窗</option><option value="sequence">播放轨迹</option><option value="result">显示结果</option></select></label>
            <label>延迟 ms<input type="number" min="0" max="10000" step="100" :aria-label="`步骤${index + 1}延迟`" :value="step.delay" @input="updateStep(index, { delay: numeric($event) })" /></label>
            <label>时长 ms<input type="number" min="200" max="5000" step="100" :aria-label="`步骤${index + 1}时长`" :value="step.duration" @input="updateStep(index, { duration: numeric($event) })" /></label>
          </div>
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
.composer-block h3 { display: flex; align-items: center; gap: 5px; margin: 0; font-size: 11px; }
.composer-block h3 svg { inline-size: 13px; color: var(--primary); }
.state-row, .layer-row { display: flex; align-items: center; gap: 4px; }
.state-row input, .layer-row input, .composer-field select, .step-grid input, .step-grid select { min-inline-size: 0; inline-size: 100%; block-size: 30px; padding: 5px 7px; border: 1px solid var(--border); border-radius: 5px; background: white; color: var(--text); font-size: 10px; }
.state-row span { flex: 0 0 55px; color: var(--text-faint); font-size: 9px; }
.layer-row input { flex: 1; }
.layer-row button { display: grid; place-items: center; flex: 0 0 28px; block-size: 28px; padding: 0; border: 0; border-radius: 5px; background: white; color: var(--text-soft); }
.layer-row button svg { inline-size: 13px; }
.layer-row.muted input { opacity: .5; }
.composer-field { display: grid; gap: 5px; color: var(--text-soft); font-size: 10px; }
.composer-tip { margin: 0; color: var(--text-faint); font-size: 10px; line-height: 1.6; }
.step-card { padding: 8px; border: 1px solid var(--border); border-radius: 7px; background: white; }
.step-title { display: flex; align-items: center; gap: 6px; margin-block-end: 7px; font-size: 10px; }
.step-title b { display: grid; place-items: center; inline-size: 18px; block-size: 18px; border-radius: 50%; background: var(--primary-soft); color: var(--primary); }
.step-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.step-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
.step-grid label { display: grid; gap: 4px; color: var(--text-faint); font-size: 9px; }
.composer-warning { margin: 0; padding: 8px; border-radius: 6px; background: #fff3e8; color: #a05d24; font-size: 10px; line-height: 1.6; }
</style>
