import type { AiUsage } from '../../src/types/ai.ts'

interface UsageRecord { requests: number; promptTokens: number; completionTokens: number }
const day = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export class AiUsageGuard {
  private records = new Map<string, UsageRecord>()
  private key(providerId: string) { return `${day()}:${providerId}` }
  begin(providerId: string, limit: number) {
    const key = this.key(providerId)
    const record = this.records.get(key) ?? { requests: 0, promptTokens: 0, completionTokens: 0 }
    if (record.requests >= limit) throw new Error(`已达到这个模型服务今天设置的 ${limit} 次请求上限`)
    record.requests += 1
    this.records.set(key, record)
    return record.requests
  }
  complete(providerId: string, usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }): AiUsage {
    const record = this.records.get(this.key(providerId)) ?? { requests: 0, promptTokens: 0, completionTokens: 0 }
    record.promptTokens += Math.max(0, Math.round(usage?.prompt_tokens ?? 0))
    record.completionTokens += Math.max(0, Math.round(usage?.completion_tokens ?? 0))
    this.records.set(this.key(providerId), record)
    return { promptTokens: record.promptTokens, completionTokens: record.completionTokens, totalTokens: record.promptTokens + record.completionTokens, requestsToday: record.requests }
  }
  status(providerId: string): AiUsage {
    const record = this.records.get(this.key(providerId)) ?? { requests: 0, promptTokens: 0, completionTokens: 0 }
    return { promptTokens: record.promptTokens, completionTokens: record.completionTokens, totalTokens: record.promptTokens + record.completionTokens, requestsToday: record.requests }
  }
}

export const aiUsageGuard = new AiUsageGuard()
