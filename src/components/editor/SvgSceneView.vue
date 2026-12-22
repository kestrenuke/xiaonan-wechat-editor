<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NodeViewWrapper, nodeViewProps } from '@tiptap/vue-3'
import { ChevronLeft, ChevronRight, MousePointer2, Play, RotateCcw, X } from '@lucide/vue'
import type { SvgSceneConfig } from '../../types/article'
import { isAudioSceneKind, normalizeSvgScene, sceneBaseKind } from '../../editor/svgScene'
import { renderInteractiveSvgScene } from '../../services/svgSceneRenderer'
import AudioPlayer from './AudioPlayer.vue'
import { useArticleStore } from '../../composables/useArticleStore'

const props = defineProps(nodeViewProps)
const config = computed<SvgSceneConfig>(() => normalizeSvgScene(props.node.attrs.config))
const baseKind = computed(() => sceneBaseKind(config.value.kind))
const expanded = ref(false)
const activeIndex = ref(0)
const popupIndex = ref<number | null>(null)
const quizIndex = ref<number | null>(null)
const playKey = ref(0)
const playing = ref(false)
const scrollProgress = ref(0)
const pointerStart = ref<number | null>(null)
const hotspotDrag = ref<{ index: number; x: number; y: number; left: number; top: number; width: number; height: number; currentX: number; currentY: number; alignX: boolean; alignY: boolean } | null>(null)
const { preserveHistory } = useArticleStore()
const audioPlayer = ref<InstanceType<typeof AudioPlayer>>()
const audioActivated = ref(false)
const isAudioKind = computed(() => isAudioSceneKind(config.value.kind))
const sceneStyle = computed(() => ({ '--scene-accent': config.value.accent, '--scene-duration': `${config.value.duration}ms` }))
const activeItem = computed(() => config.value.items[activeIndex.value] ?? config.value.items[0])
const popupItem = computed(() => popupIndex.value === null ? null : config.value.items[popupIndex.value])
const quizItem = computed(() => quizIndex.value === null ? null : config.value.items[quizIndex.value])
const kindName = computed(() => ({ expand: '收展场景', switch: '切换场景', selector: '选择器场景', swiper: '滑动场景', popup: '热区弹窗', parallax: '视差场景', sequence: '轨迹场景', quiz: '答题场景', 'selector-expand': '选择器＋伸缩', 'switch-expand': '切换＋伸长', 'parallax-popup': '视差＋弹窗', 'sequence-expand': '轨迹＋多段伸长', 'quiz-poster': '答题＋结果海报', 'unlock-media': '密码＋媒体', countdown: '翻牌倒计时', fireworks: '火箭烟花', 'draw-line': '光轨描边', 'audio-player': '音频播放器', 'audio-cover': '封面＋音频', 'audio-switch': '换图＋音频', 'audio-expand': '展开＋音频' })[config.value.kind])
const nativeSvgPreview = computed(() => ['countdown', 'fireworks', 'draw-line'].includes(config.value.kind) ? renderInteractiveSvgScene(config.value) : '')

watch(config, reset, { immediate: true })
function reset() {
  audioPlayer.value?.pause()
  audioActivated.value = false
  expanded.value = config.value.initialState !== 'initial'
  activeIndex.value = 0
  popupIndex.value = null
  quizIndex.value = null
  playing.value = config.value.initialState === 'complete' && baseKind.value === 'sequence'
  scrollProgress.value = 0
}
function replay() {
  reset()
  playKey.value += 1
  if (baseKind.value === 'sequence') playing.value = true
}
function onAudioActivate() {
  if (config.value.kind === 'audio-cover') audioActivated.value = true
  if (config.value.kind === 'audio-switch') activeIndex.value = (activeIndex.value + 1) % config.value.items.length
  if (config.value.kind === 'audio-expand') {
    expanded.value = !expanded.value
    if (!expanded.value) { audioPlayer.value?.pause(); return }
  }
  void audioPlayer.value?.play()
}
function moveSlide(step: number) {
  const count = config.value.items.length
  activeIndex.value = (activeIndex.value + step + count) % count
}
function pointerDown(event: PointerEvent) { pointerStart.value = event.clientX }
function pointerUp(event: PointerEvent) {
  if (pointerStart.value === null) return
  const distance = event.clientX - pointerStart.value
  if (Math.abs(distance) > 32) moveSlide(distance < 0 ? 1 : -1)
  pointerStart.value = null
}
function layerVisible(id: string) { return config.value.layers.find(layer => layer.id === id)?.visible !== false }
function stepDelay(index: number) { return `${config.value.steps[index]?.delay ?? index * config.value.duration}ms` }
function stepDuration(index: number) { return `${config.value.steps[index]?.duration ?? config.value.duration}ms` }
function quizHeading(item: SvgSceneConfig['items'][number]) {
  if (!item.correct) return config.value.kind === 'unlock-media' ? '密码错误，请再试一次' : '再想想，这一题还有更好的答案'
  if (config.value.kind === 'unlock-media') return '密码正确，内容已解锁'
  if (config.value.kind === 'quiz-poster') return '结果海报已生成'
  return '回答正确'
}
function hotspotDown(event: PointerEvent, index: number) {
  const canvas = (event.currentTarget as HTMLElement).parentElement
  const rect = canvas?.getBoundingClientRect()
  if (!rect || config.value.layers.find(layer => layer.id === 'hotspots')?.locked) return
  const item = config.value.items[index]
  hotspotDrag.value = { index, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, width: rect.width, height: rect.height, currentX: item.hotspot.x, currentY: item.hotspot.y, alignX: false, alignY: false }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  event.preventDefault()
}
function alignedPosition(event: PointerEvent, drag: NonNullable<typeof hotspotDrag.value>) {
  let x = Math.min(95, Math.max(5, config.value.items[drag.index].hotspot.x + (event.clientX - drag.x) / drag.width * 100))
  let y = Math.min(92, Math.max(8, config.value.items[drag.index].hotspot.y + (event.clientY - drag.y) / drag.height * 100))
  const xCandidates = [50, ...config.value.items.filter((_, index) => index !== drag.index).map(item => item.hotspot.x)]
  const yCandidates = [50, ...config.value.items.filter((_, index) => index !== drag.index).map(item => item.hotspot.y)]
  const nearestX = xCandidates.reduce((best, value) => Math.abs(value - x) < Math.abs(best - x) ? value : best, x)
  const nearestY = yCandidates.reduce((best, value) => Math.abs(value - y) < Math.abs(best - y) ? value : best, y)
  const alignX = Math.abs(nearestX - x) <= 2
  const alignY = Math.abs(nearestY - y) <= 2
  if (alignX) x = nearestX
  if (alignY) y = nearestY
  return { x: Math.round(x), y: Math.round(y), alignX, alignY }
}
function hotspotMove(event: PointerEvent, index: number) {
  const drag = hotspotDrag.value
  if (!drag || drag.index !== index) return
  const next = alignedPosition(event, drag)
  drag.currentX = next.x
  drag.currentY = next.y
  drag.alignX = next.alignX
  drag.alignY = next.alignY
}
function hotspotUp(_event: PointerEvent, index: number) {
  const drag = hotspotDrag.value
  if (!drag || drag.index !== index) return
  const next = JSON.parse(JSON.stringify(config.value)) as SvgSceneConfig
  next.items[index].hotspot = { x: drag.currentX, y: drag.currentY }
  void preserveHistory('拖拽 SVG 热区前')
  props.updateAttributes({ config: next })
  hotspotDrag.value = null
}
function hotspotKey(event: KeyboardEvent, index: number) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) return
  event.preventDefault()
  const next = JSON.parse(JSON.stringify(config.value)) as SvgSceneConfig
  const step = event.shiftKey ? 5 : 1
  if (event.key === 'Home') next.items[index].hotspot = { x: 50, y: 50 }
  if (event.key === 'ArrowLeft') next.items[index].hotspot.x -= step
  if (event.key === 'ArrowRight') next.items[index].hotspot.x += step
  if (event.key === 'ArrowUp') next.items[index].hotspot.y -= step
  if (event.key === 'ArrowDown') next.items[index].hotspot.y += step
  next.items[index].hotspot.x = Math.min(95, Math.max(5, next.items[index].hotspot.x))
  next.items[index].hotspot.y = Math.min(92, Math.max(8, next.items[index].hotspot.y))
  void preserveHistory('键盘调整 SVG 热区前')
  props.updateAttributes({ config: next })
}
function hotspotStyle(item: SvgSceneConfig['items'][number], index: number) {
  const drag = hotspotDrag.value
  return { left: `${drag?.index === index ? drag.currentX : item.hotspot.x}%`, top: `${drag?.index === index ? drag.currentY : item.hotspot.y}%` }
}
function onScroll(event: Event) {
  const element = event.currentTarget as HTMLElement
  const max = config.value.direction === 'vertical' ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth
  const current = config.value.direction === 'vertical' ? element.scrollTop : element.scrollLeft
  scrollProgress.value = max > 0 ? current / max : 0
}
function backgroundStyle(item: SvgSceneConfig['items'][number]) {
  return item.image ? { backgroundImage: `url("${item.image}")` } : undefined
}
</script>

<template>
  <NodeViewWrapper as="section" class="svg-scene-node" :class="{ selected, 'hide-background': !layerVisible('background'), 'hide-content': !layerVisible('content'), 'hide-foreground': !layerVisible('foreground'), 'hide-hotspots': !layerVisible('hotspots'), 'hide-overlay': !layerVisible('overlay') }" :data-kind="config.kind" data-svg-scene :style="sceneStyle" contenteditable="false">
    <header class="scene-header">
      <span><MousePointer2 class="scene-icon" />{{ kindName }}</span>
      <button type="button" aria-label="重播互动场景" title="重播" @click.stop="replay"><RotateCcw class="scene-icon" /></button>
    </header>

    <div v-if="!nativeSvgPreview" class="scene-title"><strong>{{ config.title }}</strong><p v-if="config.subtitle">{{ config.subtitle }}</p></div>

    <div v-if="nativeSvgPreview" :key="playKey" class="native-svg-stage" v-html="nativeSvgPreview"></div>

    <div v-else-if="isAudioKind" class="scene-stage audio-scene-stage">
      <AudioPlayer ref="audioPlayer" :config="config.audio" :mode="config.kind === 'audio-player' ? 'toggle' : 'play'" :interaction="config.kind === 'audio-switch' ? 'next' : config.kind === 'audio-expand' ? 'expand' : 'reveal'" :active="config.kind === 'audio-expand' ? expanded : audioActivated" @activate="onAudioActivate" />
      <div v-if="config.kind === 'audio-cover'" v-show="audioActivated" class="audio-scene-content">
        <article class="scene-card"><small>{{ config.items[0].label }}</small><h3>{{ config.items[0].title }}</h3><p>{{ config.items[0].text }}</p></article>
      </div>
      <div v-else-if="config.kind === 'audio-switch'" :key="activeIndex" class="audio-scene-content">
        <article class="scene-card"><small>{{ activeItem.label }}</small><h3>{{ activeItem.title }}</h3><p>{{ activeItem.text }}</p></article>
      </div>
      <div v-else-if="config.kind === 'audio-expand'" v-show="expanded" class="audio-scene-content expand-content">
        <article v-for="item in config.items" :key="item.id" class="scene-card"><small>{{ item.label }}</small><h3>{{ item.title }}</h3><p>{{ item.text }}</p></article>
      </div>
      <p v-if="config.kind !== 'audio-player'" class="scene-guide">{{ config.triggerLabel }} · {{ config.audio.hint }}</p>
    </div>

    <div v-else-if="baseKind === 'expand'" class="scene-stage expand-stage">
      <button class="scene-trigger" type="button" @click.stop="expanded = !expanded">{{ expanded && config.collapsible ? '收起内容' : config.triggerLabel }}<span>{{ expanded ? '−' : '+' }}</span></button>
      <div v-show="expanded" class="expand-content">
        <article v-for="item in config.items" :key="item.id" class="scene-card"><img v-if="item.image" :src="item.image" :alt="item.title" /><small>{{ item.label }}</small><h3>{{ item.title }}</h3><p>{{ item.text }}</p></article>
      </div>
      <p v-if="!expanded" class="scene-guide">点击后展开 {{ config.items.length }} 层内容</p>
    </div>

    <div v-else-if="baseKind === 'switch'" class="scene-stage switch-stage">
      <button class="switch-canvas" type="button" :style="backgroundStyle(activeItem)" @click.stop="activeIndex = (activeIndex + 1) % config.items.length">
        <span class="switch-index">0{{ activeIndex + 1 }} / 0{{ config.items.length }}</span>
        <span class="switch-copy"><small>{{ activeItem.label }}</small><strong>{{ activeItem.title }}</strong><span>{{ activeItem.text }}</span></span>
        <span class="scene-trigger">{{ config.triggerLabel }}</span>
      </button>
      <div v-if="config.kind === 'switch-expand'" class="combo-expand"><button type="button" @click.stop="expanded = !expanded">{{ expanded ? '收起当前详情' : '展开当前详情' }}</button><article v-show="expanded"><strong>{{ activeItem.title }}</strong><p>{{ activeItem.text }}</p></article></div>
    </div>

    <div v-else-if="baseKind === 'selector'" class="scene-stage selector-stage">
      <div class="selector-tabs" role="tablist" aria-label="互动内容选项">
        <button v-for="(item, index) in config.items" :key="item.id" type="button" role="tab" :aria-selected="activeIndex === index" :class="{ active: activeIndex === index }" @click.stop="activeIndex = index">{{ item.label }}</button>
      </div>
      <article class="selector-content"><img v-if="activeItem.image" :src="activeItem.image" :alt="activeItem.title" /><small>当前选择 · {{ activeItem.label }}</small><h3>{{ activeItem.title }}</h3><p>{{ activeItem.text }}</p></article>
      <div v-if="config.kind === 'selector-expand'" class="combo-expand"><button type="button" @click.stop="expanded = !expanded">{{ expanded ? '收起分类详情' : '展开分类详情' }}</button><article v-show="expanded"><strong>{{ activeItem.title }}</strong><p>{{ activeItem.text }}</p></article></div>
    </div>

    <div v-else-if="baseKind === 'swiper'" class="scene-stage swiper-stage" @pointerdown.stop="pointerDown" @pointerup.stop="pointerUp">
      <div class="swiper-window">
        <div class="swiper-track" :style="{ transform: `translateX(-${activeIndex * 100}%)` }">
          <article v-for="item in config.items" :key="item.id" class="swiper-slide" :style="backgroundStyle(item)"><small>{{ item.label }}</small><h3>{{ item.title }}</h3><p>{{ item.text }}</p></article>
        </div>
      </div>
      <div class="swiper-controls"><button type="button" aria-label="上一张" @click.stop="moveSlide(-1)"><ChevronLeft /></button><span>{{ activeIndex + 1 }} / {{ config.items.length }}</span><button type="button" aria-label="下一张" @click.stop="moveSlide(1)"><ChevronRight /></button></div>
      <p class="scene-guide">{{ config.triggerLabel }} · 也可使用两侧按钮</p>
    </div>

    <div v-else-if="config.kind === 'parallax-popup'" class="scene-stage popup-stage">
      <div class="hotspot-canvas parallax-popup-canvas" @scroll="onScroll">
        <i v-if="hotspotDrag?.alignX" class="hotspot-guide vertical" :style="{ left: `${hotspotDrag.currentX}%` }"></i><i v-if="hotspotDrag?.alignY" class="hotspot-guide horizontal" :style="{ top: `${hotspotDrag.currentY}%` }"></i>
        <div class="parallax-back" :style="{ transform: `translateY(${scrollProgress * 90}px)` }"></div>
        <div class="combo-parallax-copy"><span v-for="item in config.items" :key="item.id"><small>{{ item.label }}</small><strong>{{ item.title }}</strong></span></div>
        <button v-for="(item, index) in config.items" :key="item.id" class="hotspot" :style="hotspotStyle(item, index)" type="button" :aria-label="`打开${item.title}`" @pointerdown.stop="hotspotDown($event, index)" @pointermove.stop="hotspotMove($event, index)" @pointerup.stop="hotspotUp($event, index)" @keydown.stop="hotspotKey($event, index)" @click.stop="popupIndex = index"><span></span><small>{{ item.label }}</small></button>
        <div v-if="popupItem" class="scene-popup" role="dialog" :aria-label="popupItem.title"><button type="button" aria-label="关闭弹窗" @click.stop="popupIndex = null"><X /></button><small>{{ popupItem.label }}</small><h3>{{ popupItem.title }}</h3><p>{{ popupItem.text }}</p></div>
      </div>
      <p class="scene-guide">滚动探索前后景，拖拽热区自动对齐，方向键微调</p>
    </div>

    <div v-else-if="baseKind === 'popup'" class="scene-stage popup-stage">
      <div class="hotspot-canvas">
        <i v-if="hotspotDrag?.alignX" class="hotspot-guide vertical" :style="{ left: `${hotspotDrag.currentX}%` }"></i><i v-if="hotspotDrag?.alignY" class="hotspot-guide horizontal" :style="{ top: `${hotspotDrag.currentY}%` }"></i>
        <span class="hotspot-orbit"></span><span class="hotspot-orbit second"></span>
        <button v-for="(item, index) in config.items" :key="item.id" class="hotspot" :style="hotspotStyle(item, index)" type="button" :aria-label="`打开${item.title}`" @pointerdown.stop="hotspotDown($event, index)" @pointermove.stop="hotspotMove($event, index)" @pointerup.stop="hotspotUp($event, index)" @keydown.stop="hotspotKey($event, index)" @click.stop="popupIndex = index"><span></span><small>{{ item.label }}</small></button>
        <div v-if="popupItem" class="scene-popup" role="dialog" :aria-label="popupItem.title"><button type="button" aria-label="关闭弹窗" @click.stop="popupIndex = null"><X /></button><img v-if="popupItem.image" :src="popupItem.image" :alt="popupItem.title" /><small>{{ popupItem.label }}</small><h3>{{ popupItem.title }}</h3><p>{{ popupItem.text }}</p></div>
      </div>
      <p class="scene-guide">{{ config.triggerLabel }} · 拖拽对齐，方向键微调，Shift 加速</p>
    </div>

    <div v-else-if="baseKind === 'parallax'" class="scene-stage parallax-stage" :class="config.direction">
      <div class="parallax-window" @scroll="onScroll">
        <div class="parallax-space">
          <div class="parallax-back" :style="config.direction === 'vertical' ? { transform: `translateY(${scrollProgress * 80}px)` } : { transform: `translateX(${scrollProgress * 100}px)` }"></div>
          <div class="parallax-foreground"><span v-for="(item, index) in config.items" :key="item.id" :style="{ transform: `translate${config.direction === 'vertical' ? 'Y' : 'X'}(${(index % 2 ? -1 : 1) * scrollProgress * 24}px)` }"><small>{{ item.label }}</small><strong>{{ item.title }}</strong><em>{{ item.text }}</em></span></div>
        </div>
      </div>
      <p class="scene-guide">{{ config.triggerLabel }} · 前后景差速预览</p>
    </div>

    <div v-else-if="baseKind === 'sequence'" class="scene-stage sequence-stage">
      <button class="scene-trigger" type="button" @click.stop="playing = true; playKey += 1"><Play />{{ playing ? '重新播放' : config.triggerLabel }}</button>
      <div :key="playKey" class="sequence-line" :class="{ playing }"><i></i><span v-for="(item, index) in config.items" :key="item.id" :style="{ '--scene-index': index, '--scene-delay': stepDelay(index), '--step-duration': stepDuration(index) }"><b>{{ item.label }}</b><strong>{{ item.title }}</strong><em>{{ item.text }}</em></span></div>
      <div v-if="config.kind === 'sequence-expand' && playing" class="expand-content"><article class="scene-card"><small>轨迹完成</small><h3>完整内容已经展开</h3><p>{{ config.items[config.items.length - 1].text }}</p></article></div>
    </div>

    <div v-else class="scene-stage quiz-stage">
      <button v-for="(item, index) in config.items" :key="item.id" class="quiz-option" :class="{ selected: quizIndex === index, correct: quizIndex === index && item.correct }" type="button" @click.stop="quizIndex = index"><b>{{ item.label }}</b><span>{{ item.title }}</span></button>
      <div v-if="quizItem" class="quiz-feedback" role="status"><strong>{{ quizHeading(quizItem) }}</strong><p>{{ quizItem.text }}</p></div>
      <div v-if="config.kind === 'quiz-poster' && quizItem?.correct" class="result-poster"><small>YOUR RESULT</small><h3>{{ quizItem.title }}</h3><p>{{ quizItem.text }}</p><span>保存这一页，分享你的答案</span></div>
      <div v-if="config.kind === 'unlock-media' && quizItem?.correct" class="unlocked-media"><video v-if="/\.mp4(?:$|\?)/i.test(config.mediaUrl)" :src="config.mediaUrl" controls playsinline></video><audio v-else-if="/\.mp3(?:$|\?)/i.test(config.mediaUrl)" :src="config.mediaUrl" controls></audio><img v-else-if="config.mediaUrl" :src="config.mediaUrl" alt="解锁后的媒体内容" /><p v-else>在右侧填入 HTTPS 图片、音频或视频地址，即可配置解锁后的媒体。</p></div>
    </div>

    <footer class="scene-footer"><span>效果预览，以微信真机为准</span><span>{{ config.intent }}</span></footer>
  </NodeViewWrapper>
</template>

<style scoped>
.svg-scene-node { --scene-accent: #7257e8; position: relative; margin: 0 0 var(--article-paragraph-spacing, 16px); overflow: hidden; border: 1px solid #e8e5ef; border-radius: 12px; background: #fff; color: #282532; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
.svg-scene-node.selected { outline: 2px solid var(--scene-accent); outline-offset: 4px; }
.scene-header { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: color-mix(in srgb, var(--scene-accent) 8%, white); color: var(--scene-accent); font-size: 10px; letter-spacing: .08em; }
.scene-header > span { display: flex; align-items: center; gap: 5px; }
.scene-header button { display: grid; place-items: center; inline-size: 28px; block-size: 28px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; }
.scene-header button:hover { background: #fff; }
.scene-icon { inline-size: 13px; block-size: 13px; }
.scene-title { padding: 22px 20px 14px; text-align: center; }
.scene-title strong { display: block; font-size: 21px; line-height: 1.45; }
.scene-title p { margin: 8px 0 0; color: #827d8e; font-size: 12px; line-height: 1.7; }
.native-svg-stage { overflow: hidden; }
.native-svg-stage :deep(svg) { block-size: auto !important; }
.scene-stage { padding: 0 16px 18px; }
.audio-scene-stage { padding-block-start: 4px; }
.audio-scene-content { margin-block-start: 12px; animation: scene-in var(--scene-duration) ease both; }
.audio-scene-content.expand-content { display: grid; gap: 10px; }
.scene-trigger { display: flex; align-items: center; justify-content: center; gap: 8px; min-block-size: 42px; padding: 10px 18px; border: 0; border-radius: 24px; background: var(--scene-accent); color: white; font-size: 12px; font-weight: 650; cursor: pointer; }
.scene-trigger > span { font-size: 19px; font-weight: 400; }
.scene-trigger svg { inline-size: 14px; block-size: 14px; }
.expand-stage { text-align: center; }
.expand-stage > .scene-trigger { margin-inline: auto; }
.expand-content { display: grid; gap: 10px; margin-block-start: 16px; text-align: left; animation: scene-in var(--scene-duration) ease both; }
.scene-card { padding: 15px; border-radius: 10px; background: color-mix(in srgb, var(--scene-accent) 6%, white); }
.scene-card img, .selector-content img, .scene-popup img { inline-size: 100%; max-block-size: 180px; margin-block-end: 10px; border-radius: 7px; object-fit: cover; }
.scene-card small, .selector-content small, .scene-popup small { color: var(--scene-accent); font-size: 10px; }
.scene-card h3, .selector-content h3, .scene-popup h3 { margin: 4px 0 6px; font-size: 15px; }
.scene-card p, .selector-content p, .scene-popup p { margin: 0; color: #6e6878; font-size: 12px; line-height: 1.8; }
.scene-guide { margin: 12px 0 0; color: #9892a1; font-size: 10px; text-align: center; }
.switch-canvas { position: relative; display: flex; flex-direction: column; justify-content: flex-end; gap: 22px; inline-size: 100%; min-block-size: 330px; padding: 22px; overflow: hidden; border: 0; border-radius: 12px; background: linear-gradient(145deg, color-mix(in srgb, var(--scene-accent) 88%, #141221), #1d1a28); background-position: center; background-size: cover; color: white; text-align: left; cursor: pointer; }
.switch-index { position: absolute; inset-block-start: 18px; inset-inline-end: 18px; font-size: 11px; opacity: .75; }
.switch-copy { display: grid; gap: 9px; }
.switch-copy small { font-size: 10px; letter-spacing: .2em; opacity: .72; }
.switch-copy strong { font-size: 23px; line-height: 1.35; }
.switch-copy > span { font-size: 12px; line-height: 1.75; opacity: .82; }
.switch-canvas .scene-trigger { align-self: flex-start; background: rgb(255 255 255 / 18%); border: 1px solid rgb(255 255 255 / 40%); }
.selector-tabs { display: flex; gap: 6px; margin-block-end: 12px; overflow-x: auto; }
.selector-tabs button { flex: 1 0 auto; min-block-size: 34px; padding: 6px 11px; border: 1px solid #e5e1eb; border-radius: 18px; background: white; color: #746e7e; font-size: 11px; cursor: pointer; }
.selector-tabs button.active { border-color: var(--scene-accent); background: var(--scene-accent); color: white; }
.selector-content { min-block-size: 170px; padding: 20px; border-radius: 10px; background: color-mix(in srgb, var(--scene-accent) 7%, white); animation: scene-in var(--scene-duration) ease; }
.swiper-window { overflow: hidden; border-radius: 10px; touch-action: pan-y; }
.swiper-track { display: flex; transition: transform var(--scene-duration) ease; }
.swiper-slide { flex: 0 0 100%; min-block-size: 220px; padding: 32px 22px; box-sizing: border-box; background: linear-gradient(140deg, color-mix(in srgb, var(--scene-accent) 12%, white), #fff); background-position: center; background-size: cover; }
.swiper-slide small { color: var(--scene-accent); }
.swiper-slide h3 { margin: 35px 0 10px; font-size: 21px; }
.swiper-slide p { color: #6f6978; font-size: 12px; line-height: 1.8; }
.swiper-controls { display: flex; align-items: center; justify-content: center; gap: 18px; margin-block-start: 10px; color: #7e7789; font-size: 11px; }
.swiper-controls button { display: grid; place-items: center; inline-size: 32px; block-size: 32px; padding: 0; border: 1px solid #e4e0e8; border-radius: 50%; background: white; color: var(--scene-accent); cursor: pointer; }
.swiper-controls svg { inline-size: 16px; }
.hotspot-canvas { position: relative; min-block-size: 270px; overflow: hidden; border-radius: 12px; background: radial-gradient(circle at 25% 30%, color-mix(in srgb, var(--scene-accent) 35%, transparent), transparent 28%), linear-gradient(145deg, #24202f, color-mix(in srgb, var(--scene-accent) 45%, #24202f)); }
.hotspot-orbit { position: absolute; inline-size: 190px; block-size: 190px; inset-block-start: 40px; inset-inline-start: 20%; border: 1px solid rgb(255 255 255 / 12%); border-radius: 50%; transform: rotateX(65deg); }
.hotspot-orbit.second { transform: rotateX(65deg) translateZ(30px) scale(1.35); }
.hotspot { position: absolute; z-index: 2; display: grid; place-items: center; inline-size: 34px; block-size: 34px; padding: 0; border: 1px solid rgb(255 255 255 / 75%); border-radius: 50%; background: rgb(255 255 255 / 16%); color: white; transform: translate(-50%, -50%); cursor: pointer; }
.hotspot span { inline-size: 9px; block-size: 9px; border-radius: 50%; background: white; box-shadow: 0 0 0 6px rgb(255 255 255 / 15%); }
.hotspot small { position: absolute; inset-block-start: 38px; white-space: nowrap; font-size: 9px; }
.scene-popup { position: absolute; z-index: 4; inset: 20px; padding: 20px; border-radius: 10px; background: rgb(255 255 255 / 96%); box-shadow: 0 16px 45px rgb(0 0 0 / 25%); animation: scene-in var(--scene-duration) ease; }
.scene-popup > button { position: absolute; inset-block-start: 9px; inset-inline-end: 9px; display: grid; place-items: center; inline-size: 30px; block-size: 30px; padding: 0; border: 0; border-radius: 50%; background: #f1eef5; cursor: pointer; }
.scene-popup > button svg { inline-size: 15px; }
.scene-popup h3 { margin-block-start: 35px; }
.parallax-window { block-size: 280px; overflow: auto; border-radius: 10px; background: #171526; scrollbar-width: thin; }
.parallax-space { position: relative; block-size: 650px; overflow: hidden; }
.parallax-back { position: absolute; inset: -90px 0 0; background: radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--scene-accent) 65%, transparent), transparent 28%), radial-gradient(circle at 25% 60%, color-mix(in srgb, var(--scene-accent) 35%, transparent), transparent 30%), linear-gradient(#161322, #29233d); }
.parallax-foreground { position: relative; display: grid; gap: 80px; padding: 70px 35px; }
.parallax-foreground > span { display: grid; gap: 8px; padding: 18px; border: 1px solid rgb(255 255 255 / 18%); border-radius: 10px; background: rgb(20 17 31 / 75%); color: white; backdrop-filter: blur(6px); }
.parallax-foreground small { color: color-mix(in srgb, var(--scene-accent) 55%, white); }
.parallax-foreground strong { font-size: 18px; }
.parallax-foreground em { color: #c7c1d0; font-size: 11px; font-style: normal; line-height: 1.7; }
.parallax-stage.horizontal .parallax-window { block-size: 240px; overflow-x: auto; overflow-y: hidden; }
.parallax-stage.horizontal .parallax-space { inline-size: 950px; block-size: 240px; }
.parallax-stage.horizontal .parallax-back { inset: 0 -120px 0 0; }
.parallax-stage.horizontal .parallax-foreground { display: flex; gap: 50px; padding: 50px 35px; }
.parallax-stage.horizontal .parallax-foreground > span { flex: 0 0 240px; }
.sequence-stage > .scene-trigger { margin: 0 auto 22px; }
.sequence-line { position: relative; display: grid; gap: 12px; padding-inline-start: 38px; }
.sequence-line::before { position: absolute; inset-block: 12px; inset-inline-start: 13px; inline-size: 2px; background: #e7e3ec; content: ''; }
.sequence-line > i { position: absolute; z-index: 2; inset-block-start: 10px; inset-inline-start: 8px; inline-size: 12px; block-size: 12px; border-radius: 50%; background: var(--scene-accent); opacity: 0; }
.sequence-line.playing > i { opacity: 1; animation: travel calc(var(--scene-duration) * 3) ease-in-out both; }
.sequence-line > span { display: grid; gap: 4px; padding: 13px 15px; border-radius: 9px; background: color-mix(in srgb, var(--scene-accent) 6%, white); opacity: .35; }
.sequence-line.playing > span { animation: scene-in var(--step-duration) ease both; animation-delay: var(--scene-delay); }
.sequence-line b { position: absolute; inset-inline-start: -38px; color: var(--scene-accent); font-size: 10px; }
.sequence-line strong { font-size: 14px; }
.sequence-line em { color: #746d7d; font-size: 11px; font-style: normal; line-height: 1.7; }
.quiz-stage { display: grid; gap: 9px; }
.quiz-option { display: flex; align-items: center; gap: 12px; min-block-size: 48px; padding: 10px 14px; border: 1px solid #e6e2ea; border-radius: 9px; background: white; color: #4d4756; text-align: left; cursor: pointer; }
.quiz-option b { display: grid; place-items: center; flex: 0 0 26px; block-size: 26px; border-radius: 50%; background: #f0edf4; color: var(--scene-accent); }
.quiz-option span { font-size: 12px; line-height: 1.55; }
.quiz-option.selected { border-color: #d28a45; background: #fff9ee; }
.quiz-option.correct { border-color: var(--scene-accent); background: color-mix(in srgb, var(--scene-accent) 7%, white); }
.quiz-feedback { padding: 14px; border-radius: 9px; background: #f5f2f8; animation: scene-in var(--scene-duration) ease; }
.quiz-feedback strong { color: var(--scene-accent); font-size: 13px; }
.quiz-feedback p { margin: 6px 0 0; color: #6d6676; font-size: 11px; line-height: 1.7; }
.scene-footer { display: flex; justify-content: space-between; gap: 10px; padding: 9px 12px; border-block-start: 1px solid #efecf2; color: #a19aa9; font-size: 9px; line-height: 1.5; }
.scene-footer span:last-child { max-inline-size: 58%; text-align: right; }
.hide-background .scene-header, .hide-background .switch-canvas, .hide-background .hotspot-canvas, .hide-background .parallax-back { background: transparent; }
.hide-content .scene-title, .hide-content .scene-card, .hide-content .selector-content, .hide-content .swiper-slide, .hide-content .quiz-stage { visibility: hidden; }
.hide-foreground .parallax-foreground, .hide-foreground .switch-copy, .hide-foreground .combo-parallax-copy, .hide-foreground .sequence-line > span { visibility: hidden; }
.hide-hotspots .hotspot { display: none; }
.hide-overlay .scene-popup { display: none; }
.combo-expand { margin-block-start: 10px; text-align: center; }
.combo-expand > button { padding: 8px 14px; border: 1px solid var(--scene-accent); border-radius: 18px; background: white; color: var(--scene-accent); font-size: 11px; }
.combo-expand article { margin-block-start: 9px; padding: 14px; border-radius: 9px; background: color-mix(in srgb, var(--scene-accent) 7%, white); text-align: left; animation: scene-in var(--scene-duration) ease; }
.combo-expand article strong { font-size: 14px; }
.combo-expand article p { margin: 6px 0 0; color: #6e6878; font-size: 11px; line-height: 1.75; }
.parallax-popup-canvas { block-size: 320px; overflow-y: auto; }
.parallax-popup-canvas .parallax-back { position: absolute; inset: -100px 0 0; background: radial-gradient(circle at 50% 30%, var(--scene-accent), transparent 45%), linear-gradient(#171322, #332844); }
.combo-parallax-copy { position: relative; display: grid; gap: 85px; min-block-size: 620px; padding: 60px 28px; pointer-events: none; }
.combo-parallax-copy > span { display: grid; gap: 6px; padding: 16px; border: 1px solid rgb(255 255 255 / 20%); border-radius: 9px; background: rgb(20 17 31 / 60%); color: white; }
.combo-parallax-copy small { opacity: .65; }
.parallax-popup-canvas .hotspot { position: absolute; z-index: 3; touch-action: none; }
.result-poster { margin-block-start: 12px; padding: 30px 22px; border-radius: 12px; background: linear-gradient(145deg, #1b1726, var(--scene-accent)); color: white; text-align: center; animation: scene-in var(--scene-duration) ease; }
.result-poster small { letter-spacing: 3px; opacity: .65; }
.result-poster h3 { margin: 20px 0 12px; font-size: 24px; }
.result-poster p { color: rgb(255 255 255 / 80%); font-size: 12px; line-height: 1.8; }
.result-poster span { display: block; margin-block-start: 25px; padding-block-start: 12px; border-block-start: 1px solid rgb(255 255 255 / 25%); font-size: 10px; }
.unlocked-media { margin-block-start: 12px; padding: 12px; border-radius: 10px; background: #f4f1f7; text-align: center; }
.unlocked-media img, .unlocked-media video { inline-size: 100%; max-block-size: 260px; border-radius: 7px; }
.unlocked-media audio { inline-size: 100%; }
.unlocked-media p { margin: 0; color: #746d7d; font-size: 11px; line-height: 1.7; }
.hotspot { touch-action: none; }
.hotspot:focus-visible { outline: 2px solid white; outline-offset: 4px; }
.hotspot-guide { position: absolute; z-index: 1; pointer-events: none; background: rgb(255 255 255 / 65%); }
.hotspot-guide.vertical { inset-block: 0; inline-size: 1px; }
.hotspot-guide.horizontal { inset-inline: 0; block-size: 1px; }
@keyframes scene-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
@keyframes travel { from { transform: translateY(0); } to { transform: translateY(210px); } }
@media (prefers-reduced-motion: reduce) { .expand-content, .selector-content, .scene-popup, .sequence-line.playing > i, .sequence-line.playing > span, .quiz-feedback { animation: none; } .sequence-line > span { opacity: 1; } .swiper-track { transition: none; } }
</style>
