export type AiAction = 'polish' | 'continue' | 'expand' | 'shorten' | 'titles' | 'outline' | 'format' | 'cover' | 'vision'
export type AiProtocol = 'openai-compatible' | 'kimi-code'
export type AiCapability = 'text' | 'json' | 'vision' | 'image'
export type AiCoverRatio = '900:383' | '1:1' | '3:4'
export type AiSpeed = 'fast' | 'balanced' | 'reasoning'
export type AiCost = 'low' | 'medium' | 'high'

export interface AiModelProfile {
  id: string
  name: string
  capabilities: AiCapability[]
  contextSize: number
  speed: AiSpeed
  cost: AiCost
}

export interface AiProviderConfig {
  id: string
  presetId: string
  name: string
  protocol: AiProtocol
  baseUrl: string
  models: AiModelProfile[]
  dailyRequestLimit: number
  allowPrivateNetwork: boolean
}

export interface AiRequest {
  action: AiAction
  instruction: string
  context: string
  title: string
  model: string
  provider: AiProviderConfig
  confirmSpend: boolean
  image?: string
  coverRatio?: AiCoverRatio
  coverStyle?: string
}

export interface AiUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  requestsToday: number
}

export interface AiStreamEvent {
  text?: string
  error?: string
  provider?: string
  model?: string
  usage?: AiUsage
  image?: { src: string; mime: 'image/png' | 'image/jpeg' | 'image/webp' }
  done?: boolean
}

export type AiRunner = (request: AiRequest, onChunk: (text: string) => void, options?: { signal?: AbortSignal; onMeta?: (event: AiStreamEvent) => void }) => Promise<void>
export type KimiAction = Exclude<AiAction, 'format' | 'cover' | 'vision'>
