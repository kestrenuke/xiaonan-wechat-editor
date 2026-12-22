import type { AiModelProfile, AiProviderConfig, AiUsage } from '../types/ai'
import { fetchLocalApi, localApiHeaders } from './localApi'

const storageKey = 'xiaonan-ai-providers-v1'
const model = (id: string, speed: AiModelProfile['speed'] = 'balanced', cost: AiModelProfile['cost'] = 'medium'): AiModelProfile => ({ id, name: id, capabilities: ['text', 'json'], contextSize: 128_000, speed, cost })
export const aiProviderPresets = [
  { id: 'moonshot', name: 'Kimi / Moonshot', baseUrl: 'https://api.moonshot.cn/v1', models: [model('kimi-k2.5')] },
  { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', models: [model('deepseek-chat', 'fast', 'low'), model('deepseek-reasoner', 'reasoning', 'medium')] },
  { id: 'doubao', name: '豆包方舟', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', models: [model('doubao-seed-1-6-flash', 'fast', 'low')] },
  { id: 'qwen', name: '通义千问兼容接口', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: [model('qwen-plus', 'balanced', 'low')] },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', models: [model('gpt-4.1-mini', 'fast', 'low')] },
  { id: 'custom', name: '自定义 OpenAI 兼容服务', baseUrl: '', models: [model('chat-model')] },
]

export function localKimiProvider(): AiProviderConfig {
  return { id: 'kimi-code', presetId: 'kimi-code', name: '本机 Kimi Code', protocol: 'kimi-code', baseUrl: '', models: [{ id: 'kimi-code', name: '本机写作代理', capabilities: ['text'], contextSize: 128_000, speed: 'balanced', cost: 'medium' }], dailyRequestLimit: 20, allowPrivateNetwork: false }
}

function normalizeProvider(value: unknown): AiProviderConfig | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Partial<AiProviderConfig>
  if (typeof input.id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(input.id) || input.protocol !== 'openai-compatible') return null
  const models = Array.isArray(input.models) ? input.models.slice(0, 30).filter(item => typeof item?.id === 'string' && item.id.trim()).map(item => ({
    id: item.id.trim().slice(0, 160),
    name: typeof item.name === 'string' ? item.name.slice(0, 100) : item.id,
    capabilities: Array.isArray(item.capabilities) ? item.capabilities.filter(capability => ['text', 'json', 'vision', 'image'].includes(capability)) : ['text'],
    contextSize: typeof item.contextSize === 'number' ? item.contextSize : 128_000,
    speed: ['fast', 'balanced', 'reasoning'].includes(item.speed) ? item.speed : 'balanced',
    cost: ['low', 'medium', 'high'].includes(item.cost) ? item.cost : 'medium',
  })) as AiModelProfile[] : []
  if (!models.length) return null
  return {
    id: input.id,
    presetId: typeof input.presetId === 'string' ? input.presetId.slice(0, 50) : 'custom',
    name: typeof input.name === 'string' ? input.name.slice(0, 80) : '模型服务',
    protocol: 'openai-compatible',
    baseUrl: typeof input.baseUrl === 'string' ? input.baseUrl.trim().slice(0, 2048) : '',
    models,
    dailyRequestLimit: typeof input.dailyRequestLimit === 'number' ? Math.min(10_000, Math.max(1, Math.round(input.dailyRequestLimit))) : 20,
    allowPrivateNetwork: input.allowPrivateNetwork === true,
  }
}

export function loadAiProviders() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || '[]') as unknown
    const providers = Array.isArray(value) ? value.map(normalizeProvider).filter((item): item is AiProviderConfig => Boolean(item)) : []
    return [localKimiProvider(), ...providers.filter(provider => provider.id !== 'kimi-code')]
  } catch { return [localKimiProvider()] }
}
export function saveAiProviders(providers: AiProviderConfig[]) {
  const remote = providers.filter(provider => provider.protocol === 'openai-compatible').map(normalizeProvider).filter(Boolean)
  localStorage.setItem(storageKey, JSON.stringify(remote))
}
export function createAiProvider(presetId: string): AiProviderConfig {
  const preset = aiProviderPresets.find(item => item.id === presetId) ?? aiProviderPresets.at(-1)!
  return { id: `provider_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}`, presetId: preset.id, name: preset.name, protocol: 'openai-compatible', baseUrl: preset.baseUrl, models: structuredClone(preset.models), dailyRequestLimit: 20, allowPrivateNetwork: false }
}

async function request<T>(path: string, body: unknown): Promise<T> {
  const response = await fetchLocalApi(path, { method: 'POST', headers: localApiHeaders(), body: JSON.stringify(body) })
  const data = await response.json().catch(() => null) as T & { error?: string } | null
  if (!response.ok) throw new Error(data?.error || `AI 配置接口请求失败（${response.status}）`)
  return data as T
}
export async function saveAiKey(providerId: string, apiKey: string, persist: boolean) {
  await request('/api/ai/key/save', { providerId, apiKey, persist })
}
export async function removeAiKey(providerId: string) {
  await request('/api/ai/key/remove', { providerId })
}
export async function getAiKeyStatus(providerIds: string[]) {
  return (await request<{ status: Record<string, boolean> }>('/api/ai/key/status', { providerIds })).status
}
export async function listAiModels(provider: AiProviderConfig) {
  return (await request<{ models: AiModelProfile[] }>('/api/ai/models', { provider })).models
}
export async function getAiUsage(providerId: string) {
  return (await request<{ usage: AiUsage }>('/api/ai/usage', { providerId })).usage
}
