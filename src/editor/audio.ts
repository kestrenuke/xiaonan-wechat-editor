import type { AudioConfig, AudioPlayerStyle, AudioProvider } from '../types/article'

const colorPattern = /^#[0-9a-f]{6}$/i
const httpsPattern = /^https:\/\/[^\s<>"']+$/i
const idPattern = /^[a-z0-9_+/@=-]{1,512}$/i
const text = (value: unknown, fallback: string, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit) || fallback
const optionalText = (value: unknown, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit)

export interface ParsedWechatAudio {
  provider: Exclude<AudioProvider, 'none'>
  voiceId: string
  musicId: string
  title: string
  artist: string
  durationLabel: string
}

export function createAudioConfig(patch: Partial<AudioConfig> = {}): AudioConfig {
  return normalizeAudioConfig({
    title: '把新年的第一段声音送给你',
    artist: '小南电台 · 新年特别企划',
    cover: '',
    durationLabel: '',
    previewUrl: '',
    wechatCode: '',
    voiceId: '',
    musicId: '',
    provider: 'none',
    style: 'vinyl',
    themeColor: '#7257e8',
    coverRatio: 'square',
    hint: '点击播放，听见这一章的故事',
    fallback: '当前版本以音频卡片与完整图文呈现。',
    ...patch,
  })
}

export function normalizeAudioPreviewUrl(value: unknown) {
  return typeof value === 'string' && httpsPattern.test(value.trim()) ? value.trim().slice(0, 2000) : ''
}

export function normalizeAudioCover(value: unknown) {
  if (typeof value !== 'string') return ''
  const cover = value.trim()
  if (httpsPattern.test(cover)) return cover.slice(0, 2000)
  if (/^data:image\/(?:png|jpe?g);base64,[a-z0-9+/=]+$/i.test(cover) && cover.length <= 1_500_000) return cover
  return ''
}

export function parseWechatAudioCode(value: string): ParsedWechatAudio {
  const code = value.trim()
  if (!code) throw new Error('请先粘贴公众号音频代码')
  if (code.length > 20_000) throw new Error('音频代码过长，请只粘贴音频节点')
  if (/<(?:script|iframe|object|embed|style|link|meta)\b|\son[a-z-]+\s*=|javascript:/i.test(code)) throw new Error('音频代码包含不安全内容，已拒绝导入')
  const documentNode = new DOMParser().parseFromString(code, 'text/html')
  const element = documentNode.querySelector('mpvoice,qqmusic')
  if (!element) throw new Error('未识别到 mpvoice 或 qqmusic 音频节点')
  const tag = element.tagName.toLowerCase()
  const provider = tag === 'qqmusic' ? 'qqmusic' : 'wechat'
  const voiceId = optionalText(element.getAttribute('voice_encode_fileid'), 512)
  const musicId = optionalText(element.getAttribute('musicid') || element.getAttribute('mid'), 128)
  if (provider === 'wechat' && (!voiceId || !idPattern.test(voiceId))) throw new Error('公众号音频缺少有效的 voice_encode_fileid')
  if (provider === 'qqmusic' && (!musicId || !idPattern.test(musicId))) throw new Error('QQ 音乐缺少有效的 musicid')
  return {
    provider,
    voiceId: provider === 'wechat' ? voiceId : '',
    musicId: provider === 'qqmusic' ? musicId : '',
    title: optionalText(element.getAttribute('name') || element.getAttribute('song_name'), 80),
    artist: optionalText(element.getAttribute('author') || element.getAttribute('singer'), 80),
    durationLabel: optionalText(element.getAttribute('play_length'), 20),
  }
}

export function normalizeAudioConfig(value: unknown): AudioConfig {
  const input = value && typeof value === 'object' ? value as Partial<AudioConfig> : {}
  let parsed: ParsedWechatAudio | null = null
  const wechatCode = optionalText(input.wechatCode, 20_000)
  if (wechatCode) {
    try { parsed = parseWechatAudioCode(wechatCode) } catch { parsed = null }
  }
  const directVoiceId = optionalText(input.voiceId, 512)
  const directMusicId = optionalText(input.musicId, 128)
  const voiceId = parsed?.voiceId ?? (idPattern.test(directVoiceId) ? directVoiceId : '')
  const musicId = parsed?.musicId ?? (idPattern.test(directMusicId) ? directMusicId : '')
  const provider: AudioProvider = voiceId ? 'wechat' : musicId ? 'qqmusic' : 'none'
  const style: AudioPlayerStyle = ['vinyl', 'podcast', 'radio'].includes(input.style as string) ? input.style as AudioPlayerStyle : 'vinyl'
  return {
    title: text(input.title, parsed?.title || '未命名音频', 80),
    artist: text(input.artist, parsed?.artist || '音频作者待填写', 80),
    cover: normalizeAudioCover(input.cover),
    durationLabel: text(input.durationLabel, parsed?.durationLabel || '时长待确认', 20),
    previewUrl: normalizeAudioPreviewUrl(input.previewUrl),
    wechatCode: parsed ? wechatCode : '',
    voiceId,
    musicId,
    provider,
    style,
    themeColor: typeof input.themeColor === 'string' && colorPattern.test(input.themeColor) ? input.themeColor : '#7257e8',
    coverRatio: input.coverRatio === 'wide' ? 'wide' : 'square',
    hint: text(input.hint, '点击播放，听见这一章的故事', 100),
    fallback: text(input.fallback, '当前版本以音频卡片与完整图文呈现。', 160),
  }
}

export function hasWechatAudio(config: AudioConfig) {
  return config.provider === 'wechat' ? Boolean(config.voiceId) : config.provider === 'qqmusic' ? Boolean(config.musicId) : false
}
