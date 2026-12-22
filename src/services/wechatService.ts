import { fetchLocalApi, localApiHeaders } from './localApi'

export interface WechatDraft {
  media_id: string
  update_time: number
  content?: { news_item?: { title?: string; author?: string; update_time?: number; thumb_media_id?: string }[] }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchLocalApi(`/api/wechat${path}`, init)
  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json')
    ? await response.json() as T & { error?: string }
    : { error: '本地服务未就绪，请使用 npm run dev 或 npm start 启动完整编辑器' } as T & { error?: string }
  if (!response.ok || data.error) throw new Error(data.error || `公众号接口请求失败（${response.status}）`)
  return data
}

export function getWechatStatus() {
  return request<{ configured: boolean; appId: string }>('/status')
}

export function configureWechat(appId: string, appSecret: string) {
  return request<{ configured: boolean; appId: string }>('/config', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appId, appSecret }),
  })
}

export function testWechatConnection() {
  return request<{ connected: boolean }>('/test', { method: 'POST', headers: localApiHeaders() })
}

export interface CreateDraftInput {
  title: string
  author: string
  digest: string
  contentSourceUrl: string
  content: string
  cover: string
  needOpenComment: boolean
  onlyFansCanComment: boolean
}

export function createWechatDraft(input: CreateDraftInput) {
  return request<{ media_id?: string }>('/drafts/add', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  })
}

export function updateWechatDraft(input: CreateDraftInput & { mediaId: string; thumbMediaId: string }) {
  return request<{ errcode?: number }>('/drafts/update', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  })
}

export function deleteWechatDraft(mediaId: string) {
  return request<{ errcode?: number }>('/drafts/delete', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mediaId }),
  })
}

export interface WechatMaterial {
  media_id: string
  name: string
  url: string
  update_time: number
}

export function listWechatMaterials(offset = 0, count = 10) {
  return request<{ total_count?: number; item_count?: number; item?: WechatMaterial[] }>('/materials', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offset, count }),
  })
}

export function deleteWechatMaterial(mediaId: string) {
  return request<{ errcode?: number }>('/materials/delete', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mediaId }),
  })
}

export function listWechatDrafts(offset = 0, count = 10) {
  return request<{ total_count?: number; item_count?: number; item?: WechatDraft[] }>('/drafts', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ offset, count }),
  })
}
