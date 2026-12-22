import type { JSONContent } from '@tiptap/core'
import type { SvgSceneConfig, SvgSceneDirection, SvgSceneItem, SvgSceneKind, SvgSceneLayer, SvgSceneState, SvgSceneStep } from '../types/article'
import { createAudioConfig, normalizeAudioConfig } from './audio'

const sceneKinds: SvgSceneKind[] = ['expand', 'switch', 'selector', 'swiper', 'popup', 'parallax', 'sequence', 'quiz', 'selector-expand', 'switch-expand', 'parallax-popup', 'sequence-expand', 'quiz-poster', 'unlock-media', 'countdown', 'fireworks', 'draw-line', 'audio-player', 'audio-cover', 'audio-switch', 'audio-expand']
const audioSceneKinds: SvgSceneKind[] = ['audio-player', 'audio-cover', 'audio-switch', 'audio-expand']
const colorPattern = /^#[0-9a-f]{6}$/i
const text = (value: unknown, fallback: string, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit) || fallback
const optionalText = (value: unknown, limit: number) => (typeof value === 'string' ? value.trim() : '').slice(0, limit)
const number = (value: unknown, fallback: number, min: number, max: number) => Math.min(max, Math.max(min, typeof value === 'number' && Number.isFinite(value) ? value : fallback))
const quizKinds = ['quiz', 'quiz-poster', 'unlock-media']

export function isAudioSceneKind(kind: SvgSceneKind) { return audioSceneKinds.includes(kind) }

export function sceneBaseKind(kind: SvgSceneKind): SvgSceneKind {
  return ({ 'selector-expand': 'selector', 'switch-expand': 'switch', 'parallax-popup': 'popup', 'sequence-expand': 'sequence', 'quiz-poster': 'quiz', 'unlock-media': 'quiz', 'audio-switch': 'switch', 'audio-expand': 'expand' } as Partial<Record<SvgSceneKind, SvgSceneKind>>)[kind] ?? kind
}

export function normalizeSceneImage(value: unknown) {
  if (typeof value !== 'string') return ''
  const image = value.trim()
  if (/^https:\/\/[^\s<>"']+$/i.test(image)) return image.slice(0, 2000)
  if (/^data:image\/(?:png|jpe?g|gif);base64,[a-z0-9+/=]+$/i.test(image) && image.length <= 1_500_000) return image
  return ''
}

function normalizeMedia(value: unknown) {
  return typeof value === 'string' && /^https:\/\/[^\s<>"']+$/i.test(value.trim()) ? value.trim().slice(0, 2000) : ''
}

function defaultLayers(): SvgSceneLayer[] {
  return [
    { id: 'background', name: '背景层', role: 'background', visible: true, locked: false },
    { id: 'content', name: '内容层', role: 'content', visible: true, locked: false },
    { id: 'foreground', name: '前景层', role: 'foreground', visible: true, locked: false },
    { id: 'hotspots', name: '热区层', role: 'hotspots', visible: true, locked: false },
    { id: 'overlay', name: '弹层', role: 'overlay', visible: true, locked: false },
  ]
}

function normalizeLayers(value: unknown) {
  const defaults = defaultLayers()
  if (!Array.isArray(value)) return defaults
  return defaults.map(fallback => {
    const source = value.find(item => item && typeof item === 'object' && item.id === fallback.id) as Partial<SvgSceneLayer> | undefined
    return { ...fallback, name: text(source?.name, fallback.name, 20), visible: source?.visible !== false, locked: source?.locked === true }
  })
}

function normalizeStates(value: unknown): SvgSceneState[] {
  const defaults = [{ id: 'initial', name: '初始状态' }, { id: 'interaction', name: '交互状态' }, { id: 'complete', name: '完成状态' }]
  if (!Array.isArray(value)) return defaults
  return defaults.map(fallback => {
    const source = value.find(item => item && typeof item === 'object' && item.id === fallback.id) as Partial<SvgSceneState> | undefined
    return { ...fallback, name: text(source?.name, fallback.name, 20) }
  })
}

function normalizeSteps(value: unknown, items: SvgSceneItem[], duration: number): SvgSceneStep[] {
  const triggers: SvgSceneStep['trigger'][] = ['auto', 'click', 'swipe', 'complete']
  const actions: SvgSceneStep['action'][] = ['show', 'switch', 'expand', 'popup', 'sequence', 'result']
  return items.map((item, index) => {
    const source = Array.isArray(value) ? value[index] as Partial<SvgSceneStep> | undefined : undefined
    return {
      id: text(source?.id, `step-${index + 1}`, 40).replace(/[^a-z0-9_-]/gi, '-'),
      trigger: triggers.includes(source?.trigger as SvgSceneStep['trigger']) ? source?.trigger as SvgSceneStep['trigger'] : index === 0 ? 'click' : 'complete',
      action: actions.includes(source?.action as SvgSceneStep['action']) ? source?.action as SvgSceneStep['action'] : index === items.length - 1 ? 'result' : 'show',
      target: text(source?.target, item.id, 40),
      delay: number(source?.delay, index * duration, 0, 10000),
      duration: number(source?.duration, duration, 200, 5000),
    }
  })
}

export function createSvgScene(kind: SvgSceneKind = 'expand', patch: Partial<SvgSceneConfig> = {}): SvgSceneConfig {
  const baseItems: SvgSceneItem[] = [
    { id: 'item-1', label: '01', title: '先让好奇心发生', text: '用一句清晰的引导告诉读者点击后会出现什么，让互动服务内容，而不是打断阅读。', image: '', hotspot: { x: 24, y: 34 }, correct: true },
    { id: 'item-2', label: '02', title: '再展开完整信息', text: '把重点分成容易理解的层次，读者可以按自己的节奏探索，并在静态版本中读到同样的信息。', image: '', hotspot: { x: 52, y: 58 }, correct: false },
    { id: 'item-3', label: '03', title: '最后留下行动指引', text: '用明确的总结或下一步行动收尾，同时控制动画时长，避免循环效果干扰正文。', image: '', hotspot: { x: 78, y: 38 }, correct: false },
  ]
  const base = {
    kind, name: 'SVG 互动场景', intent: '通过主动探索分层呈现信息', title: '这一次，让内容动起来', subtitle: '点击、滑动或选择，发现图文里的另一层内容。',
    triggerLabel: '点我探索', accent: '#7257e8', direction: 'vertical' as SvgSceneDirection, duration: 600, collapsible: false, items: baseItems,
    states: normalizeStates(undefined), initialState: 'initial', layers: normalizeLayers(undefined), steps: [], mediaUrl: '',
    audio: createAudioConfig({ ...patch.audio, themeColor: patch.audio?.themeColor ?? patch.accent ?? '#7257e8' }),
  }
  return normalizeSvgScene({ ...base, ...patch, kind })
}

export function normalizeSvgScene(value: unknown): SvgSceneConfig {
  if (!value || typeof value !== 'object') throw new Error('SVG 场景配置无效')
  const input = value as Partial<SvgSceneConfig>
  const kind = sceneKinds.includes(input.kind as SvgSceneKind) ? input.kind as SvgSceneKind : 'expand'
  const direction: SvgSceneDirection = input.direction === 'horizontal' ? 'horizontal' : 'vertical'
  const rawItems = Array.isArray(input.items) ? input.items.slice(0, 6) : []
  const items: SvgSceneItem[] = rawItems.map((item, index) => {
    const source = item && typeof item === 'object' ? item as Partial<SvgSceneItem> : {}
    return {
      id: text(source.id, `item-${index + 1}`, 40).replace(/[^a-z0-9_-]/gi, '-') || `item-${index + 1}`,
      label: text(source.label, `选项 ${index + 1}`, 24), title: text(source.title, `互动内容 ${index + 1}`, 80), text: text(source.text, '在这里补充这部分的详细内容。', 500),
      image: normalizeSceneImage(source.image),
      hotspot: { x: number(source.hotspot?.x, 20 + index * 20, 5, 95), y: number(source.hotspot?.y, index % 2 ? 62 : 35, 8, 92) },
      correct: quizKinds.includes(kind) && source.correct === true,
    }
  })
  const minimum = quizKinds.includes(kind) || ['selector', 'selector-expand', 'swiper'].includes(kind) ? 2 : 1
  while (items.length < minimum) {
    const index = items.length
    items.push({ id: `item-${index + 1}`, label: `选项 ${index + 1}`, title: `互动内容 ${index + 1}`, text: '在这里补充这部分的详细内容。', image: '', hotspot: { x: 25 + index * 25, y: 40 }, correct: false })
  }
  if (quizKinds.includes(kind)) {
    const correctIndex = items.findIndex(item => item.correct)
    items.forEach((item, index) => { item.correct = index === (correctIndex < 0 ? 0 : correctIndex) })
  }
  const duration = number(input.duration, 600, 200, 5000)
  const accent = typeof input.accent === 'string' && colorPattern.test(input.accent) ? input.accent : '#7257e8'
  const audio = normalizeAudioConfig({ ...createAudioConfig({ themeColor: accent }), ...(input.audio && typeof input.audio === 'object' ? input.audio : {}), themeColor: input.audio?.themeColor ?? accent })
  const states = normalizeStates(input.states)
  const initialState = states.some(state => state.id === input.initialState) ? input.initialState as string : 'initial'
  return {
    kind, name: text(input.name, 'SVG 互动场景', 24), intent: text(input.intent, '通过主动探索分层呈现信息', 120), title: text(input.title, '这一次，让内容动起来', 80), subtitle: optionalText(input.subtitle, 160),
    triggerLabel: text(input.triggerLabel, kind === 'swiper' ? '左右滑动' : ['sequence', 'sequence-expand'].includes(kind) ? '播放轨迹' : '点我探索', 20),
    accent, direction, duration, collapsible: input.collapsible === true, items,
    states, initialState, layers: normalizeLayers(input.layers), steps: normalizeSteps(input.steps, items, duration), mediaUrl: normalizeMedia(input.mediaUrl), audio,
  }
}

export function svgSceneText(config: SvgSceneConfig) {
  return [config.title, config.subtitle, config.triggerLabel, isAudioSceneKind(config.kind) ? config.audio.title : '', isAudioSceneKind(config.kind) ? config.audio.artist : '', ...config.items.flatMap(item => [item.label, item.title, item.text])].filter(Boolean).join('\n')
}
export function cloneSvgScene(config: SvgSceneConfig) { return JSON.parse(JSON.stringify(config)) as SvgSceneConfig }
export function createSvgSceneNode(config: SvgSceneConfig): JSONContent { return { type: 'svgScene', attrs: { config: cloneSvgScene(config) } } }
