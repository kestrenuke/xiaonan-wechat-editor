<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowDownToLine, Check, Clipboard, Expand, FileText, Heading, ImageIcon, Images, KeyRound, LayoutTemplate, ListTree, LoaderCircle, PenLine, Plus, ScanSearch, Scissors, Settings2, Sparkles, Square, Trash2, WandSparkles, X } from '@lucide/vue'
import type { ArticleDocument, ProcessedImage } from '../../types/article'
import type { AiAction, AiCoverRatio, AiProviderConfig, AiRequest, AiRunner, AiUsage, AiStreamEvent } from '../../types/ai'
import type { ImageAsset } from '../../types/creative'
import { listImageAssets, saveImageAsset } from '../../services/assetStorage'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'
import { aiProviderPresets, createAiProvider, getAiKeyStatus, getAiUsage, listAiModels, loadAiProviders, removeAiKey, saveAiKey, saveAiProviders } from '../../services/aiSettings'
import { parseAiLayout, type AiLayoutResult } from '../../editor/aiLayout'
import { exportWechatHtml } from '../../services/wechatExporter'

const props = defineProps<{ title: string; context: string; hasSelection: boolean; runner: AiRunner; article: ArticleDocument }>()
const emit = defineEmits<{ insert: [text: string, replace: boolean]; insertImage: [image: ProcessedImage]; applyTitle: [title: string]; applyLayout: [article: ArticleDocument]; notify: [message: string] }>()
const dialog = ref<HTMLDialogElement>()
const action = ref<AiAction>('polish')
const instruction = ref('')
const providers = ref<AiProviderConfig[]>(loadAiProviders())
const providerId = ref('kimi-code')
const model = ref('auto')
const apiKey = ref('')
const persistKey = ref(true)
const confirmed = ref(false)
const output = ref('')
const busy = ref(false)
const settingsBusy = ref(false)
const errorMessage = ref('')
const copied = ref(false)
const showSettings = ref(false)
const settingsMessage = ref('')
const presetId = ref('moonshot')
const editingProvider = ref<AiProviderConfig>(createAiProvider('moonshot'))
const modelIds = ref(editingProvider.value.models.map(item => item.id).join('\n'))
const jsonEnabled = ref(true)
const visionEnabled = ref(false)
const imageEnabled = ref(false)
const coverRatio = ref<AiCoverRatio>('900:383')
const coverStyle = ref('现代编辑设计')
const assets = ref<ImageAsset[]>([])
const visionAssetId = ref('')
const generatedImage = ref<AiStreamEvent['image']>()
const keyStatus = ref<Record<string, boolean>>({})
const actualModel = ref('')
const usage = ref<AiUsage>()
const layoutResult = ref<AiLayoutResult>()
let abortController: AbortController | undefined
const selectedProvider = computed(() => providers.value.find(provider => provider.id === providerId.value) ?? providers.value[0])
const actions: { id: AiAction; name: string; description: string; icon: unknown }[] = [
  { id: 'polish', name: '润色', description: '表达更自然', icon: PenLine },
  { id: 'continue', name: '续写', description: '接着往下写', icon: FileText },
  { id: 'expand', name: '扩写', description: '补充细节', icon: Expand },
  { id: 'shorten', name: '缩写', description: '提炼重点', icon: Scissors },
  { id: 'titles', name: '起标题', description: '生成 5 个标题', icon: Heading },
  { id: 'outline', name: '列大纲', description: '搭建文章结构', icon: ListTree },
  { id: 'format', name: '一键排版', description: '生成可编辑组件', icon: LayoutTemplate },
  { id: 'cover', name: '封面创作', description: '生成可复用图片', icon: ImageIcon },
  { id: 'vision', name: '图片理解', description: '替代文本与图注', icon: ScanSearch },
]
const actionLabel = computed(() => actions.find(item => item.id === action.value)?.name ?? '处理')
const layoutPreview = computed(() => layoutResult.value ? exportWechatHtml(layoutResult.value.article).html : '')
const remoteProviders = computed(() => providers.value.filter(provider => provider.protocol === 'openai-compatible'))
const selectedVisionAsset = computed(() => assets.value.find(asset => asset.id === visionAssetId.value))
const cloneProvider = (provider: AiProviderConfig): AiProviderConfig => JSON.parse(JSON.stringify(provider)) as AiProviderConfig

async function refreshStatus() {
  try { keyStatus.value = await getAiKeyStatus(remoteProviders.value.map(provider => provider.id)) } catch { keyStatus.value = {} }
  if (providerId.value !== 'kimi-code') {
    try { usage.value = await getAiUsage(providerId.value) } catch { /* 用量状态稍后重试 */ }
  }
}
function open() {
  output.value = ''
  layoutResult.value = undefined
  generatedImage.value = undefined
  errorMessage.value = ''
  confirmed.value = false
  actualModel.value = ''
  copied.value = false
  providers.value = loadAiProviders()
  if (!providers.value.some(provider => provider.id === providerId.value)) providerId.value = 'kimi-code'
  void refreshStatus()
  void listImageAssets().then(items => { assets.value = items; if (!visionAssetId.value && items.length) visionAssetId.value = items[0].id }).catch(() => { assets.value = [] })
  openModal(dialog.value)
}
function resetDraft() {
  editingProvider.value = createAiProvider(presetId.value)
  modelIds.value = editingProvider.value.models.map(item => item.id).join('\n')
  jsonEnabled.value = true
  visionEnabled.value = false
  imageEnabled.value = false
  apiKey.value = ''
  settingsMessage.value = ''
}
function editProvider(provider: AiProviderConfig) {
  if (provider.protocol === 'kimi-code') return
  editingProvider.value = cloneProvider(provider)
  presetId.value = provider.presetId
  modelIds.value = provider.models.map(item => item.id).join('\n')
  jsonEnabled.value = provider.models.some(item => item.capabilities.includes('json'))
  visionEnabled.value = provider.models.some(item => item.capabilities.includes('vision'))
  imageEnabled.value = provider.models.some(item => item.capabilities.includes('image'))
  apiKey.value = ''
  settingsMessage.value = ''
  showSettings.value = true
}
function newProvider() {
  resetDraft()
  showSettings.value = true
}
async function saveService(close = true) {
  settingsMessage.value = ''
  const ids = [...new Set(modelIds.value.split(/[\n,，]+/).map(id => id.trim()).filter(Boolean))]
  if (!ids.length) throw new Error('请至少填写一个模型 ID')
  editingProvider.value.models = ids.map(id => {
    const existing = editingProvider.value.models.find(item => item.id === id)
    const capabilities = ['text' as const, ...(jsonEnabled.value ? ['json' as const] : []), ...(visionEnabled.value ? ['vision' as const] : []), ...(imageEnabled.value ? ['image' as const] : [])]
    return { ...(existing ?? { id, name: id, contextSize: 128_000, speed: 'balanced' as const, cost: 'medium' as const }), id, name: existing?.name || id, capabilities }
  })
  if (apiKey.value.trim()) await saveAiKey(editingProvider.value.id, apiKey.value, persistKey.value)
  const index = providers.value.findIndex(provider => provider.id === editingProvider.value.id)
  if (index >= 0) providers.value[index] = cloneProvider(editingProvider.value)
  else providers.value.push(cloneProvider(editingProvider.value))
  saveAiProviders(providers.value)
  providerId.value = editingProvider.value.id
  model.value = 'auto'
  apiKey.value = ''
  await refreshStatus()
  if (close) showSettings.value = false
  settingsMessage.value = '模型服务已保存，Key 仅由本机保险库保管。'
}
async function saveServiceClick() {
  settingsBusy.value = true
  errorMessage.value = ''
  try { await saveService(true) } catch (error) { settingsMessage.value = error instanceof Error ? error.message : '保存模型服务失败' }
  finally { settingsBusy.value = false }
}
async function testConnection() {
  settingsBusy.value = true
  settingsMessage.value = ''
  try {
    await saveService(false)
    const models = await listAiModels(editingProvider.value)
    if (!models.length) throw new Error('接口没有返回模型，请手动填写模型 ID')
    editingProvider.value.models = models
    modelIds.value = models.map(item => item.id).join('\n')
    await saveService(false)
    settingsMessage.value = `连接成功，已读取 ${models.length} 个模型；未发送文章正文。`
  } catch (error) { settingsMessage.value = error instanceof Error ? error.message : '连接测试失败' }
  finally { settingsBusy.value = false }
}
async function removeService() {
  if (!window.confirm('移除此模型服务和本机保存的密钥？文章与草稿不受影响。')) return
  await removeAiKey(editingProvider.value.id)
  providers.value = providers.value.filter(provider => provider.id !== editingProvider.value.id)
  saveAiProviders(providers.value)
  providerId.value = 'kimi-code'
  showSettings.value = false
  await refreshStatus()
}
async function run() {
  if (!['cover', 'vision'].includes(action.value) && !props.context.trim()) { errorMessage.value = '请先在正文中写入一些内容，再让 AI 帮你处理。'; return }
  if (action.value === 'vision' && !selectedVisionAsset.value) { errorMessage.value = '请先从素材中心选择一张图片。'; return }
  if (!confirmed.value) { errorMessage.value = '请先确认本次模型调用与可能产生的费用。'; return }
  if (selectedProvider.value.protocol === 'kimi-code' && ['format', 'cover', 'vision'].includes(action.value)) { errorMessage.value = '本机写作代理仅支持文本任务，请配置具备相应能力的模型服务。'; return }
  if (selectedProvider.value.protocol === 'openai-compatible' && !keyStatus.value[selectedProvider.value.id]) {
    editProvider(selectedProvider.value)
    errorMessage.value = '请先为此模型服务保存 API Key。'
    return
  }
  busy.value = true
  showSettings.value = false
  output.value = ''
  layoutResult.value = undefined
  generatedImage.value = undefined
  actualModel.value = ''
  copied.value = false
  errorMessage.value = ''
  abortController = new AbortController()
  const request: AiRequest = {
    action: action.value, instruction: instruction.value.trim(), context: props.context, title: props.title,
    model: model.value, provider: selectedProvider.value, confirmSpend: true,
    image: action.value === 'vision' ? selectedVisionAsset.value?.src : undefined,
    coverRatio: action.value === 'cover' ? coverRatio.value : undefined,
    coverStyle: action.value === 'cover' ? coverStyle.value : undefined,
  }
  try {
    await props.runner(request, chunk => { output.value += chunk }, { signal: abortController.signal, onMeta: event => {
      if (event.model) actualModel.value = `${event.provider || selectedProvider.value.name} · ${event.model}`
      if (event.usage) usage.value = event.usage
      if (event.image) generatedImage.value = event.image
    } })
    if (action.value === 'cover' && !generatedImage.value) throw new Error('图片服务没有返回可预览的封面')
    if (action.value !== 'cover' && !output.value.trim()) throw new Error('模型没有返回内容，请换种描述后重试')
    if (action.value === 'format') layoutResult.value = parseAiLayout(output.value, props.article)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'AI 处理失败，请稍后重试'
  } finally {
    busy.value = false
    confirmed.value = false
    abortController = undefined
  }
}
function stop() { abortController?.abort() }
async function copyOutput() {
  try {
    await navigator.clipboard.writeText(output.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1800)
  } catch { emit('notify', '复制失败，请手动选择结果文本复制') }
}
function useFirstTitle() {
  const first = output.value.split(/\r?\n/).map(line => line.replace(/^\s*(?:\d+[.、)]|[-*#]+)\s*/, '').replace(/[《》]/g, '').trim()).find(Boolean)
  if (!first) return
  emit('applyTitle', first)
  emit('notify', '已应用第一个标题')
}
function applyLayout() {
  if (!layoutResult.value) return
  emit('applyLayout', layoutResult.value.article)
  dialog.value?.close()
}
async function saveCover() {
  if (!generatedImage.value) return
  try {
    const image = generatedImage.value
    const dimensions = await new Promise<{ width: number; height: number }>(resolve => {
      const element = new Image()
      element.onload = () => resolve({ width: element.naturalWidth, height: element.naturalHeight })
      element.onerror = () => resolve({ width: 0, height: 0 })
      element.src = image.src
    })
    const saved = await saveImageAsset({ src: image.src, name: `${props.title} · AI 封面`.slice(0, 80), ...dimensions, mime: image.mime, source: 'ai' })
    assets.value = await listImageAssets()
    if (!visionAssetId.value) visionAssetId.value = saved.asset.id
    emit('insertImage', { src: saved.asset.src, alt: `${props.title}封面`, isLocal: saved.asset.src.startsWith('data:'), ...dimensions, size: saved.asset.size, mime: saved.asset.mime })
    emit('notify', saved.duplicate ? '相同封面已在素材中心，已复用并插入' : 'AI 封面已保存到素材中心并插入正文')
    dialog.value?.close()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '封面保存失败' }
}
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="kimi-dialog ai-dialog" closedby="any" aria-labelledby="kimi-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="kimi-header"><div class="kimi-heading"><span class="kimi-logo"><Sparkles class="icon" /></span><div><h2 id="kimi-title">AI 创作助手</h2><p>{{ hasSelection ? '正在处理当前选中文字' : '未选择文字时，将处理整篇文章' }}</p></div></div><button class="icon-button" type="button" aria-label="关闭 AI 助手" @click="dialog?.close()"><X class="icon" /></button></div>
    <div class="kimi-body">
      <div class="provider-toolbar">
        <label class="field">模型服务<select v-model="providerId" aria-label="当前模型服务" @change="model = 'auto'; actualModel = ''"><option v-for="provider in providers" :key="provider.id" :value="provider.id">{{ provider.name }}{{ provider.protocol === 'openai-compatible' ? keyStatus[provider.id] ? ' · 已配置' : ' · 待配置' : '' }}</option></select></label>
        <button class="icon-button" type="button" aria-label="添加模型服务" title="添加模型服务" @click="newProvider"><Plus /></button>
        <button v-if="selectedProvider.protocol === 'openai-compatible'" class="icon-button" type="button" aria-label="配置当前模型服务" title="配置当前模型服务" @click="editProvider(selectedProvider)"><Settings2 /></button>
      </div>
      <div class="model-toolbar">
        <label class="field">任务模型<select v-model="model" aria-label="任务模型"><option value="auto">自动推荐</option><option v-for="item in selectedProvider.models" :key="item.id" :value="item.id">{{ item.name }} · {{ item.speed === 'fast' ? '快速' : item.speed === 'reasoning' ? '推理' : '均衡' }}</option></select></label>
        <span v-if="selectedProvider.protocol === 'openai-compatible'" class="usage-chip">今日 {{ usage?.requestsToday ?? 0 }} / {{ selectedProvider.dailyRequestLimit }} 次</span>
      </div>

      <details v-if="showSettings" class="api-settings" open>
        <summary><span><strong>模型服务配置</strong><small>OpenAI 兼容协议 · Key 不进入浏览器存储</small></span><span class="settings-status">本机保险库</span></summary>
        <div class="settings-form">
          <div class="settings-fields">
            <label class="field">厂商预设<select v-model="presetId" aria-label="厂商预设" @change="resetDraft"><option v-for="preset in aiProviderPresets" :key="preset.id" :value="preset.id">{{ preset.name }}</option></select></label>
            <label class="field">服务名称<input v-model="editingProvider.name" aria-label="服务名称" maxlength="80" /></label>
          </div>
          <label class="field">接口基础地址<input v-model="editingProvider.baseUrl" aria-label="接口基础地址" type="url" placeholder="https://api.example.com/v1" /></label>
          <label class="field">API Key<div class="key-input"><input v-model="apiKey" aria-label="模型服务 API Key" type="password" autocomplete="new-password" spellcheck="false" :placeholder="keyStatus[editingProvider.id] ? '已保存，留空则不更换' : '仅发送到本机保险库'" /><KeyRound /></div></label>
          <label class="check-field"><input v-model="persistKey" type="checkbox" />使用 Windows DPAPI 加密保存；取消则仅本次服务进程有效</label>
          <label class="field">模型 ID（每行一个）<textarea v-model="modelIds" aria-label="模型 ID 列表" rows="3" spellcheck="false"></textarea></label>
          <div class="settings-fields">
            <label class="field">每日请求上限<input v-model.number="editingProvider.dailyRequestLimit" aria-label="每日请求上限" type="number" min="1" max="10000" /></label>
            <div class="capability-row"><label class="check-field json-check"><input v-model="jsonEnabled" type="checkbox" />JSON 排版</label><label class="check-field json-check"><input v-model="visionEnabled" type="checkbox" />图片理解</label><label class="check-field json-check"><input v-model="imageEnabled" type="checkbox" />图片生成</label></div>
          </div>
          <label v-if="editingProvider.presetId === 'custom'" class="check-field private-check"><input v-model="editingProvider.allowPrivateNetwork" type="checkbox" />我信任此服务，允许访问本机/内网接口（公网服务不要开启）</label>
          <div class="settings-actions"><button class="button button-primary" type="button" :disabled="settingsBusy" @click="saveServiceClick">保存服务</button><button class="button" type="button" :disabled="settingsBusy" @click="testConnection">保存并测试连接</button><button v-if="providers.some(provider => provider.id === editingProvider.id)" class="button danger-action" type="button" @click="removeService"><Trash2 class="icon" />移除</button></div>
          <p class="settings-message" role="status">{{ settingsMessage || '测试连接只读取模型列表，不发送文章正文。模型生成仍需单独确认。' }}</p>
        </div>
      </details>
      <div v-if="selectedProvider.protocol === 'kimi-code'" class="local-kimi-info"><span class="local-dot"></span><div><strong>使用本机 Kimi Code</strong><p>复用当前 CLI 登录状态，无需 API Key。专用写作代理已禁用文件与命令工具。</p></div></div>

      <div class="action-grid" role="group" aria-label="AI 处理方式"><button v-for="item in actions" :key="item.id" :class="{ active: action === item.id, 'format-action': item.id === 'format' }" type="button" :aria-pressed="action === item.id" @click="action = item.id; output = ''; layoutResult = undefined; generatedImage = undefined; errorMessage = ''"><component :is="item.icon" class="icon" /><span><strong>{{ item.name }}</strong><small>{{ item.description }}</small></span></button></div>
      <label class="field instruction-field">{{ action === 'cover' ? '封面主题' : action === 'vision' ? '理解任务' : '补充要求' }} <span>{{ action === 'cover' ? '必填' : '选填' }}</span><textarea v-model="instruction" class="textarea" rows="2" maxlength="300" :placeholder="action === 'cover' ? '例如：2027 新年企划，紫色与金色，留出上方标题区域' : action === 'vision' ? '例如：生成 60 字以内的替代文本和一句图注' : '例如：语气轻松一点，保留三个核心卖点，使用品牌紫'"></textarea></label>
      <div v-if="action === 'cover'" class="multimodal-grid"><label class="field">画面风格<select v-model="coverStyle"><option>现代编辑设计</option><option>极简摄影</option><option>东方新年</option><option>几何抽象</option><option>品牌科技</option></select></label><label class="field">封面比例<select v-model="coverRatio"><option value="900:383">公众号头图 · 900:383</option><option value="1:1">方形 · 1:1</option><option value="3:4">竖版 · 3:4</option></select></label></div>
      <template v-if="action === 'vision'"><label class="field vision-picker">素材图片<select v-model="visionAssetId" aria-label="选择要理解的图片"><option value="" disabled>请选择图片</option><option v-for="asset in assets" :key="asset.id" :value="asset.id">{{ asset.name }}</option></select></label><div class="vision-tasks"><button v-for="task in ['生成替代文本和图注', '总结图片适合表达的正文重点', '给出这张图片的排版建议']" :key="task" type="button" @click="instruction = task">{{ task }}</button></div><img v-if="selectedVisionAsset" class="vision-preview" :src="selectedVisionAsset.src" :alt="selectedVisionAsset.name" /><p v-if="!assets.length" class="kimi-error">素材中心还没有图片，请先上传图片或创作封面。</p></template>
      <label class="spend-confirm"><input v-model="confirmed" type="checkbox" />我确认本次调用 {{ selectedProvider.name }}，并了解可能产生模型费用</label>
      <button v-if="!busy" class="button button-primary run-button" type="button" :disabled="!confirmed" @click="run"><WandSparkles class="icon" />开始{{ actionLabel }}</button>
      <button v-else class="button stop-button run-button" type="button" @click="stop"><Square class="icon" />停止生成</button>
      <p v-if="busy" class="generating-note"><LoaderCircle class="icon spinning" />{{ action === 'format' ? '正在生成受约束的组件 JSON…' : '正在实时生成…' }}</p>
      <p v-if="actualModel" class="actual-model">实际路由：{{ actualModel }}</p>
      <p v-if="usage?.totalTokens" class="actual-model">本次模型用量：{{ usage.totalTokens }} tokens（输入 {{ usage.promptTokens ?? 0 }} / 输出 {{ usage.completionTokens ?? 0 }}）</p>
      <p v-if="errorMessage" class="kimi-error" role="alert">{{ errorMessage }}</p>

      <section v-if="layoutResult" class="layout-result" aria-label="AI 排版预览">
        <div class="layout-summary"><Check /><div><strong>排版方案已通过结构与安全校验</strong><p>{{ layoutResult.summary }}</p></div></div>
        <h3 v-if="layoutResult.article.title" class="layout-preview-title">{{ layoutResult.article.title }}</h3>
        <div class="layout-preview" v-html="layoutPreview"></div>
        <button class="button button-primary run-button" type="button" @click="applyLayout"><LayoutTemplate class="icon" />确认应用排版（自动保存当前版本）</button>
      </section>
      <template v-else>
        <section v-if="generatedImage" class="cover-result" aria-label="AI 封面预览"><div class="layout-summary"><Check /><div><strong>封面已生成，尚未写入素材库</strong><p>预览确认后才会保存并插入文章；标题可在编辑器中另行排版。</p></div></div><img :src="generatedImage.src" alt="AI 生成的封面预览" /><button class="button button-primary run-button" type="button" @click="saveCover"><Images class="icon" />保存到素材中心并插入正文</button></section>
        <section v-if="output || (busy && action !== 'cover')" class="result-panel" aria-label="AI 生成结果"><div class="result-heading"><span>{{ busy ? '实时生成中' : '生成结果' }}</span><button v-if="output && !busy" class="icon-button" type="button" aria-label="复制生成结果" @click="copyOutput"><Check v-if="copied" class="icon" /><Clipboard v-else class="icon" /></button></div><div class="result-text" aria-live="polite" :aria-busy="busy">{{ action === 'format' && busy ? '正在生成排版结构，完成后会显示真实预览。' : output }}<span v-if="busy" class="stream-cursor"></span></div></section>
        <div v-if="output && !busy" class="result-actions"><button v-if="action === 'titles'" class="button button-primary" type="button" @click="useFirstTitle"><Check class="icon" />使用第一个标题</button><template v-else-if="action !== 'format'"><button class="button button-primary" type="button" @click="emit('insert', output, false)"><ArrowDownToLine class="icon" />插入正文</button><button v-if="hasSelection" class="button" type="button" @click="emit('insert', output, true)">替换选中文字</button></template></div>
      </template>
      <p class="privacy-note">AI 生成内容仅供参考，发布前请核对事实、数据和表达。远程服务只收到本次任务所需正文；Key 由本机保险库保管，不进入草稿、导出文件或浏览器持久存储。</p>
    </div>
  </dialog>
</template>

<style scoped>
.kimi-dialog { inline-size: 680px; }
.kimi-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 20px 24px; border-block-end: 1px solid var(--border); }
.kimi-heading { display: flex; align-items: center; gap: 12px; }
.kimi-logo { display: grid; place-items: center; inline-size: 38px; block-size: 38px; border-radius: 12px 5px 12px 5px; background: var(--primary); color: white; }
.kimi-heading h2 { margin: 0; font-size: 18px; }
.kimi-heading p { margin: 5px 0 0; color: var(--text-soft); font-size: 11px; }
.kimi-body { max-block-size: calc(100dvh - 130px); padding: 20px 24px 24px; overflow-y: auto; }
.provider-toolbar { display: grid; grid-template-columns: 1fr auto auto; align-items: end; gap: 7px; }
.provider-toolbar > .icon-button { block-size: 36px; }
.model-toolbar { display: flex; align-items: end; gap: 12px; margin-block: 10px 14px; }
.model-toolbar .field { flex: 1; }
.usage-chip { margin-block-end: 9px; color: var(--text-faint); font-size: 10px; white-space: nowrap; }
.local-kimi-info { display: flex; align-items: flex-start; gap: 10px; margin-block-end: 15px; padding: 12px; border: 1px solid #d8eee5; border-radius: 9px; background: #f2faf6; }
.local-dot { flex: 0 0 auto; inline-size: 8px; block-size: 8px; margin-block-start: 5px; border-radius: 50%; background: var(--success); }
.local-kimi-info strong { font-size: 12px; }
.local-kimi-info p { margin: 4px 0 0; color: var(--text-soft); font-size: 10px; line-height: 1.6; }
.api-settings { margin-block-end: 15px; padding: 12px 13px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface-soft); }
.api-settings summary { display: flex; align-items: center; justify-content: space-between; cursor: pointer; }
.api-settings summary > span:first-child { display: grid; gap: 3px; }
.api-settings strong { font-size: 12px; }
.api-settings small { color: var(--text-soft); font-size: 10px; }
.settings-status { color: var(--primary); font-size: 11px; }
.settings-form { display: grid; gap: 11px; margin-block-start: 14px; }
.settings-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.key-input { position: relative; }
.key-input input { padding-inline-end: 34px; }
.key-input svg { position: absolute; inset-inline-end: 10px; inset-block-start: 10px; inline-size: 15px; color: var(--text-faint); }
.check-field { display: flex; align-items: flex-start; gap: 7px; color: var(--text-soft); font-size: 10px; line-height: 1.6; }
.check-field input { flex: 0 0 auto; margin-block-start: 2px; accent-color: var(--primary); }
.json-check { align-self: end; min-block-size: 36px; align-items: center; }
.private-check { padding: 8px; border-radius: 7px; background: #fff6e5; color: #8b671f; }
.settings-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.settings-actions .button { font-size: 11px; }
.danger-action { color: var(--danger); }
.settings-message { margin: 0; color: var(--text-soft); font-size: 10px; line-height: 1.6; }
.action-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.action-grid button { display: flex; align-items: center; gap: 9px; padding: 10px; border: 1px solid var(--border); border-radius: 9px; background: white; text-align: start; }
.action-grid button.active { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); }
.action-grid button > span { display: grid; gap: 2px; }
.action-grid strong { font-size: 12px; }
.action-grid small { color: var(--text-soft); font-size: 10px; }
.action-grid .format-action { border-style: dashed; }
.instruction-field { margin-block-start: 16px; }
.instruction-field > span { float: inline-end; color: var(--text-faint); }
.spend-confirm { display: flex; align-items: flex-start; gap: 7px; margin-block-start: 13px; padding: 10px; border-radius: 8px; background: var(--surface-soft); color: var(--text-soft); font-size: 10px; line-height: 1.6; }
.spend-confirm input { flex: 0 0 auto; margin-block-start: 2px; accent-color: var(--primary); }
.run-button { inline-size: 100%; margin-block-start: 10px; }
.stop-button { background: #312a3a; color: white; }
.generating-note, .actual-model { display: flex; align-items: center; justify-content: center; gap: 6px; margin: 9px 0 0; color: var(--text-soft); font-size: 10px; }
.actual-model { color: var(--primary); }
.kimi-error { margin: 12px 0 0; padding: 10px; border-radius: 8px; background: #fff0f1; color: var(--danger); font-size: 12px; line-height: 1.6; }
.result-panel { margin-block-start: 16px; border: 1px solid var(--border); border-radius: 10px; }
.result-heading { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border-block-end: 1px solid var(--border); color: var(--text-soft); font-size: 11px; }
.result-text { min-block-size: 100px; max-block-size: 280px; padding: 14px; overflow-y: auto; white-space: pre-wrap; font-size: 13px; line-height: 1.8; }
.stream-cursor { display: inline-block; inline-size: 6px; block-size: 15px; margin-inline-start: 3px; background: var(--primary); vertical-align: -2px; animation: blink .8s infinite; }
.result-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-block-start: 12px; }
.layout-result { margin-block-start: 16px; }
.layout-summary { display: flex; align-items: flex-start; gap: 9px; padding: 12px; border-radius: 9px; background: #eef8f2; color: #176b56; }
.layout-summary > svg { flex: 0 0 18px; inline-size: 18px; }
.layout-summary strong { font-size: 12px; }
.layout-summary p { margin: 4px 0 0; font-size: 10px; line-height: 1.6; }
.layout-preview-title { margin: 16px 14px 0; font-size: 19px; line-height: 1.45; }
.layout-preview { max-block-size: 420px; margin-block-start: 10px; padding: 14px; overflow: auto; border: 1px solid var(--border); border-radius: 10px; background: white; }
.capability-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; align-self: end; min-block-size: 36px; }
.multimodal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-block-start: 12px; }
.vision-picker { margin-block-start: 12px; }
.vision-tasks { display: flex; flex-wrap: wrap; gap: 6px; margin-block-start: 9px; }
.vision-tasks button { padding: 5px 8px; border: 1px solid var(--border); border-radius: 6px; background: white; color: var(--text-soft); font-size: 10px; }
.vision-preview { inline-size: 100%; max-block-size: 180px; margin-block-start: 10px; border-radius: 9px; object-fit: contain; background: var(--surface-soft); }
.cover-result { margin-block-start: 16px; }
.cover-result > img { inline-size: 100%; max-block-size: 360px; margin-block-start: 12px; border-radius: 10px; object-fit: contain; background: var(--surface-soft); }
.privacy-note { margin: 15px 0 0; color: var(--text-faint); font-size: 10px; line-height: 1.6; }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
@keyframes blink { 50% { opacity: 0; } }
@media (max-width: 520px) { .action-grid { grid-template-columns: repeat(2, 1fr); } .kimi-header, .kimi-body { padding-inline: 16px; } .settings-fields { grid-template-columns: 1fr; } .model-toolbar { align-items: center; } }
@media (prefers-reduced-motion: reduce) { .spinning, .stream-cursor { animation: none; } }
</style>
