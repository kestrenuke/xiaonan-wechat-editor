import type { JSONContent } from '@tiptap/core'

export type BlockGroup = 'heading' | 'card' | 'quote' | 'notice' | 'steps' | 'divider' | 'follow' | 'cover' | 'aurora' | 'poster' | 'stats' | 'compare' | 'timeline' | 'interactive'
export type BlockKind = BlockGroup
export type AudioPlayerStyle = 'vinyl' | 'podcast' | 'radio'
export type AudioProvider = 'none' | 'wechat' | 'qqmusic'
export interface AudioConfig {
  title: string
  artist: string
  cover: string
  durationLabel: string
  previewUrl: string
  wechatCode: string
  voiceId: string
  musicId: string
  provider: AudioProvider
  style: AudioPlayerStyle
  themeColor: string
  coverRatio: 'square' | 'wide'
  hint: string
  fallback: string
}
export type SvgSceneKind = 'expand' | 'switch' | 'selector' | 'swiper' | 'popup' | 'parallax' | 'sequence' | 'quiz' | 'selector-expand' | 'switch-expand' | 'parallax-popup' | 'sequence-expand' | 'quiz-poster' | 'unlock-media' | 'countdown' | 'fireworks' | 'draw-line' | 'audio-player' | 'audio-cover' | 'audio-switch' | 'audio-expand'
export type SvgSceneDirection = 'horizontal' | 'vertical'
export interface SvgSceneLayer { id: string; name: string; role: 'background' | 'content' | 'foreground' | 'hotspots' | 'overlay'; visible: boolean; locked: boolean }
export interface SvgSceneStep { id: string; trigger: 'auto' | 'click' | 'swipe' | 'complete'; action: 'show' | 'switch' | 'expand' | 'popup' | 'sequence' | 'result'; target: string; delay: number; duration: number }
export interface SvgSceneState { id: string; name: string }
export interface SvgSceneHotspot { x: number; y: number }
export interface SvgSceneItem {
  id: string
  label: string
  title: string
  text: string
  image: string
  hotspot: SvgSceneHotspot
  correct: boolean
}
export interface SvgSceneConfig {
  kind: SvgSceneKind
  name: string
  intent: string
  title: string
  subtitle: string
  triggerLabel: string
  accent: string
  direction: SvgSceneDirection
  duration: number
  collapsible: boolean
  items: SvgSceneItem[]
  states: SvgSceneState[]
  initialState: string
  layers: SvgSceneLayer[]
  steps: SvgSceneStep[]
  mediaUrl: string
  audio: AudioConfig
}
export type BlockVariant = BlockGroup | 'heading-outline' | 'heading-number' | 'card-quote' | 'card-profile' | 'card-qa' | 'card-number' | 'notice-success' | 'notice-warning' | 'notice-info' | 'quote-mark' | 'stats-three' | 'stats-hero' | 'compare-card' | 'timeline-event' | 'follow-cta' | 'follow-comment' | 'divider-wave' | 'cover-minimal' | 'poster-quote' | 'list-grid'
export type ImageAlignment = 'left' | 'center' | 'right'
export type SaveStatus = 'loading' | 'saving' | 'saved' | 'error'

export interface ArticleTheme {
  id: string
  name: string
  primary: string
  heading: string
  text: string
  muted: string
  background: string
  fontSize: number
  lineHeight: number
  letterSpacing: number
  paragraphSpacing: number
}

export interface ArticleDocument {
  version: 1
  title: string
  content: JSONContent
  theme: ArticleTheme
  updatedAt: number
}

export interface BlockTemplate {
  id: string
  name: string
  category: BlockKind
  variant?: BlockVariant
  description: string
  accent: string
  content: JSONContent
  custom?: boolean
  createdAt?: number
  updatedAt?: number
}

export interface ArticleTemplate {
  id: string
  name: string
  description: string
  accent: string
  content: JSONContent
}

export interface ProcessedImage {
  src: string
  alt: string
  isLocal: boolean
  width?: number
  height?: number
  size?: number
  mime?: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  notice?: string
}

export interface DraftSummary {
  id: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface DraftRecord extends DraftSummary {
  article: ArticleDocument
}

export interface DraftSnapshot {
  id: string
  articleId: string
  label: string
  createdAt: number
  article: ArticleDocument
}

export interface ExportResult {
  html: string
  plainText: string
  warnings: string[]
}
