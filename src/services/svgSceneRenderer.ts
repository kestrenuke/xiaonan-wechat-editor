import type { SvgSceneConfig, SvgSceneItem } from '../types/article'
import { normalizeSvgScene, sceneBaseKind, isAudioSceneKind } from '../editor/svgScene'
import { hasWechatAudio } from '../editor/audio'

const esc = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)
const duration = (config: SvgSceneConfig) => `${(config.duration / 1000).toFixed(2)}s`
const trigger = (id: string) => `${id}.click;${id}.touchstart`

function lines(value: string, limit = 19, max = 4) {
  const result: string[] = []
  for (let index = 0; index < value.length && result.length < max; index += limit) result.push(value.slice(index, index + limit))
  return result
}

function svgText(value: string, x: number, y: number, size: number, color: string, options: { weight?: number; anchor?: string; spacing?: number; limit?: number } = {}) {
  return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${options.weight ?? 400}" text-anchor="${options.anchor ?? 'start'}" letter-spacing="${options.spacing ?? 0}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">${lines(value, options.limit ?? 19).map((line, index) => `<tspan x="${x}" dy="${index ? size * 1.55 : 0}">${esc(line)}</tspan>`).join('')}</text>`
}

function itemImage(item: SvgSceneItem, x: number, y: number, width: number, height: number) {
  return item.image ? `<image href="${esc(item.image)}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" />` : ''
}

function svgStart(config: SvgSceneConfig, height: number, width = 750, viewBoxHeight = height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${viewBoxHeight}" width="100%" height="${height}" role="img" aria-label="${esc(config.title)}" style="display:block;max-width:100%;background:#f8f6fb;border-radius:12px"><title>${esc(config.title)}</title><defs><linearGradient id="scene-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${config.accent}" stop-opacity=".2"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="${width}" height="${viewBoxHeight}" fill="url(#scene-bg)"/>`
}

function header(config: SvgSceneConfig) {
  return `${svgText(config.name, 42, 48, 17, config.accent, { weight: 650, spacing: 2 })}${svgText(config.title, 42, 105, 32, '#26212f', { weight: 700, limit: 16 })}${config.subtitle ? svgText(config.subtitle, 42, 150, 18, '#7c7485', { limit: 28, }) : ''}`
}

function expandScene(config: SvgSceneConfig) {
  const collapsed = 300
  const expanded = 300 + config.items.length * 175
  const begin = trigger('scene-expand')
  const end = trigger('scene-collapse')
  const cards = config.items.map((item, index) => {
    const y = 300 + index * 175
    return `<g>${itemImage(item, 42, y, 666, 70)}<rect x="42" y="${y}" width="666" height="150" rx="16" fill="#ffffff" fill-opacity="${item.image ? '.82' : '1'}"/>${svgText(item.label, 64, y + 34, 15, config.accent, { weight: 700 })}${svgText(item.title, 64, y + 70, 23, '#302a38', { weight: 650, limit: 22 })}${svgText(item.text, 64, y + 105, 16, '#746c7d', { limit: 34 })}</g>`
  }).join('')
  return `${svgStart(config, collapsed, 750, expanded)}<animate attributeName="height" from="${collapsed}" to="${expanded}" dur="${duration(config)}" begin="${begin}" fill="freeze"/><animate attributeName="height" from="${expanded}" to="${collapsed}" dur="${duration(config)}" begin="${end}" fill="freeze"/>${header(config)}<g id="scene-expand" style="cursor:pointer"><rect x="245" y="205" width="260" height="58" rx="29" fill="${config.accent}"/>${svgText(config.triggerLabel, 375, 242, 19, '#ffffff', { weight: 650, anchor: 'middle', limit: 16 })}</g><g opacity="0"><set attributeName="opacity" to="1" begin="${begin}" fill="freeze"/>${config.collapsible ? `<set attributeName="opacity" to="0" begin="${end}" fill="freeze"/>` : ''}${cards}<g id="scene-collapse" style="cursor:pointer"><rect x="0" y="0" width="1" height="1" fill="transparent"/>${config.collapsible ? `<rect x="265" y="${expanded - 50}" width="220" height="38" rx="19" fill="${config.accent}"/>${svgText('收起内容', 375, expanded - 24, 16, '#ffffff', { anchor: 'middle', weight: 650 })}` : ''}</g></svg>`
}

function switchScene(config: SvgSceneConfig) {
  const groups = config.items.map((item, index) => {
    const previous = (index - 1 + config.items.length) % config.items.length
    const currentTrigger = trigger(`scene-switch-${index}`)
    const previousTrigger = trigger(`scene-switch-${previous}`)
    return `<g opacity="${index === 0 ? 1 : 0}"><set attributeName="opacity" to="1" begin="${previousTrigger}" fill="freeze"/><set attributeName="opacity" to="0" begin="${currentTrigger}" fill="freeze"/><rect x="30" y="180" width="690" height="380" rx="22" fill="${config.accent}"/>${itemImage(item, 30, 180, 690, 380)}<rect x="30" y="180" width="690" height="380" rx="22" fill="#17131f" fill-opacity="${item.image ? '.58' : '.12'}"/>${svgText(`${index + 1} / ${config.items.length}`, 640, 220, 15, '#ffffff', { anchor: 'middle' })}${svgText(item.label, 65, 240, 16, '#ffffff', { spacing: 2 })}${svgText(item.title, 65, 390, 31, '#ffffff', { weight: 700, limit: 17 })}${svgText(item.text, 65, 435, 17, '#ffffff', { limit: 32 })}<rect x="65" y="492" width="180" height="44" rx="22" fill="#ffffff" fill-opacity=".2" stroke="#ffffff" stroke-opacity=".45"/>${svgText(config.triggerLabel, 155, 521, 16, '#ffffff', { anchor: 'middle', weight: 650 })}<rect id="scene-switch-${index}" x="30" y="180" width="690" height="380" rx="22" fill="transparent" style="cursor:pointer"/></g>`
  }).join('')
  return `${svgStart(config, 590)}${header(config)}${groups}</svg>`
}

function selectorScene(config: SvgSceneConfig) {
  const width = 690 / config.items.length
  const tabs = config.items.map((item, index) => `<g id="scene-tab-${index}" style="cursor:pointer"><rect x="${30 + index * width}" y="180" width="${width - 6}" height="48" rx="24" fill="${index === 0 ? config.accent : '#e9e4ee'}"/>${svgText(item.label, 30 + index * width + (width - 6) / 2, 211, 15, index === 0 ? '#ffffff' : '#625b6b', { anchor: 'middle', weight: 650, limit: 8 })}</g>`).join('')
  const panels = config.items.map((item, index) => {
    const sets = config.items.map((_, other) => `<set attributeName="opacity" to="${other === index ? 1 : 0}" begin="${trigger(`scene-tab-${other}`)}" fill="freeze"/>`).join('')
    return `<g opacity="${index === 0 ? 1 : 0}">${sets}<rect x="30" y="250" width="690" height="300" rx="20" fill="#ffffff"/>${itemImage(item, 30, 250, 690, 100)}${svgText(item.label, 62, 300, 16, config.accent, { weight: 700 })}${svgText(item.title, 62, 355, 28, '#302a38', { weight: 700, limit: 19 })}${svgText(item.text, 62, 405, 18, '#746c7d', { limit: 34 })}</g>`
  }).join('')
  return `${svgStart(config, 580)}${header(config)}${tabs}${panels}</svg>`
}

function swiperScene(config: SvgSceneConfig) {
  const width = 750 * config.items.length
  const slides = config.items.map((item, index) => {
    const x = index * 750
    return `<g transform="translate(${x} 0)"><rect width="750" height="480" fill="${config.accent}" fill-opacity="${index % 2 ? '.1' : '.18'}"/>${itemImage(item, 0, 0, 750, 480)}<rect width="750" height="480" fill="#ffffff" fill-opacity="${item.image ? '.65' : '0'}"/>${svgText(item.label, 55, 75, 18, config.accent, { weight: 700 })}${svgText(item.title, 55, 235, 34, '#2d2735', { weight: 700, limit: 17 })}${svgText(item.text, 55, 290, 19, '#6f6778', { limit: 31 })}${svgText(`${index + 1} / ${config.items.length}  ·  ${config.triggerLabel}`, 55, 435, 16, config.accent, { weight: 650 })}</g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 480" width="${config.items.length * 100}%" height="480" role="img" aria-label="${esc(config.title)}" style="display:block;max-width:none">${slides}</svg>`
}

function popupScene(config: SvgSceneConfig) {
  const points = config.items.map((item, index) => `<g id="scene-hotspot-${index}" style="cursor:pointer"><circle cx="${item.hotspot.x * 7.5}" cy="${180 + item.hotspot.y * 3.3}" r="27" fill="#ffffff" fill-opacity=".2" stroke="#ffffff"/><circle cx="${item.hotspot.x * 7.5}" cy="${180 + item.hotspot.y * 3.3}" r="8" fill="#ffffff"/>${svgText(item.label, item.hotspot.x * 7.5, 225 + item.hotspot.y * 3.3, 14, '#ffffff', { anchor: 'middle', limit: 10 })}</g>`).join('')
  const panels = config.items.map((item, index) => {
    const sets = config.items.map((_, other) => `<set attributeName="opacity" to="${other === index ? 1 : 0}" begin="${trigger(`scene-hotspot-${other}`)}" fill="freeze"/>`).join('')
    return `<g opacity="0">${sets}<rect x="55" y="205" width="640" height="340" rx="20" fill="#ffffff"/><rect id="scene-close-${index}" x="630" y="220" width="42" height="42" rx="21" fill="#eee9f2" style="cursor:pointer"/><set attributeName="opacity" to="0" begin="${trigger(`scene-close-${index}`)}" fill="freeze"/>${svgText('×', 651, 251, 28, '#5c5465', { anchor: 'middle' })}${itemImage(item, 75, 225, 540, 90)}${svgText(item.label, 85, 290, 15, config.accent, { weight: 700 })}${svgText(item.title, 85, 350, 27, '#302a38', { weight: 700, limit: 18 })}${svgText(item.text, 85, 400, 17, '#746c7d', { limit: 30 })}</g>`
  }).join('')
  return `${svgStart(config, 590)}<rect x="0" y="170" width="750" height="420" fill="#211c2c"/><circle cx="375" cy="360" r="150" fill="none" stroke="${config.accent}" stroke-opacity=".45" stroke-width="2"/><circle cx="375" cy="360" r="95" fill="${config.accent}" fill-opacity=".22"/>${header(config)}${points}${panels}</svg>`
}

function parallaxScene(config: SvgSceneConfig) {
  const height = config.direction === 'vertical' ? 1050 : 560
  const panels = config.items.map((item, index) => {
    const x = config.direction === 'horizontal' ? 45 + index * 240 : 65 + (index % 2) * 60
    const y = config.direction === 'horizontal' ? 210 : 240 + index * 250
    return `<g><animateTransform attributeName="transform" type="translate" from="0 ${config.direction === 'vertical' ? 70 : 0}" to="0 0" dur="${duration(config)}" begin="${index * .18}s" fill="freeze"/><rect x="${x}" y="${y}" width="${config.direction === 'horizontal' ? 220 : 570}" height="190" rx="18" fill="#ffffff" fill-opacity=".9"/>${svgText(item.label, x + 22, y + 35, 15, config.accent, { weight: 700 })}${svgText(item.title, x + 22, y + 82, 24, '#302a38', { weight: 700, limit: config.direction === 'horizontal' ? 10 : 20 })}${svgText(item.text, x + 22, y + 120, 15, '#746c7d', { limit: config.direction === 'horizontal' ? 13 : 29 })}</g>`
  }).join('')
  return `${svgStart(config, height)}<rect x="0" y="170" width="750" height="${height - 170}" fill="#1b1726"/><circle cx="180" cy="390" r="210" fill="${config.accent}" fill-opacity=".28"><animate attributeName="cy" values="390;450;390" dur="${duration(config)}" repeatCount="1"/></circle><circle cx="610" cy="720" r="260" fill="${config.accent}" fill-opacity=".18"/>${header(config)}${panels}</svg>`
}

function sequenceScene(config: SvgSceneConfig) {
  const height = 300 + config.items.length * 170
  const begin = trigger('scene-play')
  const items = config.items.map((item, index) => {
    const y = 315 + index * 170
    const delay = ((config.steps[index]?.delay ?? index * config.duration) / 1000).toFixed(2)
    const stepDuration = ((config.steps[index]?.duration ?? config.duration) / 1000).toFixed(2)
    return `<g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="${stepDuration}s" begin="scene-play.click+${delay}s;scene-play.touchstart+${delay}s" fill="freeze"/><rect x="105" y="${y}" width="575" height="140" rx="16" fill="#ffffff"/>${svgText(item.label, 130, y + 35, 15, config.accent, { weight: 700 })}${svgText(item.title, 130, y + 72, 23, '#302a38', { weight: 700, limit: 21 })}${svgText(item.text, 130, y + 106, 15, '#746c7d', { limit: 31 })}</g>`
  }).join('')
  return `${svgStart(config, height)}${header(config)}<g id="scene-play" style="cursor:pointer"><rect x="255" y="205" width="240" height="55" rx="28" fill="${config.accent}"/>${svgText(config.triggerLabel, 375, 241, 18, '#ffffff', { anchor: 'middle', weight: 650 })}</g><path d="M70 325 V${height - 55}" stroke="${config.accent}" stroke-opacity=".35" stroke-width="3"/><circle r="10" fill="${config.accent}" opacity="0"><set attributeName="opacity" to="1" begin="${begin}" fill="freeze"/><animateMotion path="M70 325 V${height - 55}" dur="${config.items.length * config.duration / 1000}s" begin="${begin}" fill="freeze"/></circle>${items}</svg>`
}

function quizScene(config: SvgSceneConfig) {
  const height = 300 + config.items.length * 85 + 150
  const options = config.items.map((item, index) => {
    const y = 240 + index * 85
    return `<g id="scene-answer-${index}" style="cursor:pointer"><rect x="45" y="${y}" width="660" height="64" rx="14" fill="#ffffff" stroke="${config.accent}" stroke-opacity=".25"/><circle cx="82" cy="${y + 32}" r="20" fill="${config.accent}" fill-opacity=".12"/>${svgText(item.label, 82, y + 39, 16, config.accent, { anchor: 'middle', weight: 700, limit: 3 })}${svgText(item.title, 120, y + 39, 18, '#4b4354', { limit: 29 })}</g>`
  }).join('')
  const results = config.items.map((item, index) => {
    const y = 260 + config.items.length * 85
    return `<g opacity="0"><set attributeName="opacity" to="1" begin="${trigger(`scene-answer-${index}`)}" fill="freeze"/>${svgText(item.correct ? '回答正确' : '再想想，还有更好的答案', 50, y, 21, config.accent, { weight: 700, limit: 22 })}${svgText(item.text, 50, y + 42, 16, '#6e6677', { limit: 38 })}${item.correct && config.mediaUrl ? `<a href="${esc(config.mediaUrl)}" target="_blank"><rect x="50" y="${y + 82}" width="210" height="45" rx="22" fill="${config.accent}"/>${svgText('打开解锁媒体', 155, y + 112, 16, '#ffffff', { anchor: 'middle', weight: 650 })}</a>` : ''}</g>`
  }).join('')
  return `${svgStart(config, height)}${header(config)}${options}${results}</svg>`
}

function renderWechatAudio(config: SvgSceneConfig) {
  const { audio } = config
  let media = ''
  if (hasWechatAudio(audio) && audio.provider === 'wechat') media = `<mpvoice voice_encode_fileid="${esc(audio.voiceId)}" name="${esc(audio.title)}" author="${esc(audio.artist)}" play_length="${esc(audio.durationLabel)}"></mpvoice>`
  if (hasWechatAudio(audio) && audio.provider === 'qqmusic') media = `<qqmusic musicid="${esc(audio.musicId)}" song_name="${esc(audio.title)}" singer="${esc(audio.artist)}"></qqmusic>`
  return `<section data-audio-provider="${audio.provider}" style="box-sizing:border-box;margin:10px 0 0;padding:14px 16px;border:1px solid ${audio.themeColor}30;border-radius:12px;background:#ffffff"><p style="margin:0 0 8px;color:${audio.themeColor};font-size:11px;font-weight:700">${esc(audio.title)}</p><p style="margin:0 0 10px;color:#746c7d;font-size:12px;line-height:1.6">${esc(audio.artist)} · ${esc(audio.durationLabel)}</p>${media || '<p style="margin:0;padding:10px;border-radius:7px;background:#fff6e5;color:#8b671f;font-size:11px;line-height:1.6">音频待配置：请在编辑器中导入公众号音频代码，或在公众号后台此处添加音频。</p>'}<p style="margin:9px 0 0;color:#938b9b;font-size:10px;line-height:1.6">${esc(audio.fallback)} 音频需由读者主动点击播放，视觉联动请在微信真机验收。</p></section>`
}

function audioVisualScene(config: SvgSceneConfig) {
  const { audio } = config
  const begin = trigger('scene-audio-play')
  const reveal = `<g opacity="0"><set attributeName="opacity" to="1" begin="${begin}" fill="freeze"/><rect x="50" y="485" width="650" height="78" rx="14" fill="#ffffff" fill-opacity=".94"/>${svgText(config.kind === 'audio-cover' ? config.items[0].title : audio.hint, 75, 518, 18, audio.themeColor, { weight: 650, limit: 28 })}${svgText(config.kind === 'audio-cover' ? config.items[0].text : '编辑器中使用真实音频；公众号请使用下方音频卡片。', 75, 546, 13, '#746c7d', { limit: 40 })}</g>`
  const triggerMarkup = `<g id="scene-audio-play" style="cursor:pointer"><rect x="30" y="175" width="690" height="295" rx="20" fill="transparent"/></g>`
  if (audio.style === 'podcast') {
    const cover = audio.cover ? `<image href="${esc(audio.cover)}" x="55" y="205" width="190" height="190" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="55" y="205" width="190" height="190" rx="16" fill="${audio.themeColor}"/>${svgText('PODCAST', 150, 310, 19, '#ffffff', { anchor: 'middle', weight: 700 })}`
    return `${svgStart(config, 590)}${header(config)}<rect x="30" y="180" width="690" height="290" rx="20" fill="#ffffff"/>${cover}${svgText('ORIGINAL PODCAST', 280, 225, 13, audio.themeColor, { weight: 700, spacing: 2 })}${svgText(audio.title, 280, 275, 26, '#2c2633', { weight: 700, limit: 18 })}${svgText(audio.artist, 280, 320, 15, '#7a7282', { limit: 24 })}<circle cx="320" cy="390" r="31" fill="${audio.themeColor}"/><path d="M311 374 337 390 311 406Z" fill="#ffffff"/>${svgText(audio.durationLabel, 375, 397, 14, '#6f6778', { limit: 20 })}${reveal}${triggerMarkup}</svg>`
  }
  if (audio.style === 'radio') {
    const bars = Array.from({ length: 15 }, (_, index) => `<rect x="${78 + index * 20}" y="${370 - (index % 5) * 9}" width="7" height="${28 + (index % 5) * 18}" rx="4" fill="${audio.themeColor}" opacity=".42"><animate attributeName="opacity" from=".42" to="1" dur="${duration(config)}" begin="${begin}" fill="freeze"/></rect>`).join('')
    return `${svgStart(config, 590)}<rect width="750" height="590" fill="#080f28"/>${stars(18)}${nightHeader(config)}${svgText('XIAONAN RADIO', 55, 205, 14, '#c6cdea', { weight: 650, spacing: 2 })}${svgText('FM 2027', 690, 205, 15, audio.themeColor, { anchor: 'end', weight: 700 })}<path d="M55 230H695" stroke="#354064"/>${svgText('88  —  96  —  2027  —  108 MHz', 375, 267, 17, '#8e98bd', { anchor: 'middle', limit: 30 })}${bars}${svgText(audio.title, 395, 350, 23, '#ffffff', { weight: 700, limit: 16 })}${svgText(audio.artist, 395, 390, 14, '#abb4d2', { limit: 21 })}${svgText(audio.durationLabel, 395, 425, 13, audio.themeColor, { weight: 650, limit: 18 })}${reveal}${triggerMarkup}</svg>`
  }
  const cover = audio.cover ? `<defs><clipPath id="scene-audio-cover"><circle cx="230" cy="335" r="62"/></clipPath></defs><image href="${esc(audio.cover)}" x="168" y="273" width="124" height="124" preserveAspectRatio="xMidYMid slice" clip-path="url(#scene-audio-cover)"/>` : svgText('MUSIC', 230, 342, 15, '#ffffff', { anchor: 'middle', weight: 700 })
  return `${svgStart(config, 590)}<rect width="750" height="590" fill="#17131f"/>${nightHeader(config)}<g><animateTransform attributeName="transform" type="rotate" from="0 230 335" to="180 230 335" dur="${duration(config)}" begin="${begin}" fill="freeze"/><circle cx="230" cy="335" r="130" fill="#0d0c11" stroke="#39323f" stroke-width="12"/><circle cx="230" cy="335" r="104" fill="none" stroke="#2b2630" stroke-width="3"/><circle cx="230" cy="335" r="72" fill="${audio.themeColor}"/>${cover}<circle cx="230" cy="335" r="8" fill="#eee5d9"/></g><path d="M335 205 295 325" stroke="#c8bdac" stroke-width="10" stroke-linecap="round"/><circle cx="335" cy="205" r="16" fill="#726a61"/>${svgText('NOW PLAYING · SIDE A', 410, 235, 13, audio.themeColor, { weight: 700, spacing: 2 })}${svgText(audio.title, 410, 288, 25, '#ffffff', { weight: 700, limit: 15 })}${svgText(audio.artist, 410, 338, 15, '#bcb3c4', { limit: 21 })}${svgText(audio.durationLabel, 410, 390, 13, audio.themeColor, { weight: 650, limit: 18 })}${reveal}${triggerMarkup}</svg>`
}

function nightHeader(config: SvgSceneConfig) {
  return `${svgText(config.name, 42, 48, 16, config.accent, { weight: 650, spacing: 2 })}${svgText(config.title, 42, 105, 30, '#ffffff', { weight: 700, limit: 17 })}${config.subtitle ? svgText(config.subtitle, 42, 148, 17, '#b9b4ca', { limit: 30 }) : ''}`
}

function stars(count = 24) {
  return Array.from({ length: count }, (_, index) => `<circle cx="${35 + (index * 137) % 680}" cy="${185 + (index * 83) % 390}" r="${index % 3 === 0 ? 2 : 1}" fill="#ffffff" opacity="${index % 2 ? '.35' : '.7'}"/>`).join('')
}

function countdownScene(config: SvgSceneConfig) {
  const begin = trigger('scene-countdown')
  const step = Math.max(.65, config.duration / 1000)
  const total = step * config.items.length
  const cards = config.items.map((item, index) => {
    const start = (index * step).toFixed(2)
    const end = ((index + 1) * step).toFixed(2)
    return `<g class="countdown-card" opacity="0"><set attributeName="opacity" to="1" begin="scene-countdown.click+${start}s;scene-countdown.touchstart+${start}s" fill="freeze"/><set attributeName="opacity" to="0" begin="scene-countdown.click+${end}s;scene-countdown.touchstart+${end}s" fill="freeze"/><g transform="translate(375 340)"><g><animateTransform attributeName="transform" type="scale" from="1 0" to="1 1" dur="${(step * .55).toFixed(2)}s" begin="scene-countdown.click+${start}s;scene-countdown.touchstart+${start}s" fill="freeze"/><rect x="-105" y="-105" width="210" height="210" rx="22" fill="#181d3d" stroke="${config.accent}" stroke-width="3"/><path d="M-105 0H105" stroke="#ffffff" stroke-opacity=".12"/>${svgText(item.label, 0, 43, 116, '#ffffff', { anchor: 'middle', weight: 700, limit: 4 })}</g></g>${svgText(item.title, 375, 493, 19, config.accent, { anchor: 'middle', weight: 650, limit: 12 })}</g>`
  }).join('')
  return `${svgStart(config, 600)}<rect width="750" height="600" fill="#090e25"/>${stars()}${nightHeader(config)}<circle cx="375" cy="340" r="132" fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="8"/><circle cx="375" cy="340" r="132" fill="none" stroke="${config.accent}" stroke-width="8" stroke-dasharray="830" stroke-dashoffset="830" transform="rotate(-90 375 340)"><animate attributeName="stroke-dashoffset" from="830" to="0" dur="${total.toFixed(2)}s" begin="${begin}" fill="freeze"/></circle>${cards}<g class="countdown-final" opacity="0"><set attributeName="opacity" to="1" begin="scene-countdown.click+${total.toFixed(2)}s;scene-countdown.touchstart+${total.toFixed(2)}s" fill="freeze"/>${svgText('2027', 375, 382, 105, '#ffffff', { anchor: 'middle', weight: 700, limit: 4 })}${svgText(config.items[config.items.length - 1].text, 375, 495, 17, config.accent, { anchor: 'middle', limit: 24 })}</g><g id="scene-countdown" class="countdown-trigger" style="cursor:pointer"><rect width="750" height="600" fill="transparent"/><rect x="265" y="525" width="220" height="48" rx="24" fill="${config.accent}"/>${svgText(config.triggerLabel, 375, 557, 17, '#11152b', { anchor: 'middle', weight: 700 })}<set attributeName="opacity" to="0" begin="${begin}" fill="freeze"/></g></svg>`
}

function fireworksScene(config: SvgSceneConfig) {
  const begin = trigger('scene-fireworks')
  const launch = Math.max(.7, config.duration / 1000)
  const positions = [[375, 235], [205, 315], [545, 315]]
  const bursts = config.items.slice(0, 3).map((item, index) => {
    const [cx, cy] = positions[index]
    const delay = launch + index * .48
    const color = index === 1 ? '#ef7ea8' : index === 2 ? '#8ba7ff' : config.accent
    const rays = Array.from({ length: 16 }, (_, ray) => {
      const angle = ray * Math.PI / 8
      const radius = ray % 2 ? 70 : 108
      const x = Math.cos(angle) * radius
      const y = Math.sin(angle) * radius
      return `<circle cx="0" cy="0" r="${ray % 2 ? 3 : 5}" fill="${color}"><animate attributeName="cx" from="0" to="${x.toFixed(1)}" dur=".72s" begin="scene-fireworks.click+${delay.toFixed(2)}s;scene-fireworks.touchstart+${delay.toFixed(2)}s" fill="freeze"/><animate attributeName="cy" from="0" to="${y.toFixed(1)}" dur=".72s" begin="scene-fireworks.click+${delay.toFixed(2)}s;scene-fireworks.touchstart+${delay.toFixed(2)}s" fill="freeze"/></circle>`
    }).join('')
    return `<g transform="translate(${cx} ${cy})"><g class="firework-burst" opacity="0"><set attributeName="opacity" to="1" begin="scene-fireworks.click+${delay.toFixed(2)}s;scene-fireworks.touchstart+${delay.toFixed(2)}s" fill="freeze"/>${rays}</g></g><g opacity="0"><set attributeName="opacity" to="1" begin="scene-fireworks.click+${delay.toFixed(2)}s;scene-fireworks.touchstart+${delay.toFixed(2)}s" fill="freeze"/>${svgText(item.title, cx, cy + 135, 18, color, { anchor: 'middle', weight: 650, limit: 12 })}</g>`
  }).join('')
  const finalDelay = launch + Math.min(config.items.length, 3) * .48 + .45
  return `${svgStart(config, 650)}<rect width="750" height="650" fill="#080e28"/>${stars(30)}<path d="M82 210a48 48 0 1 0 38 77 42 42 0 1 1-38-77" fill="${config.accent}" fill-opacity=".85"/>${nightHeader(config)}<g id="scene-fireworks" class="fireworks-trigger" style="cursor:pointer"><rect width="750" height="650" fill="transparent"/><g transform="translate(375 550)"><g><animateTransform attributeName="transform" type="translate" from="0 0" to="0 -310" dur="${launch.toFixed(2)}s" begin="${begin}" fill="freeze"/><path d="M0-54 20-22H-20Z" fill="#ef715c"/><rect x="-15" y="-22" width="30" height="58" rx="5" fill="${config.accent}"/><path d="M-15-10H15M-15 8H15" stroke="#ef715c" stroke-width="9"/><path d="M0 36-10 62M0 36 10 62" stroke="#ef715c" stroke-width="4"/></g></g><rect x="260" y="585" width="230" height="45" rx="23" fill="${config.accent}"/>${svgText(config.triggerLabel, 375, 615, 17, '#11152b', { anchor: 'middle', weight: 700 })}</g>${bursts}<g class="firework-wish" opacity="0"><set attributeName="opacity" to="1" begin="scene-fireworks.click+${finalDelay.toFixed(2)}s;scene-fireworks.touchstart+${finalDelay.toFixed(2)}s" fill="freeze"/><rect x="115" y="485" width="520" height="112" rx="20" fill="#111938" fill-opacity=".92" stroke="${config.accent}" stroke-opacity=".55"/>${svgText(config.items[0].title, 375, 530, 29, '#ffffff', { anchor: 'middle', weight: 700, limit: 14 })}${svgText(config.items[0].text, 375, 568, 16, config.accent, { anchor: 'middle', limit: 27 })}</g></svg>`
}

function drawLineScene(config: SvgSceneConfig) {
  const begin = trigger('scene-draw')
  const path = 'M70 385 C155 165 280 470 380 275 S585 175 680 350'
  const total = Math.max(1.2, config.duration / 1000 * 1.8)
  const points = [[85, 340], [365, 255], [620, 285]]
  const chapters = config.items.slice(0, 3).map((item, index) => {
    const [x, y] = points[index]
    const cardX = Math.min(510, x - 25)
    const delay = index * total / 3
    return `<g class="draw-chapter" opacity="0"><set attributeName="opacity" to="1" begin="scene-draw.click+${delay.toFixed(2)}s;scene-draw.touchstart+${delay.toFixed(2)}s" fill="freeze"/><circle cx="${x}" cy="${y}" r="9" fill="${config.accent}" stroke="#ffffff" stroke-width="3"/><rect x="${cardX}" y="${y + 28}" width="210" height="116" rx="14" fill="#151b37" stroke="#ffffff" stroke-opacity=".13"/>${svgText(item.label, cardX + 18, y + 57, 13, config.accent, { weight: 700, limit: 10 })}${svgText(item.title, cardX + 18, y + 88, 18, '#ffffff', { weight: 650, limit: 10 })}${svgText(item.text, cardX + 18, y + 116, 12, '#b9b4ca', { limit: 17 })}</g>`
  }).join('')
  return `${svgStart(config, 610)}<rect width="750" height="610" fill="#0a1028"/>${stars(20)}${nightHeader(config)}<path d="${path}" fill="none" stroke="#ffffff" stroke-opacity=".1" stroke-width="4"/><path class="draw-path" d="${path}" fill="none" stroke="${config.accent}" stroke-width="5" stroke-dasharray="1200" stroke-dashoffset="1200"><animate attributeName="stroke-dashoffset" from="1200" to="0" dur="${total.toFixed(2)}s" begin="${begin}" fill="freeze"/></path><circle r="11" fill="#ffffff" opacity="0"><set attributeName="opacity" to="1" begin="${begin}" fill="freeze"/><animateMotion path="${path}" dur="${total.toFixed(2)}s" begin="${begin}" fill="freeze"/></circle>${chapters}<g id="scene-draw" class="draw-trigger" style="cursor:pointer"><rect width="750" height="610" fill="transparent"/><rect x="255" y="525" width="240" height="48" rx="24" fill="${config.accent}"/>${svgText(config.triggerLabel, 375, 557, 17, '#ffffff', { anchor: 'middle', weight: 650 })}<set attributeName="opacity" to="0" begin="${begin}" fill="freeze"/></g><g class="draw-final" opacity="0"><set attributeName="opacity" to="1" begin="scene-draw.click+${total.toFixed(2)}s;scene-draw.touchstart+${total.toFixed(2)}s" fill="freeze"/>${svgText(config.items[config.items.length - 1].title, 375, 558, 22, '#ffffff', { anchor: 'middle', weight: 650, limit: 18 })}</g></svg>`
}

let sceneRenderCount = 0

export function renderInteractiveSvgScene(value: SvgSceneConfig) {
  const config = normalizeSvgScene(value)
  const kind = sceneBaseKind(config.kind)
  let markup: string
  if (config.kind === 'audio-player' || config.kind === 'audio-cover') markup = audioVisualScene(config)
  else if (config.kind === 'audio-switch') markup = switchScene(config)
  else if (config.kind === 'audio-expand') markup = expandScene(config)
  else if (kind === 'expand') markup = expandScene(config)
  else if (kind === 'switch') markup = switchScene(config)
  else if (kind === 'selector') markup = selectorScene(config)
  else if (kind === 'swiper') markup = swiperScene(config)
  else if (kind === 'popup') markup = popupScene(config)
  else if (kind === 'parallax') markup = parallaxScene(config)
  else if (kind === 'sequence') markup = sequenceScene(config)
  else if (kind === 'countdown') markup = countdownScene(config)
  else if (kind === 'fireworks') markup = fireworksScene(config)
  else if (kind === 'draw-line') markup = drawLineScene(config)
  else markup = quizScene(config)
  if (isAudioSceneKind(config.kind)) markup += renderWechatAudio(config)
  const scope = `scene-${++sceneRenderCount}-`
  return markup
    .replace(/id="scene-/g, `id="${scope}`)
    .replace(/url\(#scene-/g, `url(#${scope}`)
    .replace(/begin="([^"]*)"/g, (_, begin: string) => `begin="${begin.replace(/scene-/g, scope)}"`)
}

export function renderStaticSvgScene(value: SvgSceneConfig) {
  const config = normalizeSvgScene(value)
  const items = config.items.map(item => `<section style="box-sizing:border-box;margin:12px 0;padding:16px;border-radius:12px;background:${config.accent}0d"><p style="margin:0 0 5px;color:${config.accent};font-size:11px;font-weight:700">${esc(item.label)}${config.kind === 'quiz' || config.kind === 'quiz-poster' || config.kind === 'unlock-media' ? item.correct ? ' · 正确答案' : ' · 选项解析' : ''}</p>${item.image ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" style="display:block;width:100%;height:auto;margin:0 0 12px;border-radius:8px">` : ''}<h3 style="margin:0 0 7px;color:#302a38;font-size:17px;line-height:1.5">${esc(item.title)}</h3><p style="margin:0;color:#6e6677;font-size:14px;line-height:1.85">${esc(item.text)}</p></section>`).join('')
  const audio = isAudioSceneKind(config.kind) ? `${config.audio.cover ? `<img src="${esc(config.audio.cover)}" alt="${esc(config.audio.title)}封面" style="display:block;width:100%;height:auto;margin:14px 0;border-radius:10px">` : ''}${renderWechatAudio(config)}` : ''
  return `<section style="box-sizing:border-box;margin:16px 0;padding:20px 16px;border:1px solid ${config.accent}26;border-radius:14px;background:#faf9fc"><p style="margin:0 0 12px;color:${config.accent};font-size:10px;letter-spacing:1px">${isAudioSceneKind(config.kind) ? '音频互动 · 静态兼容版' : 'SVG 互动 · 静态兼容版'}</p><h2 style="margin:0;color:#282232;font-size:22px;line-height:1.5">${esc(config.title)}</h2>${config.subtitle ? `<p style="margin:8px 0 0;color:#827a8a;font-size:13px;line-height:1.8">${esc(config.subtitle)}</p>` : ''}${audio}${items}<p style="margin:14px 0 0;color:#9a929f;font-size:10px;line-height:1.6">${esc(config.intent)}</p></section>`
}
