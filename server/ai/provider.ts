import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { AiAction, AiCapability, AiCost, AiModelProfile, AiProviderConfig, AiSpeed } from '../../src/types/ai.ts'

const capabilities = new Set<AiCapability>(['text', 'json', 'vision', 'image'])
const speeds = new Set<AiSpeed>(['fast', 'balanced', 'reasoning'])
const costs = new Set<AiCost>(['low', 'medium', 'high'])
const text = (value: unknown, fallback: string, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit) || fallback
const number = (value: unknown, fallback: number, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback

export function sanitizeProviderConfig(value: unknown): AiProviderConfig {
  if (!value || typeof value !== 'object') throw new Error('模型服务配置无效')
  const input = value as Partial<AiProviderConfig>
  const id = text(input.id, '', 80)
  if (!/^[a-z0-9_-]{1,80}$/i.test(id)) throw new Error('模型服务标识无效')
  if (input.protocol !== 'openai-compatible') throw new Error('这个服务不是 OpenAI 兼容协议')
  const models = Array.isArray(input.models) ? input.models.slice(0, 30).map((model): AiModelProfile => {
    const modelId = text(model?.id, '', 160)
    if (!modelId || /[\r\n]/.test(modelId)) throw new Error('模型 ID 无效')
    const modelCapabilities: AiCapability[] = Array.isArray(model?.capabilities) ? model.capabilities.filter((item): item is AiCapability => capabilities.has(item)) : ['text']
    return {
      id: modelId,
      name: text(model?.name, modelId, 100),
      capabilities: [...new Set<AiCapability>(['text' as AiCapability, ...modelCapabilities])],
      contextSize: number(model?.contextSize, 128_000, 1000, 2_000_000),
      speed: speeds.has(model?.speed as AiSpeed) ? model!.speed : 'balanced',
      cost: costs.has(model?.cost as AiCost) ? model!.cost : 'medium',
    }
  }) : []
  if (!models.length) throw new Error('请至少配置一个模型')
  return {
    id,
    presetId: text(input.presetId, 'custom', 50),
    name: text(input.name, '自定义模型服务', 80),
    protocol: 'openai-compatible',
    baseUrl: text(input.baseUrl, '', 2048).replace(/\/+$/, ''),
    models,
    dailyRequestLimit: number(input.dailyRequestLimit, 20, 1, 10_000),
    allowPrivateNetwork: input.allowPrivateNetwork === true,
  }
}

function privateIp(address: string) {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '')
  if (isIP(ip) === 4) {
    const parts = ip.split('.').map(Number)
    return parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || parts[0] >= 224 ||
      (parts[0] === 169 && parts[1] === 254) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168) || (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) ||
      (parts[0] === 198 && (parts[1] === 18 || parts[1] === 19))
  }
  return ip === '::1' || ip === '::' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('::ffff:127.') || ip.startsWith('::ffff:10.') || ip.startsWith('::ffff:192.168.')
}

export async function validateRemoteUrl(config: AiProviderConfig) {
  let url: URL
  try { url = new URL(config.baseUrl) } catch { throw new Error('接口地址不是有效 URL') }
  if (url.username || url.password || url.search || url.hash) throw new Error('接口地址不能包含账号、密码、查询参数或片段')
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  const loopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
  if (url.protocol !== 'https:' && !(config.allowPrivateNetwork && loopback && url.protocol === 'http:')) throw new Error('模型接口必须使用 HTTPS；可信本机测试接口需明确开启私有网络访问')
  if (config.allowPrivateNetwork) return url
  if (loopback || hostname.endsWith('.local') || hostname === 'metadata.google.internal' || (isIP(hostname) && privateIp(hostname))) throw new Error('默认禁止访问本机、内网或云元数据地址')
  if (!isIP(hostname)) {
    const addresses = await lookup(hostname, { all: true, verbatim: true })
    if (!addresses.length || addresses.some(item => privateIp(item.address))) throw new Error('接口域名解析到受限地址，已拒绝访问')
  }
  return url
}

export function routeModel(config: AiProviderConfig, action: AiAction, requested: string): AiModelProfile {
  const capability: AiCapability = action === 'format' ? 'json' : action === 'cover' ? 'image' : action === 'vision' ? 'vision' : 'text'
  const capabilityName = capability === 'json' ? '结构化 JSON' : capability === 'image' ? '图片生成' : capability === 'vision' ? '图片理解' : '文本'
  if (requested && requested !== 'auto') {
    const selected = config.models.find(model => model.id === requested)
    if (!selected) throw new Error('所选模型不在当前服务配置中')
    if (!selected.capabilities.includes(capability)) throw new Error(`所选模型未标记为支持${capabilityName}，无法用于此任务`)
    return selected
  }
  const candidates = config.models.filter(model => model.capabilities.includes(capability))
  if (!candidates.length) throw new Error(`当前服务没有支持${capabilityName}的模型`)
  const preferReasoning = ['continue', 'expand', 'outline'].includes(action)
  return [...candidates].sort((a, b) => {
    const speed = (model: AiModelProfile) => preferReasoning ? ({ reasoning: 0, balanced: 1, fast: 2 })[model.speed] : ({ fast: 0, balanced: 1, reasoning: 2 })[model.speed]
    const cost = { low: 0, medium: 1, high: 2 }
    const aContext = a.contextSize >= 32_000 ? 0 : 5
    const bContext = b.contextSize >= 32_000 ? 0 : 5
    return speed(a) - speed(b) || cost[a.cost] - cost[b.cost] || aContext - bContext || a.id.localeCompare(b.id)
  })[0]
}
