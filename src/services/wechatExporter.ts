import DOMPurify from 'dompurify'
import { generateHTML } from '@tiptap/core'
import type { ArticleDocument, ExportResult } from '../types/article'
import { createArticleExtensions } from '../editor/createEditor'
import { isAudioSceneKind, normalizeSvgScene } from '../editor/svgScene'
import { hasWechatAudio } from '../editor/audio'
import { renderInteractiveSvgScene, renderStaticSvgScene } from './svgSceneRenderer'

const allowedTags = ['section', 'p', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img', 'a', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'mark', 'span', 'br', 'svg', 'g', 'rect', 'circle', 'path', 'text', 'tspan', 'image', 'animate', 'animateTransform', 'animateMotion', 'set', 'defs', 'linearGradient', 'stop', 'title', 'clipPath', 'mpvoice', 'qqmusic']
const allowedAttrs = ['style', 'href', 'src', 'alt', 'width', 'height', 'target', 'rel', 'data-wechat-block', 'data-kind', 'data-wechat-image', 'xmlns', 'viewBox', 'role', 'aria-label', 'cx', 'cy', 'r', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'dx', 'dy', 'rx', 'ry', 'd', 'path', 'transform', 'type', 'from', 'to', 'values', 'begin', 'dur', 'fill', 'freeze', 'repeatCount', 'attributeName', 'preserveAspectRatio', 'offset', 'stop-color', 'stop-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'fill-opacity', 'opacity', 'font-size', 'font-weight', 'font-family', 'text-anchor', 'letter-spacing', 'id', 'clip-path', 'voice_encode_fileid', 'name', 'author', 'play_length', 'musicid', 'song_name', 'singer']

function blockStyle(kind: string, color: string, background: string) {
  const base = `box-sizing:border-box;margin:0 0 20px;padding:17px 18px;border-radius:5px;background:${background};`
  if (kind === 'heading' || kind === 'heading-outline') return `box-sizing:border-box;margin:0 0 20px;padding:10px 0 12px;border-bottom:2px solid ${color};background:transparent;text-align:center;font-size:19px;font-weight:700;line-height:1.5;`
  if (kind === 'heading-number') return `box-sizing:border-box;margin:0 0 20px;padding:10px 0;background:transparent;`
  if (kind === 'card' || kind === 'card-quote' || kind === 'card-profile' || kind === 'card-qa' || kind === 'card-number') return `${base}border-top:3px solid ${color};border-radius:3px;`
  if (kind === 'list-grid') return `box-sizing:border-box;margin:0 0 20px;padding:0;background:transparent;font-size:0;`
  if (kind === 'quote' || kind === 'quote-mark') return `box-sizing:border-box;margin:0 0 20px;padding:17px 18px;border-left:4px solid ${color};background:transparent;font-style:italic;`
  if (kind === 'notice' || kind === 'notice-success' || kind === 'notice-warning' || kind === 'notice-info') return `${base}border:1px dashed ${color};`
  if (kind === 'steps') return `box-sizing:border-box;margin:0 0 20px;padding:17px 18px;border-left:4px solid ${color};background:transparent;`
  if (kind === 'divider' || kind === 'divider-wave') return `box-sizing:border-box;margin:30px 0;padding:0;border:0;border-top:1px solid ${color};height:0;line-height:0;color:transparent;`
  if (kind === 'follow' || kind === 'follow-cta') return `box-sizing:border-box;margin:0 0 20px;padding:22px 16px;border-radius:40px 4px 40px 4px;background:${color};color:#ffffff;text-align:center;`
  if (kind === 'follow-comment') return `box-sizing:border-box;margin:0 0 20px;padding:22px 16px;border-radius:14px;background:#f5f2ff;color:#3f3f46;text-align:center;`
  if (kind === 'cover') return `box-sizing:border-box;margin:0 0 20px;padding:140px 22px;min-height:300px;background:linear-gradient(145deg,#15132d,#5541a8 58%,#d6789d);color:#ffffff;text-align:center;`
  if (kind === 'cover-minimal') return `box-sizing:border-box;margin:0 0 20px;padding:90px 22px;min-height:300px;background:#f7f5f0;color:#1f2328;text-align:center;`
  if (kind === 'aurora') return `box-sizing:border-box;margin:0 0 20px;padding:140px 22px;min-height:300px;background:linear-gradient(155deg,#082f36,#0c766e 45%,#5b55a7 80%,#cc6f8d);color:#ffffff;text-align:center;`
  if (kind === 'poster' || kind === 'poster-quote') return `box-sizing:border-box;margin:0 0 20px;padding:90px 20px;min-height:220px;background:#17181c;color:#f2c657;text-align:center;`
  if (kind === 'stats' || kind === 'stats-three' || kind === 'stats-hero') return `box-sizing:border-box;margin:0 0 20px;padding:25px 12px;background:#17273f;color:#ffffff;text-align:center;font-size:0;`
  if (kind === 'compare' || kind === 'compare-card') return `box-sizing:border-box;margin:0 0 20px;padding:0;background:transparent;font-size:0;`
  if (kind === 'timeline' || kind === 'timeline-event') return `box-sizing:border-box;margin:0 0 20px;padding:8px 8px 8px 23px;border-left:2px solid ${color};background:transparent;`
  return base
}

function extractPlainText(root: HTMLElement) {
  const clone = root.cloneNode(true) as HTMLElement
  clone.querySelectorAll('br').forEach(element => element.replaceWith('\n'))
  clone.querySelectorAll('p,h1,h2,h3,li,blockquote,section').forEach(element => element.append('\n'))
  return (clone.textContent ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).join('\n')
}

export function exportWechatHtml(article: ArticleDocument, options: { svgMode?: 'interactive' | 'static' } = {}): ExportResult {
  const raw = generateHTML(article.content, createArticleExtensions())
  const template = document.createElement('template')
  template.innerHTML = raw
  let sceneCount = 0
  let sceneMediaCount = 0
  let audioSceneCount = 0
  let missingWechatAudio = 0
  let directPreviewOnly = 0
  template.content.querySelectorAll('section[data-svg-scene]').forEach(section => {
    try {
      const config = normalizeSvgScene(JSON.parse(section.getAttribute('data-scene-config') || '{}'))
      sceneCount += 1
      if (config.mediaUrl) sceneMediaCount += 1
      if (isAudioSceneKind(config.kind)) {
        audioSceneCount += 1
        if (!hasWechatAudio(config.audio)) missingWechatAudio += 1
        if (config.audio.previewUrl && !hasWechatAudio(config.audio)) directPreviewOnly += 1
      }
      section.innerHTML = options.svgMode === 'static' ? renderStaticSvgScene(config) : renderInteractiveSvgScene(config)
      section.removeAttribute('data-scene-config')
      section.setAttribute('style', `margin:0 0 20px;${config.kind === 'swiper' && options.svgMode !== 'static' ? 'overflow-x:auto;overscroll-behavior-x:contain;' : ''}`)
    } catch {
      section.innerHTML = '<p>互动场景配置无效，请返回编辑器重新插入。</p>'
    }
  })
  const sanitized = DOMPurify.sanitize(template.innerHTML, {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR: allowedAttrs,
    ALLOW_DATA_ATTR: true,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|data):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
  })
  const documentNode = new DOMParser().parseFromString(sanitized, 'text/html')
  const { theme } = article
  const root = documentNode.createElement('section')
  root.setAttribute('style', `box-sizing:border-box;width:100%;max-width:375px;margin:0 auto;color:${theme.text};font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue','PingFang SC','Microsoft YaHei',sans-serif;font-size:${theme.fontSize}px;line-height:${theme.lineHeight};letter-spacing:${theme.letterSpacing}px;overflow-wrap:break-word;`)
  while (documentNode.body.firstChild) root.append(documentNode.body.firstChild)

  root.querySelectorAll('p').forEach(element => { element.setAttribute('style', `${element.getAttribute('style') ?? ''};margin:0 0 ${theme.paragraphSpacing}px;`) })
  root.querySelectorAll('li > p').forEach(element => { element.setAttribute('style', `${element.getAttribute('style') ?? ''};margin:0;`) })
  root.querySelectorAll('h1,h2,h3').forEach(element => { element.setAttribute('style', `${element.getAttribute('style') ?? ''};margin:1.4em 0 .7em;color:${theme.heading};line-height:1.45;`) })
  root.querySelectorAll('ul').forEach(element => { element.setAttribute('style', `margin:0 0 ${theme.paragraphSpacing}px;padding-left:24px;list-style-type:disc;`) })
  root.querySelectorAll('ol').forEach(element => { element.setAttribute('style', `margin:0 0 ${theme.paragraphSpacing}px;padding-left:24px;list-style-type:decimal;`) })
  root.querySelectorAll('blockquote').forEach(element => { element.setAttribute('style', `margin:0 0 ${theme.paragraphSpacing}px;padding:8px 14px;border-left:3px solid ${theme.primary};background:${theme.background};color:${theme.muted};`) })
  root.querySelectorAll('a').forEach(element => { element.setAttribute('style', `${element.getAttribute('style') ?? ''};color:${theme.primary};text-decoration:underline;`) })
  root.querySelectorAll('section[data-wechat-block]').forEach(element => {
    const htmlElement = element as HTMLElement
    const color = htmlElement.style.getPropertyValue('--block-color') || theme.primary
    const kind = htmlElement.dataset.kind ?? 'card'
    htmlElement.setAttribute('style', blockStyle(kind, color, theme.background))
    if (kind === 'cover' || kind === 'aurora') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 18px;color:#ffffff;font-size:${index === 1 ? '29px' : index === 0 ? '10px' : '12px'};line-height:${index === 1 ? '1.35' : '1.8'};letter-spacing:${index === 1 ? '2px' : '1px'};`))
    }
    if (kind === 'poster' || kind === 'poster-quote') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 20px;color:${index === 1 ? '#f2c657' : '#e7e2d5'};font-size:${index === 1 ? '35px' : '10px'};line-height:1.4;letter-spacing:${index === 1 ? '5px' : '3px'};`))
    }
    if (kind === 'stats' || kind === 'stats-three') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `display:inline-block;width:31%;margin:0 0 12px;color:${index % 2 === 0 ? '#80c8ff' : '#b8c5d6'};font-size:${index % 2 === 0 ? '27px' : '11px'};line-height:1.5;vertical-align:top;`))
    }
    if (kind === 'stats-hero') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 0 ? '10px' : '0'};color:${index === 0 ? '#ffffff' : '#b8c5d6'};font-size:${index === 0 ? '38px' : '13px'};line-height:1.4;`))
    }
    if (kind === 'compare' || kind === 'compare-card') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `display:inline-block;box-sizing:border-box;width:49%;margin:0 0 8px;padding:12px 8px;background:${theme.background};color:${index === 0 || index === 3 ? color : theme.text};font-size:13px;line-height:1.7;vertical-align:top;`))
    }
    if (kind === 'timeline' || kind === 'timeline-event') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 12px;color:${index % 2 === 0 ? color : theme.text};font-size:${index % 2 === 0 ? '15px' : '13px'};line-height:1.7;`))
    }
    if (kind === 'heading-number') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 0 ? '4px' : '0'};color:${index === 0 ? color : theme.heading};font-size:${index === 0 ? '30px' : '18px'};font-weight:700;line-height:1.5;`))
    }
    if (kind === 'card-profile') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 2 ? '0' : '6px'};color:${index === 1 ? color : theme.text};font-size:${index === 0 ? '18px' : index === 1 ? '11px' : '13px'};text-align:center;`))
    }
    if (kind === 'card-qa') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 0 ? '8px' : '0'};color:${index === 0 ? color : theme.text};font-size:13px;line-height:1.7;`))
    }
    if (kind === 'card-number') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `display:inline-block;width:${index % 2 === 0 ? '18%' : '78%'};margin:0 0 8px;color:${index % 2 === 0 ? color : theme.text};font-size:${index % 2 === 0 ? '18px' : '13px'};font-weight:${index % 2 === 0 ? '800' : '400'};vertical-align:middle;`))
    }
    if (kind === 'list-grid') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `display:inline-block;box-sizing:border-box;width:48%;margin:0 0 10px;padding:12px;background:${theme.background};color:${index % 2 === 0 ? theme.heading : theme.muted};font-size:${index % 2 === 0 ? '14px' : '12px'};font-weight:${index % 2 === 0 ? '700' : '400'};vertical-align:top;`))
    }
    if (kind === 'quote-mark') {
      htmlElement.querySelectorAll('p').forEach(child => child.setAttribute('style', `margin:0;text-align:center;color:${theme.text};font-size:18px;line-height:1.8;`))
    }
    if (kind === 'follow-comment') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 0 ? '8px' : '0'};color:${index === 0 ? theme.heading : theme.muted};font-size:${index === 0 ? '16px' : '13px'};text-align:center;`))
    }
    if (kind === 'cover-minimal') {
      htmlElement.querySelectorAll('p').forEach((child, index) => child.setAttribute('style', `margin:0 0 ${index === 1 ? '18px' : '12px'};color:${index === 1 ? '#1f2328' : '#7a7468'};font-size:${index === 1 ? '26px' : '11px'};line-height:1.5;`))
    }
    htmlElement.querySelectorAll(':scope > p:last-child, :scope > ol:last-child, :scope > ul:last-child').forEach(child => { child.setAttribute('style', `${child.getAttribute('style') ?? ''};margin-bottom:0;`) })
  })
  root.querySelectorAll('img').forEach(element => {
    element.setAttribute('style', `${element.getAttribute('style') ?? ''};display:block;max-width:100%;height:auto;`)
    element.removeAttribute('width')
  })

  const warnings: string[] = []
  if (!root.textContent?.trim() && !root.querySelector('img')) warnings.push('正文还是空的，建议先添加内容再复制。')
  const images = Array.from(root.querySelectorAll('img'))
  if (images.some(image => /^(data:|blob:)/.test(image.getAttribute('src') ?? ''))) warnings.push('文章含本地图片。复制到公众号后台前请替换为 HTTPS 图片；创建公众号草稿时可自动上传 PNG/JPEG。')
  if (images.some(image => /^data:image\/(?:gif|webp)/i.test(image.getAttribute('src') ?? ''))) warnings.push('文章含旧版 GIF/WebP 本地图片，请删除后重新插入，系统会自动转换为公众号兼容格式。')
  if (images.some(image => !image.getAttribute('alt')?.trim())) warnings.push('部分图片缺少替代文本，建议选中图片后补充，便于无障碍阅读。')
  if (images.some(image => /^http:\/\//.test(image.getAttribute('src') ?? ''))) warnings.push('文章含 HTTP 图片，建议换成 HTTPS 地址。')
  if (sceneCount) warnings.push(`包含 ${sceneCount} 个${options.svgMode === 'static' ? '已静态降级的' : ''} SVG 互动场景。互动效果、后台粘贴和手机渲染请在发布前实测；不支持时请改用静态兼容版。`)
  if (audioSceneCount) warnings.push(`包含 ${audioSceneCount} 个音频互动组件。编辑器试听不代表公众号可播放，音频与视觉联动需在公众号后台及 iOS/Android 微信验收。`)
  if (missingWechatAudio) warnings.push(`${missingWechatAudio} 个音频组件尚未配置有效公众号音频代码，已导出明确的待配置提示，不会伪造可播放状态。`)
  if (directPreviewOnly) warnings.push(`${directPreviewOnly} 个音频组件只配置了 HTTPS 试听地址。该地址用于编辑器试听，不会自动转换成公众号音频。`)
  if (sceneMediaCount && options.svgMode !== 'static') warnings.push('密码解锁中的音视频仅在编辑器预览中验证，公众号内播放能力需使用真实媒体与真机单独验收。')
  const sceneImages = Array.from(root.querySelectorAll('svg image'))
  if (sceneImages.some(image => /^data:/i.test(image.getAttribute('href') ?? ''))) warnings.push('SVG 场景含本地图片，公众号可能无法加载，建议替换为 HTTPS 图片。')
  if (root.querySelector('section[data-kind="cover"],section[data-kind="cover-minimal"],section[data-kind="aurora"],section[data-kind="poster"],section[data-kind="poster-quote"]')) warnings.push('动态封面已导出为无 JavaScript 的静态视觉版。全屏高度、渐变和布局请在公众号后台实测。')
  const html = root.outerHTML
  if (html.length >= 20_000) warnings.push('导出 HTML 已达到 2 万字符，公众号草稿接口可能拒绝写入，建议拆分文章。')
  if (new Blob([html]).size >= 1024 * 1024) warnings.push('导出 HTML 已达到 1MB，请减少 Base64 图片后重试。')
  return { html, plainText: extractPlainText(root), warnings }
}
