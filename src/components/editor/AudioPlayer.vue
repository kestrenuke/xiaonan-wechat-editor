<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AlertCircle, Mic2, Music2, Pause, Play, Radio } from '@lucide/vue'
import type { AudioConfig } from '../../types/article'

const props = withDefaults(defineProps<{ config: AudioConfig; mode?: 'toggle' | 'play'; interaction?: 'reveal' | 'next' | 'expand'; active?: boolean; compact?: boolean }>(), { mode: 'toggle', interaction: 'reveal', active: false, compact: false })
const emit = defineEmits<{ activate: [] }>()
const audioElement = ref<HTMLAudioElement>()
const playing = ref(false)
const loading = ref(false)
const currentTime = ref(0)
const mediaDuration = ref(0)
const error = ref('')
const showPause = computed(() => props.mode === 'toggle' ? playing.value : props.interaction === 'expand' && props.active)
const actionText = computed(() => props.interaction === 'next' ? '换图' : props.interaction === 'expand' ? props.active ? '收起' : '展开' : props.interaction === 'reveal' ? '揭示' : '收听')
const buttonLabel = computed(() => props.mode === 'toggle' ? `${playing.value ? '暂停' : '播放'}音频${props.config.title}` : props.interaction === 'next' ? `切换内容并播放音频${props.config.title}` : props.interaction === 'expand' ? `${props.active ? '收起并暂停' : '展开内容并播放'}音频${props.config.title}` : `揭示内容并播放音频${props.config.title}`)
const status = computed(() => error.value || (props.config.previewUrl ? playing.value ? '正在播放 · 状态来自真实音频' : props.config.hint : '音频待配置 · 添加 HTTPS 试听地址后可播放'))
const playerStyle = computed(() => ({ '--audio-accent': props.config.themeColor }))
watch(() => props.config.previewUrl, resetAudio)

function resetAudio() {
  audioElement.value?.pause()
  playing.value = false
  loading.value = false
  currentTime.value = 0
  mediaDuration.value = 0
  error.value = ''
}
async function play() {
  if (!props.config.previewUrl || !audioElement.value) {
    error.value = '尚未配置可试听的 HTTPS 音频地址'
    playing.value = false
    return false
  }
  error.value = ''
  loading.value = true
  try {
    await audioElement.value.play()
    return true
  } catch {
    error.value = '音频暂时无法播放，请检查地址、格式与跨域设置'
    playing.value = false
    return false
  } finally { loading.value = false }
}
function pause() { audioElement.value?.pause() }
async function toggle() { if (playing.value) pause(); else await play() }
async function handleActivate() {
  if (props.mode === 'toggle') await toggle()
  else emit('activate')
}
function seek(event: Event) {
  if (!audioElement.value || !mediaDuration.value) return
  audioElement.value.currentTime = Number((event.target as HTMLInputElement).value)
}
function format(value: number) {
  if (!Number.isFinite(value) || value < 0) return '00:00'
  const seconds = Math.floor(value)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
defineExpose({ play, pause, toggle, playing })
</script>

<template>
  <div class="audio-player" :class="[`style-${config.style}`, { playing, compact }]" :style="playerStyle" :data-audio-player="config.style">
    <audio ref="audioElement" :src="config.previewUrl || undefined" preload="metadata" @play="playing = true; error = ''" @pause="playing = false" @ended="playing = false" @error="playing = false; error = '音频加载失败，请检查地址与格式'" @timeupdate="currentTime = audioElement?.currentTime ?? 0" @loadedmetadata="mediaDuration = audioElement?.duration ?? 0" @durationchange="mediaDuration = audioElement?.duration ?? 0"></audio>

    <div v-if="config.style === 'vinyl'" class="vinyl-layout">
      <button class="vinyl-disc" type="button" :aria-label="buttonLabel" @click.stop="handleActivate">
        <span class="disc-grooves"></span>
        <img v-if="config.cover" :src="config.cover" :alt="`${config.title}封面`" />
        <Music2 v-else class="cover-placeholder" />
        <span class="disc-hole"></span>
        <span class="play-badge"><Pause v-if="showPause" /><Play v-else /></span>
      </button>
      <span class="tone-arm" aria-hidden="true"></span>
      <div class="audio-copy">
        <small>NOW PLAYING · SIDE A</small>
        <strong>{{ config.title }}</strong>
        <p>{{ config.artist }}</p>
        <span class="duration-chip">{{ config.durationLabel }}</span>
      </div>
    </div>

    <div v-else-if="config.style === 'podcast'" class="podcast-layout">
      <div class="podcast-cover" :class="{ wide: config.coverRatio === 'wide' }"><img v-if="config.cover" :src="config.cover" :alt="`${config.title}封面`" /><Mic2 v-else /></div>
      <div class="podcast-main">
        <div class="podcast-eyebrow"><span>ORIGINAL PODCAST</span><span>{{ config.durationLabel }}</span></div>
        <strong>{{ config.title }}</strong>
        <p>{{ config.artist }}</p>
        <div class="podcast-controls">
          <button type="button" :aria-label="buttonLabel" @click.stop="handleActivate"><Pause v-if="showPause" /><Play v-else /></button>
          <div class="progress-area">
            <input type="range" min="0" :max="mediaDuration || 100" step="0.01" :value="currentTime" :disabled="!config.previewUrl || !mediaDuration" :aria-label="`${config.title}播放进度`" @input="seek" />
            <span><b>{{ format(currentTime) }}</b><b>{{ mediaDuration ? format(mediaDuration) : '--:--' }}</b></span>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="radio-layout">
      <div class="radio-top"><span><Radio /> XIAONAN RADIO</span><b>FM 2027</b></div>
      <div class="radio-frequency"><span>88</span><i></i><span>96</span><i></i><strong>2027</strong><i></i><span>108</span><small>MHz</small></div>
      <div class="radio-body">
        <div class="equalizer" aria-hidden="true"><i v-for="index in 12" :key="index" :style="{ '--bar-index': index }"></i></div>
        <div class="audio-copy"><small>NEW YEAR SPECIAL</small><strong>{{ config.title }}</strong><p>{{ config.artist }}</p></div>
        <button class="radio-play" type="button" :aria-label="buttonLabel" @click.stop="handleActivate"><Pause v-if="showPause" /><Play v-else /><span>{{ showPause ? '暂停' : actionText }}</span></button>
      </div>
    </div>

    <p class="audio-status" :class="{ error }" role="status"><AlertCircle v-if="error" />{{ status }}</p>
  </div>
</template>

<style scoped>
.audio-player { --audio-accent: #7257e8; position: relative; inline-size: 100%; color: #282332; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
.audio-player > audio { display: none; }
.audio-copy { min-inline-size: 0; }
.audio-copy small { display: block; margin-block-end: 9px; color: var(--audio-accent); font-size: 9px; font-weight: 700; letter-spacing: .16em; }
.audio-copy strong { display: block; overflow-wrap: anywhere; font-size: 20px; line-height: 1.4; }
.audio-copy p { margin: 7px 0 0; color: #81798a; font-size: 11px; line-height: 1.6; }
.vinyl-layout { position: relative; display: grid; grid-template-columns: 170px minmax(0, 1fr); align-items: center; gap: 26px; min-block-size: 230px; padding: 28px; overflow: hidden; border-radius: 18px; background: radial-gradient(circle at 12% 5%, color-mix(in srgb, var(--audio-accent) 22%, transparent), transparent 42%), linear-gradient(135deg, #17131f, #2b2334); color: white; }
.vinyl-disc { position: relative; display: grid; place-items: center; inline-size: 170px; block-size: 170px; padding: 0; border: 0; border-radius: 50%; background: repeating-radial-gradient(circle, #17141c 0 4px, #29242e 5px 6px, #111016 7px 9px); box-shadow: 0 15px 35px rgb(0 0 0 / 38%); color: white; cursor: pointer; }
.vinyl-disc::before { position: absolute; inset: 31px; border-radius: 50%; background: var(--audio-accent); content: ''; }
.vinyl-disc img, .cover-placeholder { position: absolute; z-index: 1; inline-size: 70px; block-size: 70px; border-radius: 50%; object-fit: cover; }
.cover-placeholder { padding: 18px; box-sizing: border-box; color: white; }
.disc-hole { position: absolute; z-index: 2; inline-size: 12px; block-size: 12px; border: 4px solid #e8e0d3; border-radius: 50%; background: #15121a; }
.playing .vinyl-disc { animation: spin 5s linear infinite; }
.play-badge { position: absolute; z-index: 3; inset-inline-end: 4px; inset-block-end: 14px; display: grid; place-items: center; inline-size: 40px; block-size: 40px; border: 3px solid #211a29; border-radius: 50%; background: white; color: var(--audio-accent); box-shadow: 0 4px 15px rgb(0 0 0 / 20%); }
.play-badge svg { inline-size: 17px; fill: currentColor; }
.tone-arm { position: absolute; inset-block-start: 23px; inset-inline-start: 166px; inline-size: 8px; block-size: 95px; border-radius: 6px; background: #c8bdac; box-shadow: 0 0 0 4px rgb(255 255 255 / 6%); transform: rotate(-28deg); transform-origin: top; transition: transform .45s ease; }
.playing .tone-arm { transform: rotate(-10deg); }
.vinyl-layout .audio-copy { position: relative; z-index: 2; }
.vinyl-layout .audio-copy p { color: #bcb3c4; }
.duration-chip { display: inline-block; margin-block-start: 18px; padding: 5px 9px; border: 1px solid rgb(255 255 255 / 20%); border-radius: 20px; color: #d8cfdf; font-size: 9px; }
.podcast-layout { display: grid; grid-template-columns: 116px minmax(0, 1fr); gap: 20px; padding: 22px; border: 1px solid color-mix(in srgb, var(--audio-accent) 15%, #e9e5ec); border-radius: 16px; background: linear-gradient(145deg, color-mix(in srgb, var(--audio-accent) 5%, white), #fff); box-shadow: 0 12px 35px color-mix(in srgb, var(--audio-accent) 8%, transparent); }
.podcast-cover { display: grid; place-items: center; align-self: start; aspect-ratio: 1; overflow: hidden; border-radius: 13px; background: linear-gradient(145deg, var(--audio-accent), #2a2333); color: white; }
.podcast-cover.wide { aspect-ratio: 4 / 3; }
.podcast-cover img { inline-size: 100%; block-size: 100%; object-fit: cover; }
.podcast-cover svg { inline-size: 35px; }
.podcast-main { min-inline-size: 0; }
.podcast-eyebrow { display: flex; justify-content: space-between; gap: 8px; margin-block-end: 13px; color: var(--audio-accent); font-size: 8px; font-weight: 700; letter-spacing: .1em; }
.podcast-main > strong { display: block; overflow-wrap: anywhere; font-size: 18px; line-height: 1.45; }
.podcast-main > p { margin: 6px 0 15px; color: #817a89; font-size: 11px; }
.podcast-controls { display: flex; align-items: center; gap: 12px; }
.podcast-controls > button { display: grid; place-items: center; flex: 0 0 39px; inline-size: 39px; block-size: 39px; padding: 0; border: 0; border-radius: 50%; background: var(--audio-accent); color: white; cursor: pointer; }
.podcast-controls > button svg { inline-size: 16px; fill: currentColor; }
.progress-area { flex: 1; min-inline-size: 0; }
.progress-area input { inline-size: 100%; block-size: 4px; accent-color: var(--audio-accent); cursor: pointer; }
.progress-area input:disabled { cursor: not-allowed; opacity: .35; }
.progress-area > span { display: flex; justify-content: space-between; margin-block-start: 5px; color: #99919f; font-size: 8px; }
.progress-area b { font-weight: 500; }
.radio-layout { padding: 22px; overflow: hidden; border: 1px solid rgb(255 255 255 / 10%); border-radius: 18px; background: radial-gradient(circle at 80% 15%, color-mix(in srgb, var(--audio-accent) 30%, transparent), transparent 30%), linear-gradient(145deg, #080f28, #151a3a); color: white; }
.radio-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: #d5d9ef; font-size: 9px; letter-spacing: .12em; }
.radio-top > span { display: flex; align-items: center; gap: 6px; }
.radio-top svg { inline-size: 14px; color: var(--audio-accent); }
.radio-top b { color: var(--audio-accent); }
.radio-frequency { display: flex; align-items: center; gap: 8px; margin: 20px 0; color: #747eaa; font-size: 9px; }
.radio-frequency i { flex: 1; block-size: 1px; background: #323c66; }
.radio-frequency strong { color: white; font-size: 19px; }
.radio-frequency small { font-size: 8px; }
.radio-body { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; align-items: center; gap: 17px; }
.equalizer { display: flex; align-items: center; justify-content: center; gap: 3px; block-size: 65px; }
.equalizer i { inline-size: 3px; block-size: calc(12px + var(--bar-index) * 2px); max-block-size: 55px; border-radius: 3px; background: var(--audio-accent); opacity: .45; transform: scaleY(.45); }
.playing .equalizer i { animation: wave .7s ease-in-out infinite alternate; animation-delay: calc(var(--bar-index) * -70ms); opacity: 1; }
.radio-body .audio-copy small { color: var(--audio-accent); }
.radio-body .audio-copy strong { font-size: 17px; }
.radio-body .audio-copy p { color: #aab2cf; }
.radio-play { display: grid; place-items: center; gap: 3px; inline-size: 54px; block-size: 54px; padding: 0; border: 1px solid color-mix(in srgb, var(--audio-accent) 65%, white); border-radius: 50%; background: var(--audio-accent); color: #10152b; cursor: pointer; }
.radio-play svg { inline-size: 16px; fill: currentColor; }
.radio-play span { font-size: 8px; font-weight: 700; }
.audio-status { display: flex; align-items: center; justify-content: center; gap: 5px; margin: 9px 0 0; color: #938c9b; font-size: 9px; line-height: 1.5; text-align: center; }
.audio-status.error { color: #b14f58; }
.audio-status svg { flex: 0 0 12px; inline-size: 12px; }
.compact .vinyl-layout { min-block-size: 190px; }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes wave { from { transform: scaleY(.35); } to { transform: scaleY(1); } }
@media (max-width: 520px) {
  .vinyl-layout { grid-template-columns: 120px minmax(0, 1fr); gap: 18px; min-block-size: 185px; padding: 20px; }
  .vinyl-disc { inline-size: 120px; block-size: 120px; }
  .vinyl-disc::before { inset: 24px; }
  .vinyl-disc img, .cover-placeholder { inline-size: 52px; block-size: 52px; }
  .cover-placeholder { padding: 13px; }
  .tone-arm { inset-inline-start: 118px; block-size: 72px; }
  .audio-copy strong { font-size: 16px; }
  .podcast-layout { grid-template-columns: 80px minmax(0, 1fr); gap: 13px; padding: 16px; }
  .podcast-main > strong { font-size: 15px; }
  .podcast-eyebrow span:first-child { max-inline-size: 95px; }
  .radio-layout { padding: 17px; }
  .radio-body { grid-template-columns: 45px minmax(0, 1fr) auto; gap: 10px; }
  .equalizer { gap: 2px; }
  .equalizer i { inline-size: 2px; }
  .radio-body .audio-copy strong { font-size: 14px; }
  .radio-play { inline-size: 46px; block-size: 46px; }
}
@media (prefers-reduced-motion: reduce) { .playing .vinyl-disc, .playing .equalizer i { animation: none; } .tone-arm { transition: none; } }
</style>
