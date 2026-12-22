import { describe, expect, it } from 'vitest'
import { createAudioConfig, normalizeAudioConfig, parseWechatAudioCode } from '../src/editor/audio'
import { createSvgScene, createSvgSceneNode, normalizeSvgScene } from '../src/editor/svgScene'
import { svgSceneTemplates } from '../src/editor/templates/svgScenes'
import { exportWechatHtml } from '../src/services/wechatExporter'
import { makeArticle } from './helpers'

function audioArticle(config = createSvgScene('audio-player', { audio: createAudioConfig({ voiceId: 'MzAxTestVoice_123', provider: 'wechat', title: '测试音频', artist: '小南电台', previewUrl: 'https://cdn.example.com/test.mp3' }) })) {
  const article = makeArticle()
  article.content.content = [createSvgSceneNode(config)]
  return article
}

describe('音频配置与公众号代码适配', () => {
  it('旧 SVG 草稿自动补齐音频配置且不改变旧场景', () => {
    const oldScene = createSvgScene('expand') as unknown as Record<string, unknown>
    delete oldScene.audio
    const normalized = normalizeSvgScene(oldScene)
    expect(normalized.kind).toBe('expand')
    expect(normalized.audio.provider).toBe('none')
    expect(normalized.audio.style).toBe('vinyl')
    expect(normalized.audio.previewUrl).toBe('')
  })

  it('提供三种不同播放器与三类音频联动', () => {
    const players = svgSceneTemplates.filter(template => template.content.attrs?.config.kind === 'audio-player')
    expect(players.map(template => template.content.attrs?.config.audio.style).sort()).toEqual(['podcast', 'radio', 'vinyl'])
    expect(svgSceneTemplates.filter(template => ['audio-cover', 'audio-switch', 'audio-expand'].includes(template.content.attrs?.config.kind))).toHaveLength(3)
  })

  it('解析公众号音频并仅保留白名单字段', () => {
    const parsed = parseWechatAudioCode('<section><mpvoice voice_encode_fileid="MzAxMTU1MDIwN18xMDAw" name="新年声音" author="小南" play_length="03:28"></mpvoice></section>')
    expect(parsed).toMatchObject({ provider: 'wechat', voiceId: 'MzAxMTU1MDIwN18xMDAw', title: '新年声音', artist: '小南', durationLabel: '03:28' })
    const music = parseWechatAudioCode('<qqmusic musicid="203901" song_name="向新而行" singer="小南"></qqmusic>')
    expect(music).toMatchObject({ provider: 'qqmusic', musicId: '203901', title: '向新而行' })
  })

  it.each([
    '<script>alert(1)</script><mpvoice voice_encode_fileid="safe_123"></mpvoice>',
    '<mpvoice voice_encode_fileid="safe_123" onclick="alert(1)"></mpvoice>',
    '<iframe src="https://evil.test"></iframe><mpvoice voice_encode_fileid="safe_123"></mpvoice>',
    '<mpvoice voice_encode_fileid="javascript:alert(1)"></mpvoice>',
  ])('拒绝危险音频代码：%s', code => {
    expect(() => parseWechatAudioCode(code)).toThrow()
    const normalized = normalizeAudioConfig({ wechatCode: code, previewUrl: 'http://unsafe.test/a.mp3' })
    expect(normalized.wechatCode).toBe('')
    expect(normalized.provider).toBe('none')
    expect(normalized.previewUrl).toBe('')
  })

  it('互动导出重建音频节点，不回放原始 HTML 或试听地址', () => {
    const result = exportWechatHtml(audioArticle())
    expect(result.html).toContain('<mpvoice voice_encode_fileid="MzAxTestVoice_123"')
    expect(result.html).toContain('name="测试音频"')
    expect(result.html).toContain('data-audio-provider="wechat"')
    expect(result.html).not.toContain('https://cdn.example.com/test.mp3')
    expect(result.html).not.toMatch(/<script|on(?:click|touchstart|load)\s*=|javascript:/i)
    expect(result.html).toContain('<svg')
  })

  it('缺失公众号音频时给出明确诊断而不是假播放器', () => {
    const result = exportWechatHtml(audioArticle(createSvgScene('audio-cover', { audio: createAudioConfig({ previewUrl: 'https://cdn.example.com/test.mp3' }) })))
    expect(result.html).toContain('音频待配置')
    expect(result.html).not.toContain('<mpvoice')
    expect(result.warnings.join('')).toContain('尚未配置有效公众号音频代码')
    expect(result.warnings.join('')).toContain('不会自动转换成公众号音频')
  })

  it('三种音频联动的静态版保留音频信息和全部正文', () => {
    for (const kind of ['audio-cover', 'audio-switch', 'audio-expand'] as const) {
      const scene = createSvgScene(kind, { audio: createAudioConfig({ title: '静态音频标题', artist: '静态作者', fallback: '静态音频降级说明', cover: 'https://cdn.example.com/cover.jpg' }) })
      const result = exportWechatHtml(audioArticle(scene), { svgMode: 'static' })
      expect(result.html).not.toContain('<svg')
      expect(result.html).toContain('静态音频标题')
      expect(result.html).toContain('静态作者')
      expect(result.html).toContain('静态音频降级说明')
      expect(result.html).toContain('https://cdn.example.com/cover.jpg')
      for (const item of scene.items) expect(result.html).toContain(item.title)
    }
  })

  it('静态兼容版保留已配置的白名单音频卡片', () => {
    const result = exportWechatHtml(audioArticle(), { svgMode: 'static' })
    expect(result.html).not.toContain('<svg')
    expect(result.html).toContain('<mpvoice voice_encode_fileid="MzAxTestVoice_123"')
    expect(result.html).toContain('测试音频')
    expect(result.html).toContain('当前版本以音频卡片与完整图文呈现')
  })

  it('同文音频场景继续使用独立 SVG ID', () => {
    const article = makeArticle()
    article.content.content = [createSvgSceneNode(createSvgScene('audio-cover')), createSvgSceneNode(createSvgScene('audio-cover'))]
    const html = exportWechatHtml(article).html
    const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), match => match[1])
    expect(ids.length).toBeGreaterThan(2)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
