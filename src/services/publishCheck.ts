import type { ArticleDocument, SvgSceneConfig } from '../types/article'
import { normalizeSvgScene } from '../editor/svgScene'

export interface PublishIssue {
  id: string
  severity: 'error' | 'warning' | 'info'
  message: string
  nodeIndex?: number
}

const https = (value: unknown) => typeof value === 'string' && /^https:\/\/[^\s<>"']+$/i.test(value)
const localImage = (value: unknown) => typeof value === 'string' && /^data:image\//i.test(value)
const add = (issues: PublishIssue[], severity: PublishIssue['severity'], message: string, nodeIndex?: number) => issues.push({ id: `${severity}-${issues.length + 1}`, severity, message, nodeIndex })

function checkScene(config: SvgSceneConfig, index: number, issues: PublishIssue[]) {
  const label = `第 ${index + 1} 个 SVG 场景`
  for (const [itemIndex, item] of config.items.entries()) {
    if (item.image && !https(item.image) && !localImage(item.image)) add(issues, 'error', `${label}的“${item.title}”图片地址无效，仅支持 HTTPS 或本机图片。`, index)
    if (localImage(item.image)) add(issues, 'warning', `${label}的“${item.title}”仍使用本机图片，发布前需确认公众号图片上传链路。`, index)
    if (item.title.length > 40 || item.text.length > 320) add(issues, 'info', `${label}的“${item.title}”文字较长，请在 390px 视口检查溢出与阅读节奏。`, index)
    for (const other of config.items.slice(itemIndex + 1)) {
      if (Math.abs(item.hotspot.x - other.hotspot.x) < 12 && Math.abs(item.hotspot.y - other.hotspot.y) < 16) add(issues, 'warning', `${label}的“${item.title}”与“${other.title}”热区距离过近，手机端可能误触。`, index)
    }
  }
  const duration = Math.max(0, ...config.steps.map(step => step.delay + step.duration))
  if (duration > 12_000) add(issues, 'warning', `${label}总编排时长 ${Math.round(duration / 1000)} 秒，建议缩短等待时间。`, index)
  if (config.mediaUrl && !https(config.mediaUrl)) add(issues, 'error', `${label}的解锁媒体地址无效，请使用 HTTPS。`, index)
  if (config.audio.cover && !https(config.audio.cover) && !localImage(config.audio.cover)) add(issues, 'error', `${label}的音频封面地址无效。`, index)
  add(issues, 'info', `${label}已提供静态兼容版，将保留 ${config.items.length} 条核心内容；互动效果仍需公众号后台与微信真机验收。`, index)
}

export function checkArticleForPublish(article: ArticleDocument): PublishIssue[] {
  const issues: PublishIssue[] = []
  const nodes = article.content.content || []
  if (!nodes.length) add(issues, 'warning', '文章正文为空，请先补充内容。')
  let sceneCount = 0
  nodes.forEach((node, index) => {
    if (node.type === 'wechatImage') {
      if (localImage(node.attrs?.src)) add(issues, 'warning', `第 ${index + 1} 个正文图片仍是本机数据，发布前需确认公众号图片上传链路。`, index)
      else if (!https(node.attrs?.src)) add(issues, 'error', `第 ${index + 1} 个正文图片地址无效。`, index)
      if (!String(node.attrs?.alt || '').trim()) add(issues, 'info', `第 ${index + 1} 个正文图片缺少替代文本，可使用 AI 图片理解辅助生成。`, index)
    }
    if (node.type === 'svgScene') {
      sceneCount += 1
      const raw = node.attrs?.config as SvgSceneConfig | undefined
      if (raw?.mediaUrl && !https(raw.mediaUrl)) add(issues, 'error', `第 ${index + 1} 个 SVG 场景的解锁媒体地址无效，请使用 HTTPS。`, index)
      for (const item of raw?.items || []) {
        if (item.image && !https(item.image) && !localImage(item.image)) add(issues, 'error', `第 ${index + 1} 个 SVG 场景的“${item.title || '未命名条目'}”图片地址无效。`, index)
      }
      try { checkScene(normalizeSvgScene(raw), index, issues) }
      catch { add(issues, 'error', `第 ${index + 1} 个 SVG 场景配置无效，请重新插入或修复。`, index) }
    }
  })
  if (sceneCount > 4) add(issues, 'warning', `文章包含 ${sceneCount} 个 SVG 场景，建议拆分为多篇，降低渲染与阅读负担。`)
  if (!issues.some(issue => issue.severity !== 'info')) add(issues, 'info', '未发现阻断发布的结构错误。请继续完成公众号后台与微信真机验收。')
  return issues
}
