<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CheckCircle2, FileMusic, ShieldCheck } from '@lucide/vue'
import type { AudioConfig } from '../../types/article'
import { parseWechatAudioCode } from '../../editor/audio'

const props = defineProps<{ config: AudioConfig }>()
const emit = defineEmits<{ update: [config: AudioConfig] }>()
const codeDraft = ref(props.config.wechatCode)
const previewDraft = ref(props.config.previewUrl)
const coverDraft = ref(props.config.cover)
const codeMessage = ref('')
const codeError = ref(false)
const previewError = ref('')
const coverError = ref('')
watch(() => props.config.wechatCode, value => { codeDraft.value = value })
watch(() => props.config.previewUrl, value => { previewDraft.value = value })
watch(() => props.config.cover, value => { coverDraft.value = value })
const value = (event: Event) => (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value
const providerLabel = computed(() => props.config.provider === 'wechat' ? '公众号音频已配置' : props.config.provider === 'qqmusic' ? 'QQ 音乐已配置' : '公众号音频待配置')
function update(patch: Partial<AudioConfig>) { emit('update', { ...props.config, ...patch }) }
function importCode() {
  try {
    const parsed = parseWechatAudioCode(codeDraft.value)
    update({ ...parsed, wechatCode: codeDraft.value.trim(), title: props.config.title || parsed.title, artist: props.config.artist || parsed.artist })
    codeMessage.value = parsed.provider === 'wechat' ? '已识别公众号音频 ID，导出时将重建白名单音频节点。' : '已识别 QQ 音乐 ID，导出时将重建白名单音乐节点。'
    codeError.value = false
  } catch (error) {
    codeMessage.value = error instanceof Error ? error.message : '音频代码无法识别'
    codeError.value = true
  }
}
function commitPreview() {
  const url = previewDraft.value.trim()
  if (url && !/^https:\/\/[^\s<>"']+$/i.test(url)) { previewError.value = '仅支持 HTTPS 音频地址，当前输入未写入文章。'; return }
  previewError.value = ''
  update({ previewUrl: url })
}
function commitCover() {
  const url = coverDraft.value.trim()
  if (url && !/^https:\/\/[^\s<>"']+$/i.test(url) && !/^data:image\/(?:png|jpe?g);base64,/i.test(url)) { coverError.value = '封面仅支持 HTTPS 图片或有效本地图片。'; return }
  coverError.value = ''
  update({ cover: url })
}
</script>

<template>
  <section class="audio-controls" aria-label="音频配置">
    <div class="audio-heading"><span><FileMusic />音频配置</span><b :class="{ ready: config.provider !== 'none' }">{{ providerLabel }}</b></div>
    <p class="audio-boundary">编辑器试听与公众号音频是两种配置。试听地址不会自动转换成公众号音频，发布前必须真机验收。</p>
    <div class="field-row">
      <label class="field">播放器样式<select :value="config.style" @change="update({ style: value($event) as AudioConfig['style'] })"><option value="vinyl">黑胶唱片</option><option value="podcast">极简播客</option><option value="radio">新年电台</option></select></label>
      <label class="field">封面比例<select :value="config.coverRatio" @change="update({ coverRatio: value($event) as AudioConfig['coverRatio'] })"><option value="square">方形唱片</option><option value="wide">宽幅封面</option></select></label>
    </div>
    <label class="field">音频标题<input :value="config.title" maxlength="80" @input="update({ title: value($event) })" /></label>
    <label class="field">歌手 / 作者 / 节目<input :value="config.artist" maxlength="80" @input="update({ artist: value($event) })" /></label>
    <div class="field-row">
      <label class="field">展示时长<input :value="config.durationLabel" maxlength="20" placeholder="如 03:28" @input="update({ durationLabel: value($event) })" /></label>
      <label class="field">播放器强调色<input type="color" :value="config.themeColor" @input="update({ themeColor: value($event) })" /></label>
    </div>
    <label class="field">HTTPS 封面（可选）<input v-model="coverDraft" type="url" placeholder="https://example.com/cover.jpg" @change="commitCover" /><small v-if="coverError" class="field-error">{{ coverError }}</small></label>
    <label class="field">交互提示<input :value="config.hint" maxlength="100" @input="update({ hint: value($event) })" /></label>
    <label class="field">静态降级说明<textarea :value="config.fallback" maxlength="160" rows="2" @input="update({ fallback: value($event) })"></textarea></label>

    <details class="audio-section" open>
      <summary>编辑器试听</summary>
      <label class="field">HTTPS 音频地址<input v-model="previewDraft" type="url" placeholder="https://example.com/audio.mp3" @change="commitPreview" /></label>
      <small>支持浏览器可播放的音频格式。只有用户主动点击才播放，不会自动播放。</small>
      <small v-if="previewError" class="field-error">{{ previewError }}</small>
      <span class="config-state" :class="{ ready: config.previewUrl }"><CheckCircle2 />{{ config.previewUrl ? '试听地址已配置' : '尚未配置试听地址' }}</span>
    </details>

    <details class="audio-section">
      <summary>公众号音频代码</summary>
      <label class="field">粘贴 mpvoice 或 qqmusic 节点<textarea v-model="codeDraft" rows="4" maxlength="20000" placeholder="粘贴公众号后台复制的音频节点"></textarea></label>
      <button class="import-audio" type="button" @click="importCode">校验并导入音频代码</button>
      <small :class="{ 'field-error': codeError, 'code-success': !codeError && codeMessage }">{{ codeMessage || '仅提取音频 ID、标题、作者等白名单字段，不保留任意 HTML。' }}</small>
      <span class="security-note"><ShieldCheck />脚本、iframe、事件属性和未知代码会被拒绝。</span>
    </details>
  </section>
</template>

<style scoped>
.audio-controls { display: grid; gap: 12px; padding: 12px; border: 1px solid color-mix(in srgb, var(--primary) 20%, var(--border)); border-radius: 10px; background: color-mix(in srgb, var(--primary) 3%, white); }
.audio-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.audio-heading > span { display: flex; align-items: center; gap: 5px; color: var(--text); font-size: 12px; font-weight: 650; }
.audio-heading svg { inline-size: 15px; color: var(--primary); }
.audio-heading b { color: #9a7b43; font-size: 9px; font-weight: 550; }
.audio-heading b.ready { color: #16856b; }
.audio-boundary { margin: 0; color: var(--text-soft); font-size: 10px; line-height: 1.65; }
.field { display: grid; gap: 6px; min-inline-size: 0; color: var(--text-soft); font-size: 11px; }
.field input:not([type="color"]), .field textarea, .field select { box-sizing: border-box; inline-size: 100%; min-block-size: 34px; padding: 7px 9px; border: 1px solid var(--border); border-radius: 7px; outline: none; background: white; color: var(--text); font: inherit; resize: vertical; }
.field input:focus, .field textarea:focus, .field select:focus { border-color: var(--primary); }
.field input[type="color"] { inline-size: 100%; block-size: 34px; padding: 2px; border: 1px solid var(--border); border-radius: 7px; background: white; }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.audio-section { display: grid; gap: 9px; padding: 10px; border-radius: 8px; background: white; }
.audio-section summary { color: var(--text); font-size: 11px; font-weight: 650; cursor: pointer; }
.audio-section > small { color: var(--text-faint); font-size: 9px; line-height: 1.6; }
.field-error { color: var(--danger) !important; }
.code-success { color: #16856b !important; }
.import-audio { min-block-size: 32px; border: 0; border-radius: 7px; background: var(--primary); color: white; font-size: 10px; }
.config-state, .security-note { display: flex; align-items: flex-start; gap: 5px; color: var(--text-faint); font-size: 9px; line-height: 1.5; }
.config-state.ready { color: #16856b; }
.config-state svg, .security-note svg { flex: 0 0 12px; inline-size: 12px; }
</style>
