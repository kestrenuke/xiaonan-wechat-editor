import type { BlockTemplate, SvgSceneConfig, SvgSceneItem, SvgSceneKind } from '../../types/article'
import { createSvgScene, createSvgSceneNode } from '../svgScene'
import { createAudioConfig } from '../audio'

function items(entries: Array<[string, string, string, boolean?]>): SvgSceneItem[] {
  return entries.map(([label, title, text, correct = false], index) => ({
    id: `item-${index + 1}`,
    label,
    title,
    text,
    image: '',
    hotspot: { x: 20 + (index % 3) * 30, y: index % 2 ? 65 : 35 },
    correct,
  }))
}

function template(id: string, name: string, description: string, kind: SvgSceneKind, patch: Partial<SvgSceneConfig> = {}): BlockTemplate {
  const config = createSvgScene(kind, { name, ...patch })
  return { id: `svg-${id}`, name, description, category: 'interactive', accent: config.accent, content: createSvgSceneNode(config) }
}

export const svgSceneTemplates: BlockTemplate[] = [
  template('expand', '点击伸长', '封面触发后展开完整图文，适合揭秘、FAQ 与活动规则', 'expand', {
    title: '答案，藏在这一层下面', subtitle: '点击封面，展开完整内容。', triggerLabel: '点击展开', intent: '用一次主动点击制造信息揭示的节奏',
  }),
  template('expand-toggle', '往返伸缩', '可反复展开与收起，适合分类详情和选择反馈', 'expand', {
    title: '想了解哪一部分？', subtitle: '展开阅读，也可以随时收起。', triggerLabel: '展开 / 收起', collapsible: true, intent: '让读者控制信息密度，避免长内容一次铺开',
  }),
  template('switch', '点击切换', '连续点击切换画面与文案，适合前后对比和产品配色', 'switch', {
    title: '换一种视角看产品', triggerLabel: '点击切换', accent: '#2563eb', intent: '用连续状态对比突出不同卖点',
  }),
  template('selector', '无限选择器', '选项卡可反复切换并保留内容，适合系列介绍和年度报告', 'selector', {
    title: '选择你关心的篇章', triggerLabel: '选择分类', accent: '#0f9f83', intent: '将并列信息压缩为可反复探索的选择器',
  }),
  template('swiper', '左右滑动', '2–6 组图文横向浏览，带页码和明确滑动提示', 'swiper', {
    title: '左右滑动，继续发现', triggerLabel: '左右滑动', direction: 'horizontal', accent: '#e06b45', intent: '用横向空间承载同层级图文与图集',
  }),
  template('popup', '多热区弹窗', '点击画面不同位置弹出细节，适合展品、地图和产品拆解', 'popup', {
    title: '画面里藏着三个细节', subtitle: '点击发光热区，查看对应说明。', triggerLabel: '点击热区', accent: '#c58a18', intent: '让读者主动探索画面中的细节与彩蛋',
  }),
  template('parallax-vertical', '纵向视差', '前后景随滚动差速移动，适合品牌故事和沉浸长卷', 'parallax', {
    title: '向下，进入故事深处', triggerLabel: '上下滚动', direction: 'vertical', accent: '#4557b8', intent: '用前后景差速建立空间和叙事深度',
  }),
  template('parallax-horizontal', '横向视差', '横向前景与背景错位移动，适合宽幅场景与产品发布', 'parallax', {
    title: '横越这一幅品牌长卷', triggerLabel: '左右滑动', direction: 'horizontal', accent: '#087e8b', intent: '用横向视差展开宽幅场景',
  }),
  template('sequence', '轨迹接伸长', '光点沿路径行进并逐段揭示内容，适合路线、流程和故事', 'sequence', {
    title: '沿着这条线，抵达答案', triggerLabel: '播放轨迹', duration: 900, accent: '#d64c78', intent: '用路径与时间线串联连续章节',
  }),
  template('quiz', '答题结果', '选择后立即反馈答案与解释，适合轻测试和互动科普', 'quiz', {
    title: '哪一种内容更适合用弹窗？', subtitle: '选择答案后立即查看解析。', triggerLabel: '选择答案', accent: '#7b61c9', intent: '用即时反馈帮助读者理解互动设计',
    items: items([
      ['A', '在产品细节图中设置多个热区', '正确。弹窗适合承载位置明确、按需查看的细节信息。', true],
      ['B', '把所有正文都改成不断闪烁的文字', '持续动画会干扰阅读，应只在必要时使用短动效。', false],
      ['C', '隐藏所有触发提示，让读者猜测', '清晰触发提示能降低误触，让互动更容易被发现。', false],
    ]),
  }),
  template('selector-expand', '选择器＋伸缩', '选择分类后展开或收起详情，适合年度报告与产品系列', 'selector-expand', {
    title: '选择篇章，展开你的答案', triggerLabel: '选择并展开', accent: '#168a78', intent: '把分类探索与信息收展连成连续动作', collapsible: true,
  }),
  template('switch-expand', '切换＋自动伸长', '切换反馈后展开完整信息，适合答题、盲盒与对比', 'switch-expand', {
    title: '先选一种可能，再揭开全貌', triggerLabel: '切换画面', accent: '#dd6650', intent: '先制造状态变化，再展开完整信息',
  }),
  template('parallax-popup', '视差＋热区弹窗', '滚动探索前后景并打开细节，适合展馆、地图和产品拆解', 'parallax-popup', {
    title: '进入展区，发现画面里的细节', triggerLabel: '滚动并点击热区', accent: '#4856a8', intent: '用视差建立空间，再用弹窗承载细节',
  }),
  template('sequence-expand', '轨迹＋多段伸长', '路径播放结束后展开完整内容，适合流程与故事长卷', 'sequence-expand', {
    title: '沿着路径，逐段抵达完整故事', triggerLabel: '开始旅程', accent: '#cc4f7b', intent: '用轨迹节奏串联章节并揭示结果',
  }),
  template('quiz-poster', '答题＋结果海报', '回答后生成可保存的结果页，适合测试与节庆传播', 'quiz-poster', {
    title: '哪一种互动最适合产品细节？', subtitle: '答对后生成你的互动设计结果海报。', triggerLabel: '选择答案', accent: '#7752b8', intent: '把即时反馈转化为可传播的结果页',
    items: items([
      ['A', '视差中的热区弹窗', '你选择了空间探索型互动：先建立场景，再让读者主动发现细节。', true],
      ['B', '无限闪烁正文', '动效需要服务内容，持续闪烁并不是有效的互动设计。', false],
      ['C', '隐藏全部操作提示', '好的互动需要明确提示，而不是让读者反复猜测。', false],
    ]),
  }),
  template('unlock-media', '密码解锁＋媒体', '输入正确密码后展示图片、音频或视频，适合剧情与任务', 'unlock-media', {
    title: '输入线索中的幸运数字', subtitle: '选择正确数字，解锁隐藏的媒体内容。', triggerLabel: '选择密码', accent: '#b47b18', intent: '用轻量解锁串联悬念与媒体奖励', mediaUrl: '',
    items: items([
      ['0', '数字 0', '这条线索还不完整，再试试其他数字。', false],
      ['2', '数字 2', '很接近了，但真正的幸运数字还藏在后面。', false],
      ['6', '数字 6', '密码正确。隐藏的图片、音频或视频已经解锁。', true],
    ]),
  }),
  template('countdown', '翻牌倒计时', '数字翻牌与圆环描边依次倒数，适合跨年、发布和开幕', 'countdown', {
    title: '最后一次倒数，然后一起出发', subtitle: '点击开始，迎接新的章节。', triggerLabel: '开始倒计时', accent: '#d4a72c', duration: 900, intent: '用数字翻牌和圆环进度制造节点仪式感',
    items: items([
      ['3', '准备', '整理过去一年的收获，准备迎接新的篇章。'],
      ['2', '同行', '和重要的人一起，等待这个值得记住的时刻。'],
      ['1', '抵达', '新的一年正式开启，让愿望进入新的行动。'],
    ]),
  }),
  template('fireworks', '火箭烟花绽放', '火箭升空、烟花放射与祝福浮现，适合跨年和节庆彩蛋', 'fireworks', {
    title: '点击火箭，让愿望升空', subtitle: '点燃跨年烟花，收藏这一刻的祝福。', triggerLabel: '点燃烟花', accent: '#e8b63e', duration: 900, intent: '用位移动画和放射序列完成节庆情绪高潮',
    items: items([
      ['WISH 01', '向新而行', '愿每一次出发，都有值得奔赴的方向。'],
      ['WISH 02', '共同抵达', '愿所有同行，都在新的高处相遇。'],
      ['WISH 03', '所愿皆成', '愿写下的愿望，都能成为接下来的行动。'],
    ]),
  }),
  template('draw-line', '光轨描边叙事', '路径描边、光点移动与章节依次浮现，适合年度回顾和品牌故事', 'draw-line', {
    title: '沿着光的轨迹，走向下一年', subtitle: '点击描绘时间线，让故事依次出现。', triggerLabel: '描绘时间轨迹', accent: '#7257e8', duration: 1200, intent: '用路径描边串联年度节点和未来章节',
    items: items([
      ['2026', '积累｜把每一步连成光', '回顾这一年的关键进展，让零散成果形成清晰叙事。'],
      ['NOW', '此刻｜与同行者相遇', '在此刻留下感谢和祝福，让用户成为故事的一部分。'],
      ['2027', '向新｜打开下一章', '把新的愿望写进计划，让未来从一个明确行动开始。'],
    ]),
  }),
  template('audio-vinyl', '黑胶唱片播放器', '可配置封面与真实音频；需 HTTPS 试听地址，公众号音频代码单独导入', 'audio-player', {
    name: '黑胶唱片 · 音乐播放器', title: '让这一章，拥有自己的主题曲', subtitle: '点击唱片开始试听，再次点击暂停。', triggerLabel: '点击唱片', accent: '#b76e4b', intent: '用真实播放状态驱动唱片旋转与唱针反馈',
    audio: createAudioConfig({ style: 'vinyl', themeColor: '#b76e4b', title: '把新年的第一段声音送给你', artist: '小南电台 · 新年特别企划', hint: '点击唱片播放，再次点击暂停', durationLabel: 'NEW YEAR SINGLE' }),
    items: items([['A SIDE', '新年主题曲', '配置音频标题、歌手、封面和 HTTPS 试听地址，唱片只在真实播放时旋转。']]),
  }),
  template('audio-podcast', '极简播客播放器', '真实进度与拖动定位；适合访谈、节目笔记和品牌故事', 'audio-player', {
    name: '极简播客 · 节目播放器', title: '一段声音，展开一次深度对谈', subtitle: '播放、暂停与进度均来自真实音频状态。', triggerLabel: '播放节目', accent: '#3478d4', intent: '以真实媒体时间轴承载长音频与节目信息',
    audio: createAudioConfig({ style: 'podcast', themeColor: '#3478d4', title: '与创作者聊聊：如何把想法变成作品', artist: '小南播客 · 第 027 期', durationLabel: 'EPISODE 027', hint: '点击播放节目，可拖动真实音频进度' }),
    items: items([['SHOW NOTES', '本期节目笔记', '在这里补充嘉宾、时间轴和核心观点；真实时长读取后显示，未加载时不伪造进度。']]),
  }),
  template('audio-radio', '新年电台播放器', '频段、声波与节庆视觉；适合跨年祝福、年度歌单和企划宣传', 'audio-player', {
    name: '新年电台 · 节庆播放器', title: 'FM 2027，正在为你播出新年愿望', subtitle: '调频到新年电台，听见下一段故事。', triggerLabel: '收听电台', accent: '#d4a72c', intent: '用频段和真实播放声波建立节日仪式感',
    audio: createAudioConfig({ style: 'radio', themeColor: '#d4a72c', title: '向新而行：2027 新年声音企划', artist: '小南电台 · 跨年特别节目', durationLabel: 'FM 2027', hint: '点击收听，声波随真实播放状态起伏' }),
    items: items([['ON AIR', '新年特别节目', '将声音祝福、年度回顾和未来愿望编排成一段专属电台节目。']]),
  }),
  template('audio-cover-play', '点击封面＋播放音频', '点击封面揭示节目内容并试听；公众号端保留音频卡片与降级说明', 'audio-cover', {
    name: '封面揭示 · 音频互动', title: '封面背后，藏着一段新年祝福', subtitle: '点击封面，显示声音内容并开始试听。', triggerLabel: '点击封面播放', accent: '#b76e4b', intent: '将封面揭示与真实音频播放合成一次主动操作',
    audio: createAudioConfig({ style: 'vinyl', themeColor: '#b76e4b', title: '写给每一位同行者的新年声音信', artist: '小南电台 · 声音祝福', hint: '点击封面，听见祝福' }),
    items: items([['VOICE LETTER', '声音信已经开启', '把祝福、感谢或品牌故事放在这里，让读者在听见声音的同时读到核心内容。']]),
  }),
  template('audio-switch-play', '点击换图＋播放音频', '切换企划篇章并播放同一段配乐；适合歌单、故事和章节导览', 'audio-switch', {
    name: '换图叙事 · 音频互动', title: '换一个篇章，继续听见这个故事', subtitle: '每次点击切换内容，并主动触发音频。', triggerLabel: '点击换图播放', accent: '#5142b9', intent: '用连续画面变化配合背景音乐或章节声音',
    audio: createAudioConfig({ style: 'radio', themeColor: '#5142b9', title: '新年三章：回顾、相遇与出发', artist: '小南电台 · 企划配乐', hint: '点击切换篇章并播放配乐' }),
    items: items([
      ['CHAPTER 01', '回顾｜声音里的年度记忆', '用第一段声音串起年度照片、关键时刻与共同记忆。'],
      ['CHAPTER 02', '相遇｜把同行者写进节目', '切换到人物与故事篇章，让声音成为连接彼此的内容线索。'],
      ['CHAPTER 03', '出发｜把愿望留在下一章', '最后切换到未来计划，用明确行动承接情绪高点。'],
    ]),
  }),
  template('audio-expand-play', '点击展开＋播放音频', '展开歌单、节目笔记或执行清单，同时触发音频试听', 'audio-expand', {
    name: '展开笔记 · 音频互动', title: '展开节目单，听见完整企划', subtitle: '点击展开声音内容，再次点击收起并暂停。', triggerLabel: '点击展开播放', accent: '#16856b', collapsible: true, intent: '将信息收展与声音播放组合成可控阅读节奏',
    audio: createAudioConfig({ style: 'podcast', themeColor: '#16856b', title: '新年声浪企划：完整节目单', artist: '小南播客 · 特别篇', hint: '展开节目单并播放，收起时暂停' }),
    items: items([
      ['TRACK 01', '开场｜我们一起走过的这一年', '用简短回顾建立共同记忆，说明本次声音企划的主题。'],
      ['TRACK 02', '对谈｜三个关于新年的回答', '放置嘉宾观点、用户故事或企划核心内容，形成完整节目笔记。'],
      ['TRACK 03', '尾声｜把祝福变成下一次行动', '以参与方式、活动时间或项目入口收尾，承接读者下一步行动。'],
    ]),
  }),
]
