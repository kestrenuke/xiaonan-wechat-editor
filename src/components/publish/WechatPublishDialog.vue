<script setup lang="ts">
import { ref } from 'vue'
import { Check, Cloud, FileText, LoaderCircle, RefreshCw, ShieldCheck, X, Send, ImagePlus, Trash2, Pencil } from '@lucide/vue'
import { closeOnBackdrop, openModal } from '../../composables/useModalDialog'
import { configureWechat, getWechatStatus, listWechatDrafts, testWechatConnection, createWechatDraft, updateWechatDraft, deleteWechatDraft, listWechatMaterials, deleteWechatMaterial, type WechatDraft, type WechatMaterial } from '../../services/wechatService'

const props = defineProps<{ articleTitle: string; html: string; plainText: string }>()

const dialog = ref<HTMLDialogElement>()
const appId = ref('')
const appSecret = ref('')
const configured = ref(false)
const connected = ref(false)
const busy = ref(false)
const errorMessage = ref('')
const statusMessage = ref('')
const drafts = ref<WechatDraft[]>([])
const total = ref(0)
const title = ref('')
const author = ref('')
const digest = ref('')
const sourceUrl = ref('')
const cover = ref('')
const needOpenComment = ref(false)
const onlyFansCanComment = ref(false)
const publishBusy = ref(false)
const publishSuccess = ref('')
const managementBusy = ref('')
const materials = ref<WechatMaterial[]>([])
const materialTotal = ref(0)
const pageSize = 10
const draftOffset = ref(0)
const materialOffset = ref(0)

async function open() {
  errorMessage.value = ''
  statusMessage.value = ''
  title.value = props.articleTitle.slice(0, 32)
  digest.value = props.plainText.replace(/\s+/g, ' ').slice(0, 120)
  publishSuccess.value = ''
  cover.value = ''
  openModal(dialog.value)
  try {
    const status = await getWechatStatus()
    configured.value = status.configured
    appId.value = status.appId
    if (status.configured) await loadDrafts()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '无法读取本地公众号配置' }
}
async function connect() {
  busy.value = true
  errorMessage.value = ''
  statusMessage.value = ''
  try {
    if (appId.value.trim() || !configured.value) await configureWechat(appId.value, appSecret.value)
    appSecret.value = ''
    configured.value = true
    await testWechatConnection()
    connected.value = true
    statusMessage.value = '公众号连接成功，AccessToken 已在本地安全缓存。'
    await loadDrafts()
    await loadMaterials()
  } catch (error) {
    connected.value = false
    errorMessage.value = error instanceof Error ? error.message : '公众号连接失败'
  } finally { busy.value = false }
}
async function loadDrafts(offset = 0) {
  errorMessage.value = ''
  try {
    const data = await listWechatDrafts(offset, pageSize)
    drafts.value = data.item ?? []
    total.value = data.total_count ?? drafts.value.length
    draftOffset.value = offset
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '草稿查询失败' }
}
function readCover(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    errorMessage.value = '封面仅支持 PNG/JPEG，且不能超过 10MB'
    return
  }
  const reader = new FileReader()
  reader.onload = () => { cover.value = String(reader.result); errorMessage.value = '' }
  reader.onerror = () => { errorMessage.value = '封面读取失败，请重新选择' }
  reader.readAsDataURL(file)
}
async function createDraft() {
  publishBusy.value = true
  publishSuccess.value = ''
  errorMessage.value = ''
  try {
    const result = await createWechatDraft({ title: title.value, author: author.value, digest: digest.value, contentSourceUrl: sourceUrl.value, content: props.html, cover: cover.value, needOpenComment: needOpenComment.value, onlyFansCanComment: onlyFansCanComment.value })
    publishSuccess.value = `草稿创建成功，MediaID：${result.media_id || '已返回'}`
    await loadDrafts()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '草稿创建失败' }
  finally { publishBusy.value = false }
}
async function loadMaterials(offset = 0) {
  try {
    const data = await listWechatMaterials(offset, pageSize)
    materials.value = data.item ?? []
    materialTotal.value = data.total_count ?? materials.value.length
    materialOffset.value = offset
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '素材查询失败' }
}
async function deleteMaterial(material: WechatMaterial) {
  if (!window.confirm(`确定永久删除图片素材“${material.name}”吗？已被文章引用的素材可能受影响。`)) return
  managementBusy.value = material.media_id
  errorMessage.value = ''
  try {
    await deleteWechatMaterial(material.media_id)
    statusMessage.value = '图片素材已删除。'
    await loadMaterials()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '素材删除失败' }
  finally { managementBusy.value = '' }
}
async function updateDraft(draft: WechatDraft) {
  const name = draftTitle(draft)
  if (!window.confirm(`确定用当前文章覆盖“${name}”吗？此操作会修改公众号草稿。`)) return
  managementBusy.value = draft.media_id
  errorMessage.value = ''
  try {
    await updateWechatDraft({ title: title.value, author: author.value, digest: digest.value, contentSourceUrl: sourceUrl.value, content: props.html, cover: cover.value, thumbMediaId: draft.content?.news_item?.[0]?.thumb_media_id || '', needOpenComment: needOpenComment.value, onlyFansCanComment: onlyFansCanComment.value, mediaId: draft.media_id })
    statusMessage.value = `“${name}”已更新。`
    await loadDrafts()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '草稿更新失败' }
  finally { managementBusy.value = '' }
}
async function deleteDraft(draft: WechatDraft) {
  const name = draftTitle(draft)
  if (!window.confirm(`确定永久删除“${name}”吗？删除后无法通过编辑器恢复。`)) return
  managementBusy.value = draft.media_id
  errorMessage.value = ''
  try {
    await deleteWechatDraft(draft.media_id)
    statusMessage.value = `“${name}”已删除。`
    await loadDrafts()
  } catch (error) { errorMessage.value = error instanceof Error ? error.message : '草稿删除失败' }
  finally { managementBusy.value = '' }
}
function draftTitle(draft: WechatDraft) { return draft.content?.news_item?.[0]?.title || '无标题草稿' }
function formatTime(timestamp?: number) { return timestamp ? new Date(timestamp * 1000).toLocaleString('zh-CN') : '时间未知' }
defineExpose({ open })
</script>

<template>
  <dialog ref="dialog" class="wechat-dialog" closedby="any" aria-labelledby="wechat-title" @click="closeOnBackdrop($event, dialog!)">
    <div class="wechat-header"><div><h2 id="wechat-title">公众号连接</h2><p>通过本地服务端调用微信官方接口</p></div><button class="icon-button" type="button" aria-label="关闭公众号连接" @click="dialog?.close()"><X class="icon" /></button></div>
    <div class="wechat-body">
      <div class="security-note"><ShieldCheck class="icon" /><p>AppSecret 仅保存在当前本地服务内存中，重启服务即清除，不写入浏览器存储、草稿或日志。本地接口具有独立访问令牌；微信要求将本机公网 IP 加入公众号 IP 白名单。</p></div>
      <form class="credential-form" method="post" aria-labelledby="wechat-title" @submit.prevent="connect">
        <label for="wechat-appid">AppID <span aria-hidden="true">*</span></label>
        <input id="wechat-appid" v-model="appId" class="input" name="appId" type="text" required pattern="wx[a-zA-Z0-9]{16}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="wx1234567890abcdef" />
        <label for="wechat-secret">AppSecret <span v-if="!configured" aria-hidden="true">*</span></label>
        <input id="wechat-secret" v-model="appSecret" class="input" name="appSecret" type="password" :required="!configured" autocomplete="off" placeholder="已配置时可留空" />
        <button class="button button-primary connect-button" type="submit" :disabled="busy"><LoaderCircle v-if="busy" class="icon spinning" /><Cloud v-else class="icon" />{{ busy ? '正在连接…' : '保存并测试连接' }}</button>
      </form>
      <p v-if="errorMessage" class="wechat-error" role="alert">{{ errorMessage }}</p>
      <p v-if="statusMessage" class="wechat-success" role="status"><Check class="icon" />{{ statusMessage }}</p>
      <section v-if="connected" class="publish-section"><div class="section-heading"><h3>发布当前文章为草稿</h3><p>正文图片将自动上传到微信并替换为微信 URL。</p></div><form class="publish-form" method="post" aria-label="新增公众号草稿" @submit.prevent="createDraft"><label for="draft-title">标题（32 字以内）</label><input id="draft-title" v-model="title" class="input" name="title" required maxlength="32" /><div class="form-row"><div><label for="draft-author">作者</label><input id="draft-author" v-model="author" class="input" name="author" maxlength="16" /></div><div><label for="draft-source">原文链接</label><input id="draft-source" v-model="sourceUrl" class="input" name="contentSourceUrl" type="url" placeholder="https://（选填）" /></div></div><label for="draft-digest">摘要（120 字以内）</label><textarea id="draft-digest" v-model="digest" class="textarea" name="digest" rows="2" maxlength="120"></textarea><label class="cover-picker" for="draft-cover"><input id="draft-cover" class="sr-only" type="file" name="cover" accept="image/png,image/jpeg" required @change="readCover" /><span v-if="cover" class="cover-preview"><img :src="cover" alt="公众号封面预览" /></span><span v-else class="cover-placeholder"><ImagePlus class="icon" />选择封面图片（PNG/JPEG）</span></label><label class="checkbox-field"><input v-model="needOpenComment" type="checkbox" name="needOpenComment" />开启评论</label><label class="checkbox-field"><input v-model="onlyFansCanComment" type="checkbox" name="onlyFansCanComment" :disabled="!needOpenComment" />仅粉丝可评论</label><button class="button button-primary" type="submit" :disabled="publishBusy"><LoaderCircle v-if="publishBusy" class="icon spinning" /><Send v-else class="icon" />{{ publishBusy ? '正在逐张上传并创建…' : '上传到公众号草稿箱' }}</button></form><p v-if="publishSuccess" class="wechat-success" role="status"><Check class="icon" />{{ publishSuccess }}</p></section>
      <section v-if="configured" class="draft-section">
        <div class="draft-heading"><div><h3>公众号草稿</h3><p>共 {{ total }} 篇 · 第 {{ Math.floor(draftOffset / pageSize) + 1 }} / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</p></div><button class="icon-button" type="button" aria-label="刷新草稿列表" @click="loadDrafts(draftOffset)"><RefreshCw class="icon" /></button></div>
        <div v-if="drafts.length" class="draft-list"><article v-for="draft in drafts" :key="draft.media_id"><FileText class="icon" /><div class="draft-info"><strong>{{ draftTitle(draft) }}</strong><span>{{ formatTime(draft.update_time || draft.content?.news_item?.[0]?.update_time) }}</span></div><div v-if="connected" class="draft-actions"><button class="icon-button" type="button" :aria-label="`用当前文章覆盖${draftTitle(draft)}`" :disabled="managementBusy === draft.media_id" @click="updateDraft(draft)"><Pencil class="icon" /></button><button class="icon-button delete-draft" type="button" :aria-label="`删除${draftTitle(draft)}`" :disabled="managementBusy === draft.media_id" @click="deleteDraft(draft)"><Trash2 class="icon" /></button></div></article></div>
        <p v-else class="empty-drafts">暂未查询到草稿。连接成功后可在这里管理公众号内容。</p>
        <div v-if="total > pageSize" class="pagination"><button class="button" type="button" :disabled="draftOffset === 0" @click="loadDrafts(Math.max(0, draftOffset - pageSize))">上一页</button><button class="button" type="button" :disabled="draftOffset + pageSize >= total" @click="loadDrafts(draftOffset + pageSize)">下一页</button></div>
      </section>
      <section v-if="connected" class="draft-section">
        <div class="draft-heading"><div><h3>永久图片素材</h3><p>共 {{ materialTotal }} 项 · 第 {{ Math.floor(materialOffset / pageSize) + 1 }} / {{ Math.max(1, Math.ceil(materialTotal / pageSize)) }} 页</p></div><button class="icon-button" type="button" aria-label="刷新素材列表" @click="loadMaterials(materialOffset)"><RefreshCw class="icon" /></button></div>
        <div v-if="materials.length" class="material-list"><article v-for="material in materials" :key="material.media_id"><img :src="material.url" :alt="material.name" loading="lazy" referrerpolicy="no-referrer" /><div class="draft-info"><strong>{{ material.name }}</strong><span>{{ formatTime(material.update_time) }}</span></div><button class="icon-button delete-draft" type="button" :aria-label="`删除素材${material.name}`" :disabled="managementBusy === material.media_id" @click="deleteMaterial(material)"><Trash2 class="icon" /></button></article></div>
        <p v-else class="empty-drafts">暂未查询到永久图片素材。</p>
        <div v-if="materialTotal > pageSize" class="pagination"><button class="button" type="button" :disabled="materialOffset === 0" @click="loadMaterials(Math.max(0, materialOffset - pageSize))">上一页</button><button class="button" type="button" :disabled="materialOffset + pageSize >= materialTotal" @click="loadMaterials(materialOffset + pageSize)">下一页</button></div>
      </section>
    </div>
  </dialog>
</template>

<style scoped>
.wechat-dialog { inline-size: 560px; }
.wechat-header { display: flex; align-items: flex-start; justify-content: space-between; padding: 20px 24px; border-block-end: 1px solid var(--border); }
.wechat-header h2 { margin: 0; font-size: 19px; }
.wechat-header p { margin: 5px 0 0; color: var(--text-soft); font-size: 11px; }
.wechat-body { max-block-size: calc(100dvh - 130px); padding: 20px 24px 24px; overflow-y: auto; }
.security-note { display: flex; align-items: flex-start; gap: 9px; padding: 11px; border-radius: 9px; background: #f0f8f4; color: #39715a; }
.security-note .icon { margin-block-start: 2px; }
.security-note p { margin: 0; font-size: 11px; line-height: 1.7; }
.credential-form { display: grid; gap: 8px; margin-block-start: 18px; }
.credential-form label { margin-block-start: 6px; color: var(--text-soft); font-size: 12px; }
.connect-button { margin-block-start: 9px; }
.wechat-error { padding: 10px; border-radius: 8px; background: #fff0f1; color: var(--danger); font-size: 12px; line-height: 1.6; }
.wechat-success { display: flex; align-items: center; gap: 7px; color: var(--success); font-size: 12px; }
.draft-section { margin-block-start: 24px; padding-block-start: 18px; border-block-start: 1px solid var(--border); }
.publish-section { margin-block-start: 24px; padding-block-start: 18px; border-block-start: 1px solid var(--border); }
.section-heading h3 { margin: 0; font-size: 14px; }
.section-heading p { margin: 4px 0 0; color: var(--text-soft); font-size: 11px; }
.publish-form { display: grid; gap: 9px; margin-block-start: 14px; }
.publish-form label { color: var(--text-soft); font-size: 11px; }
.form-row { display: grid; grid-template-columns: 1fr 1.5fr; gap: 10px; }
.form-row > div { display: grid; gap: 7px; }
.cover-picker { display: grid; cursor: pointer; }
.cover-preview, .cover-placeholder { display: grid; place-items: center; min-block-size: 120px; border: 1px dashed var(--border-strong); border-radius: 9px; background: var(--surface-soft); overflow: hidden; }
.cover-preview img { inline-size: 100%; max-block-size: 180px; object-fit: cover; }
.cover-placeholder { gap: 8px; color: var(--text-soft); }
.checkbox-field { display: flex; align-items: center; gap: 7px; min-block-size: 28px; }
.checkbox-field input { accent-color: var(--primary); }
.draft-heading { display: flex; align-items: center; justify-content: space-between; }
.draft-heading h3 { margin: 0; font-size: 14px; }
.draft-heading p { margin: 4px 0 0; color: var(--text-soft); font-size: 11px; }
.draft-list { display: grid; gap: 7px; margin-block-start: 12px; }
.draft-list article { display: flex; align-items: center; gap: 10px; padding: 11px; border: 1px solid var(--border); border-radius: 8px; }
.draft-list article > .icon { color: var(--primary); }
.draft-list article .draft-info { display: grid; flex: 1; gap: 4px; min-inline-size: 0; }
.draft-actions { display: flex; gap: 3px; }
.delete-draft:hover { background: #fff0f1; color: var(--danger); }
.draft-list strong { font-size: 12px; }
.draft-list span, .empty-drafts { color: var(--text-soft); font-size: 10px; }
.material-list { display: grid; gap: 7px; margin-block-start: 12px; }
.material-list article { display: flex; align-items: center; gap: 10px; padding: 9px; border: 1px solid var(--border); border-radius: 8px; }
.material-list img { inline-size: 54px; block-size: 54px; flex: 0 0 auto; border-radius: 6px; object-fit: cover; background: var(--surface-soft); }
.pagination { display: flex; justify-content: center; gap: 8px; margin-block-start: 12px; }
.pagination .button { min-block-size: 30px; padding: 4px 12px; font-size: 11px; }
@media (max-width: 520px) { .wechat-header, .wechat-body { padding-inline: 16px; } .form-row { grid-template-columns: 1fr; } }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
</style>
