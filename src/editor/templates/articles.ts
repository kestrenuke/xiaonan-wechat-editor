import type { JSONContent } from '@tiptap/core'
import type { ArticleTemplate, SvgSceneConfig } from '../../types/article'
import { blockTemplates } from './blocks'
import { svgSceneTemplates } from './svgScenes'
import { createAudioConfig } from '../audio'

const paragraph = (text: string): JSONContent => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const parts = (ids: string[]) => ids.map(id => structuredClone(blockTemplates.find(item => item.id === id)!.content))
const scenes = (ids: string[]) => ids.map(id => structuredClone(svgSceneTemplates.find(item => item.id === id)!.content))
function blockWith(id: string, texts: string[]): JSONContent {
  const node = structuredClone(blockTemplates.find(item => item.id === id)!.content)
  let index = 0
  const walk = (current: JSONContent) => {
    if (current.type === 'text' && index < texts.length) current.text = texts[index++]
    current.content?.forEach(walk)
  }
  walk(node)
  return node
}
function sceneWith(id: string, patch: Partial<SvgSceneConfig>, entries: Array<[string, string, string, boolean?]>): JSONContent {
  const node = structuredClone(svgSceneTemplates.find(item => item.id === id)!.content)
  const config = node.attrs!.config as SvgSceneConfig
  const items = entries.map(([label, title, text, correct = false], index) => ({ ...config.items[index], label, title, text, correct }))
  node.attrs!.config = { ...config, ...patch, items }
  return node
}

export const articleTemplates: ArticleTemplate[] = [
  {
    id: 'knowledge', name: '知识分享', description: '观点、要点、步骤和总结，适合干货长文', accent: '#7257e8',
    content: { type: 'doc', content: [
      ...parts(['heading-line']), paragraph('用一个清晰的开场告诉读者，这篇文章能为他们解决什么问题。'),
      ...parts(['card-soft']), paragraph('在这里展开正文。每个段落集中表达一个意思，让读者能够轻松地跟随你的思路。'),
      ...parts(['heading-bracket', 'steps-list', 'quote-left', 'follow-pill']),
    ] },
  },
  {
    id: 'story', name: '生活随笔', description: '留白与寄语，适合故事、旅行和生活记录', accent: '#c64f78',
    content: { type: 'doc', content: [
      ...parts(['heading-spark']), paragraph('故事往往从一个很小的瞬间开始。写下那一天的光、风，以及你想留住的心情。'),
      ...parts(['quote-center', 'divider-star']), paragraph('继续讲述你的故事。不必急于给出答案，让细节自然地带着读者向前走。'),
      ...parts(['heading-center', 'card-minimal', 'follow-share']),
    ] },
  },
  {
    id: 'event', name: '活动通知', description: '信息卡、时间线与提醒，适合课程和活动', accent: '#16856b',
    content: { type: 'doc', content: [
      ...parts(['heading-center']), paragraph('用一句话说明活动主题、亮点，以及为什么值得参加。'),
      ...parts(['card-list', 'notice-important', 'steps-timeline', 'divider-line', 'follow-pill']),
    ] },
  },
  {
    id: 'launch', name: '产品发布', description: '亮点、功能与行动引导，适合新品和功能上线', accent: '#3478d4',
    content: { type: 'doc', content: [
      ...parts(['heading-center']), paragraph('今天，我们正式向你介绍这款新产品。它从一个真实的需求出发，希望帮你把复杂的事情做得更简单。'),
      ...parts(['card-minimal', 'divider-dots', 'heading-line', 'card-list']), paragraph('每一处细节都经过反复打磨。你可以从最核心的功能开始，逐步探索它带来的改变。'),
      ...parts(['notice-dashed', 'follow-pill']),
    ] },
  },
  {
    id: 'career', name: '招聘启事', description: '岗位亮点、职责和要求清晰呈现', accent: '#7257e8',
    content: { type: 'doc', content: [
      ...parts(['heading-bracket']), paragraph('我们正在寻找一位愿意一起把事情做好的伙伴。如果你认同我们的方向，欢迎把你的作品和故事发给我们。'),
      ...parts(['card-soft', 'heading-line', 'steps-check', 'card-list', 'notice-important', 'follow-share']),
    ] },
  },
  {
    id: 'course', name: '课程招生', description: '课程收获、安排和报名须知一站式呈现', accent: '#d86745',
    content: { type: 'doc', content: [
      ...parts(['heading-spark']), paragraph('一门好课程，不只传递知识，更应该帮助你完成一次真实的进步。'),
      ...parts(['card-list', 'heading-center', 'steps-timeline', 'quote-left', 'notice-important', 'follow-pill']),
    ] },
  },
  {
    id: 'local-guide', name: '探店推荐', description: '体验、亮点与实用信息，适合餐饮和城市生活', accent: '#c64f78',
    content: { type: 'doc', content: [
      ...parts(['heading-spark']), paragraph('在街角遇见一家小店，推门进去，才发现这里藏着今天最惊喜的味道。'),
      ...parts(['quote-center', 'card-soft', 'heading-line', 'card-list', 'notice-dashed', 'divider-star', 'follow-share']),
    ] },
  },
  {
    id: 'review', name: '年度复盘', description: '成绩、经验和下一步计划，适合个人与团队总结', accent: '#26272b',
    content: { type: 'doc', content: [
      ...parts(['heading-center']), paragraph('回头看这一年，真正值得记录的，不只是完成了什么，还有我们如何面对变化。'),
      ...parts(['card-list', 'heading-line', 'card-minimal', 'steps-check', 'quote-left', 'divider-line', 'follow-share']),
    ] },
  },
  {
    id: 'books', name: '书单推荐', description: '推荐理由与阅读收获，适合书单和知识栏目', accent: '#8b5e4a',
    content: { type: 'doc', content: [
      ...parts(['heading-bracket']), paragraph('读书的意义，有时不是立刻找到答案，而是让我们多一种理解世界的方式。'),
      ...parts(['card-soft', 'quote-left', 'divider-dots', 'card-minimal', 'steps-check', 'follow-share']),
    ] },
  },
  {
    id: 'interview', name: '人物访谈', description: '人物介绍、问答和观点，适合深度人物内容', accent: '#16856b',
    content: { type: 'doc', content: [
      ...parts(['heading-center']), paragraph('这次，我们与一位长期专注自己领域的创作者聊了聊，关于选择、坚持，也关于那些不为人知的时刻。'),
      ...parts(['card-minimal', 'quote-left', 'heading-line']), paragraph('Q：是什么让你开始走上这条道路？'), paragraph('A：在这里写下受访者的回答，保留真实语气，让人物自己讲述。'),
      ...parts(['quote-center', 'follow-pill']),
    ] },
  },
  {
    id: 'visual-launch', name: '沉浸新品发布', description: '全屏封面、数据亮点与视觉节奏的高级模板', accent: '#5142b9',
    content: { type: 'doc', content: [
      ...parts(['cover-immersive']), paragraph('我们相信，真正好的产品，会从每一个细节开始改变体验。'),
      ...parts(['poster-kinetic', 'stats-panel', 'heading-line', 'card-list', 'compare-panel', 'follow-pill']),
    ] },
  },
  {
    id: 'visual-review', name: '视觉年度总结', description: '极光开场、时间线和成果数据的视觉化复盘', accent: '#16856b',
    content: { type: 'doc', content: [
      ...parts(['cover-aurora']), paragraph('这一年，我们把一个个想法变成行动，也把一次次行动变成值得记录的成果。'),
      ...parts(['stats-panel', 'timeline-visual', 'quote-center', 'poster-kinetic', 'follow-share']),
    ] },
  },
  {
    id: 'marketing', name: '产品种草', description: '亮点、口碑、数据与行动引导，适合好物和品牌推荐', accent: '#d86745',
    content: { type: 'doc', content: [
      ...parts(['cover-minimal']), paragraph('先告诉读者为什么值得花时间了解这件产品，它解决了什么真实问题。'),
      ...parts(['card-quote', 'list-grid', 'stats-three', 'compare-card', 'notice-info', 'follow-cta']),
    ] },
  },
  {
    id: 'health', name: '健康生活', description: '习惯清单、常见疑问与温和提醒，适合生活方式内容', accent: '#16856b',
    content: { type: 'doc', content: [
      ...parts(['heading-spark']), paragraph('好的改变不需要一次做到完美，先从一个能坚持的小习惯开始。'),
      ...parts(['card-soft', 'steps-check', 'card-qa', 'quote-mark', 'follow-comment']),
    ] },
  },
  {
    id: 'official', name: '公告通知', description: '规则提醒、安排节点与完成状态，适合正式通知', accent: '#3478d4',
    content: { type: 'doc', content: [
      ...parts(['heading-outline']), paragraph('这里说明公告主题、适用范围，以及读者需要重点关注的信息。'),
      ...parts(['notice-warning', 'steps-list', 'timeline-event', 'notice-success', 'follow-comment']),
    ] },
  },
  {
    id: 'workflow', name: '方法流程', description: '编号步骤、对比取舍和要点总结，适合 SOP 与经验方法', accent: '#7257e8',
    content: { type: 'doc', content: [
      ...parts(['heading-number']), paragraph('把一套方法拆成可执行的步骤，读者才能照着落地。'),
      ...parts(['card-number', 'steps-list', 'list-grid', 'compare-card', 'quote-left', 'follow-share']),
    ] },
  },
  {
    id: 'portfolio', name: '人物专栏', description: '名片、问答、成果与互动收尾，适合作者和嘉宾介绍', accent: '#8b5e4a',
    content: { type: 'doc', content: [
      ...parts(['cover-minimal']), paragraph('用一段简短开场让读者认识这个人，以及他正在关注和分享什么。'),
      ...parts(['card-profile', 'heading-line', 'card-qa', 'stats-hero', 'follow-comment']),
    ] },
  },
  {
    id: 'svg-product-launch', name: '互动新品发布', description: '卖点切换、详情展开与产品热区，适合新品和功能发布', accent: '#dd6650',
    content: { type: 'doc', content: [
      ...parts(['cover-immersive']), paragraph('这一次，不只是一张海报。切换产品状态，展开你关心的细节。'),
      ...scenes(['svg-switch-expand', 'svg-selector-expand']), ...parts(['stats-three', 'heading-line']),
      paragraph('每一个热区都对应一个真实卖点。替换占位文案和图片，即可组成自己的产品探索页。'),
      ...scenes(['svg-parallax-popup']), ...parts(['follow-cta']),
    ] },
  },
  {
    id: 'svg-annual-report', name: '互动年度报告', description: '章节选择、视差长卷和结果海报，适合年度总结与数据报告', accent: '#168a78',
    content: { type: 'doc', content: [
      ...parts(['cover-aurora']), paragraph('选择你关心的篇章，让这一年的成果按你的节奏展开。'),
      ...scenes(['svg-selector-expand']), ...parts(['stats-panel', 'timeline-visual']),
      ...scenes(['svg-parallax-vertical', 'svg-quiz-poster']), ...parts(['follow-share']),
    ] },
  },
  {
    id: 'svg-brand-gallery', name: '互动品牌展馆', description: '轨迹导览、视差展品与密码彩蛋，适合展馆和品牌故事', accent: '#4856a8',
    content: { type: 'doc', content: [
      ...parts(['cover-minimal']), paragraph('沿着导览路线进入展馆，在前后景之间寻找展品和隐藏彩蛋。'),
      ...scenes(['svg-sequence-expand', 'svg-parallax-popup']), ...parts(['quote-center']),
      paragraph('密码解锁适合承载限定视频、语音或隐藏海报，请在右侧配置 HTTPS 媒体地址。'),
      ...scenes(['svg-unlock-media']), ...parts(['follow-pill']),
    ] },
  },
  {
    id: 'svg-cross-year-project', name: '跨年项目企划', description: '光轨描边、翻牌倒计时、火箭烟花与完整企划，适合跨年宣传和活动招募', accent: '#7257e8',
    content: { type: 'doc', content: [
      blockWith('cover-immersive', ['XIAONAN  /  2027 CROSS-YEAR PROJECT', '向新而行，共同抵达 2027', '跨年特别企划 · 项目宣传与互动传播方案']),
      paragraph('当时针走向新一年，我们想邀请你完成一次特别的共同抵达：看见过去一年的积累，也把新的愿望变成接下来的行动。'),
      sceneWith('svg-draw-line', {
        name: '2027 跨年光轨序章', title: '沿着光的轨迹，走向下一年', subtitle: '点击描绘时间线，让过去、此刻与未来依次出现。', triggerLabel: '开启跨年光轨', accent: '#d4a72c', duration: 1200, intent: '用原生 SVG 描边与光点运动开启跨年叙事',
      }, [
        ['2026', '积累｜把每一步连成光', '这一年的每次尝试与坚持，都成为继续向前的基础。'],
        ['NOW', '此刻｜与同行者相遇', '感谢每一位同行者，让项目的意义不止于成果本身。'],
        ['2027', '向新｜打开下一章', '新的时间轨迹已经展开，下一步从共同行动开始。'],
      ]),
      blockWith('heading-center', ['PART 01', '企划概览｜为什么是现在']),
      blockWith('card-minimal', ['PROJECT BRIEF', '以「向新而行」为统一主题，用一场内容、互动与行动相连的跨年企划，让项目被看见、被参与，也被记住。']),
      sceneWith('svg-selector-expand', {
        name: '跨年企划三维导览', title: '三个维度，读懂本次跨年企划', subtitle: '选择篇章，再展开你关心的项目细节。', triggerLabel: '选择并展开', accent: '#7257e8', intent: '将企划背景、目标和受众组织成可探索的章节',
      }, [
        ['01', '项目背景｜一次辞旧迎新的集体时刻', '跨年天然连接回顾、情绪与期待。我们以项目真实进展为基础，把年度成果、用户故事与未来计划放进同一条叙事线。'],
        ['02', '核心目标｜从看见到参与，再到行动', '先用高级视觉建立记忆，再用互动任务提升停留与分享，最后通过统一入口承接报名、咨询或社群转化。'],
        ['03', '目标受众｜写给每一位同行者', '面向老用户、潜在合作伙伴与即将认识我们的新朋友。不同篇章承接入门介绍、深度信息和参与方式。'],
      ]),
      blockWith('stats-three', ['12.31', '跨年传播节点', '3 大', '内容互动模块', '1 个', '统一转化入口']),
      sceneWith('svg-countdown', {
        name: '2027 跨年翻牌倒计时', title: '最后一次倒数，然后一起出发', subtitle: '点击翻牌，迎接属于我们的 2027。', triggerLabel: '开始跨年倒数', accent: '#d4a72c', duration: 700, intent: '用翻牌缩放与圆环描边形成跨年仪式感',
      }, [
        ['3', '准备｜收好这一年的积累', '把年度成果、用户故事与未来计划整理好，准备迎接新的篇章。'],
        ['2', '同行｜和重要的人一起等待', '邀请用户、伙伴与新朋友，共同等待这个值得记住的时刻。'],
        ['1', '抵达｜让愿望进入行动', '2027 正式开启，把写下的愿望变成接下来的真实计划。'],
      ]),
      blockWith('heading-center', ['PART 02', '核心创意｜把宣传变成一次探索']),
      sceneWith('svg-parallax-popup', {
        name: '跨年创意探索展区', title: '进入跨年现场，探索三大创意装置', subtitle: '滚动光影长卷，点击热区查看创意说明。', triggerLabel: '滚动并点击热区', accent: '#5142b9', intent: '用空间探索呈现项目主视觉、参与任务与传播彩蛋',
      }, [
        ['VISUAL', '光影主视觉｜让时间被看见', '以午夜蓝、极光紫和跨年金构建统一视觉。主海报、推文封面与分享卡片沿用同一套时间刻度。'],
        ['MISSION', '互动任务｜让每个人成为主角', '设置年度关键词、愿望留言与好友接力，让读者从旁观者变成企划内容的共同创作者。'],
        ['SURPRISE', '跨年彩蛋｜让分享自然发生', '在关键节点隐藏限定海报或媒体彩蛋，用可保存、可转发的结果承接社交传播。'],
      ]),
      sceneWith('svg-switch-expand', {
        name: '跨年传播状态切换', title: '同一主题，三种传播状态', subtitle: '切换画面，再展开对应的传播任务。', triggerLabel: '切换传播状态', accent: '#9b6bdb', intent: '用连续切换呈现情绪、社交与转化的递进关系',
      }, [
        ['01', '情绪共鸣｜先说一句“我懂你”', '以年度共同记忆和用户真实故事开场，让项目价值先被感知，再被理性理解。'],
        ['02', '社交参与｜把愿望变成接力', '用关键词海报、评论征集和好友分享形成轻量参与路径，让每次互动都有明确反馈。'],
        ['03', '行动转化｜给兴趣一个下一步', '在情绪高点之后提供报名、咨询或入群入口，减少跳转，让行动规则一眼可懂。'],
      ]),
      blockWith('heading-center', ['PART 03', '传播节奏｜从预热到跨年引爆']),
      sceneWith('svg-sequence-expand', {
        name: '跨年传播时间线', title: '沿着时间线，抵达跨年高光时刻', subtitle: '播放轨迹，查看预热、引爆与延续期安排。', triggerLabel: '播放跨年传播路径', accent: '#d4a72c', duration: 700, intent: '以时间线统一内容发布、互动引导与转化节奏',
        steps: [
          { id: 'step-1', trigger: 'click', action: 'sequence', target: 'warm-up', delay: 0, duration: 700 },
          { id: 'step-2', trigger: 'complete', action: 'show', target: 'countdown', delay: 700, duration: 700 },
          { id: 'step-3', trigger: 'complete', action: 'result', target: 'continuation', delay: 1400, duration: 700 },
        ],
      }, [
        ['WARM-UP', '12.23—12.28｜预热期：埋下一个期待', '发布概念海报与倒计时预告，逐步公开主题、参与方式和首个互动线索。'],
        ['COUNTDOWN', '12.29—12.31｜引爆期：共同抵达高光', '连续释放主推文、年度关键词和跨年彩蛋；在零点前后集中引导评论与分享。'],
        ['CONTINUE', '01.01—01.07｜延续期：把热度变成关系', '发布回顾与精选用户内容，承接报名、咨询和社群运营，并完成数据复盘。'],
      ]),
      blockWith('heading-center', ['PART 04', '执行分工｜让创意稳定落地']),
      blockWith('list-grid', ['内容组', '主视觉文案 / 预告 / 主推文', '运营组', '话题维护 / 评论 / 社群接力', '设计组', '互动场景 / 海报 / 跨年彩蛋', '转化组', '报名咨询 / 数据记录 / 复盘']),
      blockWith('compare-panel', ['传播前', '信息分散，用户看完即离开', '传播后', '探索—参与—分享—行动的完整路径']),
      sceneWith('svg-fireworks', {
        name: '2027 跨年愿望烟花', title: '点击火箭，让新年愿望升空', subtitle: '点燃跨年烟花，把祝福送给每一位同行者。', triggerLabel: '点燃跨年烟花', accent: '#e8b63e', duration: 800, intent: '用火箭位移、烟花放射与祝福浮现形成传播高潮',
      }, [
        ['WISH 01', '向新而行', '愿每一次出发，都有值得奔赴的方向。'],
        ['WISH 02', '共同抵达', '愿所有同行，都在新的高处相遇。'],
        ['WISH 03', '所愿皆成', '愿写下的愿望，都能成为接下来的行动。'],
      ]),
      blockWith('notice-important', ['※ 发布前检查', '替换项目时间、参与规则、联系方式与媒体地址；公众号后台及真机验收后再发布互动版。']),
      sceneWith('svg-quiz-poster', {
        name: '2027 跨年关键词海报', title: '领取你的 2027 跨年关键词', subtitle: '选出最符合本次企划的关键词，生成纪念海报。', triggerLabel: '选择关键词', accent: '#b47b48', intent: '把企划主题转化为可保存、可分享的跨年结果海报',
      }, [
        ['A', '向新而行', '你的 2027 关键词是「向新而行」：带着积累继续出发，也邀请更多同行者一起创造新的高光。', true],
        ['B', '原地等待', '新年更值得一次主动出发。试试选择「向新而行」，领取本次企划纪念海报。'],
        ['C', '独自闪光', '这场跨年企划更强调共同抵达。试试选择「向新而行」，看看你的企划关键词。'],
      ]),
      blockWith('follow-cta', ['加入我们，共同抵达 2027', '回复「跨年企划」获取项目参与方式与完整执行清单']),
      blockWith('follow-share', ['把这份期待分享给同行者', '点赞、在看或转发，一起写下新一年的第一句期待']),
    ] },
  },
  {
    id: 'svg-new-year-soundwave', name: '新年声浪企划', description: '新年电台、换图配乐、展开节目单与原生 SVG，适合跨年企划和声音营销', accent: '#d4a72c',
    content: { type: 'doc', content: [
      blockWith('cover-immersive', ['XIAONAN  /  2027 SOUNDWAVE PROJECT', '听见新年，让每一种期待都有回声', '新年声浪企划 · 声音内容 × 互动叙事 × 社交传播']),
      paragraph('如果新年有一段主题曲，它会怎样开始？我们把年度记忆、同行者的故事和未来愿望写进同一档电台，邀请你从一段声音进入完整企划。'),
      sceneWith('svg-draw-line', {
        name: '声浪企划光轨开场', title: '沿着声波的光轨，抵达 2027', subtitle: '点击描绘声音的时间线，让回顾、相遇与出发依次出现。', triggerLabel: '开启声浪光轨', accent: '#d4a72c', duration: 1200, intent: '用原生 SVG 光轨把声音企划转成可见的时间叙事',
      }, [
        ['REWIND', '回顾｜收藏这一年的回声', '把那些值得记住的时刻整理成声音素材，让年度回顾不止是一组数字。'],
        ['ON AIR', '相遇｜听见同行者的回答', '邀请用户、伙伴与创作者留下声音，让每个人都成为节目的一部分。'],
        ['NEXT', '出发｜把愿望变成下一段行动', '在片尾发布新一年计划与参与入口，让情绪继续转化为真实行动。'],
      ]),
      blockWith('heading-center', ['PART 01', '主电台｜用一段声音建立企划记忆']),
      sceneWith('svg-audio-radio', {
        name: 'FM 2027 新年主电台', title: 'FM 2027，正在播出你的新年愿望', subtitle: '配置主题曲或声音祝福，点击后由真实音频驱动电台声波。', triggerLabel: '收听主电台', accent: '#d4a72c', intent: '以节目主题曲建立企划统一听觉识别',
        audio: createAudioConfig({ style: 'radio', themeColor: '#d4a72c', title: '向新而行：2027 新年声浪主题曲', artist: '小南电台 · 跨年特别节目', durationLabel: 'FM 2027', hint: '点击收听，声波随真实播放状态起伏', fallback: '如果当前终端不支持联动，请使用音频卡片收听，并继续阅读完整企划。' }),
      }, [['ON AIR', '主节目已经开启', '在这里配置企划主题曲、声音祝福或年度口播，统一标题、封面与公众号音频。']]),
      blockWith('notice-info', ['音频配置提示', '先在右侧添加 HTTPS 试听地址，用于编辑器真实播放测试；再导入公众号音频代码。两种配置各自独立，发布前请完成真机验收。']),
      sceneWith('svg-audio-switch-play', {
        name: '声浪三章换图配乐', title: '切换三个篇章，听见企划的不同侧面', subtitle: '每次点击切换内容并主动播放配乐，画面与声音共同推进故事。', triggerLabel: '切换篇章播放', accent: '#7257e8', intent: '用换图与音频把项目内容组织成三个连续篇章',
        audio: createAudioConfig({ style: 'radio', themeColor: '#7257e8', title: '声浪三章：回顾、同行与出发', artist: '小南电台 · 企划配乐', durationLabel: 'THREE CHAPTERS', hint: '点击换图，继续播放这一章', fallback: '静态模式下仍可完整阅读三个篇章，并使用音频卡片播放配乐。' }),
      }, [
        ['CHAPTER 01', '回顾｜这一年，哪些瞬间值得重播', '以真实项目进展和用户故事为素材，挑选三个最有共鸣的年度瞬间，配合同一段主题音乐形成连续记忆。'],
        ['CHAPTER 02', '同行｜把伙伴的声音放进来', '邀请用户、团队成员或合作伙伴录制一句回答，让企划从单向宣传变成共同表达。'],
        ['CHAPTER 03', '出发｜下一年，我们想一起完成什么', '公开一个清晰的新年目标和参与方式，让读者在声音尾声知道自己可以如何加入。'],
      ]),
      blockWith('heading-center', ['PART 02', '企划导览｜目标、受众与核心创意']),
      sceneWith('svg-selector-expand', {
        name: '声浪企划三维导览', title: '选择维度，展开这次声音企划的完整逻辑', subtitle: '先建立内容策略，再让音频与互动为策略服务。', triggerLabel: '选择并展开', accent: '#5142b9', intent: '用可探索章节说明企划定位而非堆砌技术效果',
      }, [
        ['GOAL', '核心目标｜让项目被听见，也被记住', '用统一主题曲和声音符号建立识别，用互动篇章提升阅读参与，最后以明确入口承接报名、咨询或社群转化。'],
        ['AUDIENCE', '目标受众｜老朋友、新伙伴与未来同行者', '老用户听到共同记忆，新伙伴理解项目价值，未来同行者获得低门槛参与方式；不同篇章对应不同信息深度。'],
        ['CREATIVE', '核心创意｜把一篇推文做成一档电台', '光轨是节目片头，主电台是主题曲，换图是三个章节，节目单是深度笔记，烟花与关键词海报负责传播收尾。'],
      ]),
      blockWith('stats-three', ['1 档', '新年主题电台', '3 章', '声音内容叙事', '8 组', '完整 SVG 场景']),
      sceneWith('svg-countdown', {
        name: '声浪上线翻牌倒计时', title: '倒数三拍，新年节目正式开播', subtitle: '点击翻牌，让上线节点成为一场共同仪式。', triggerLabel: '开始开播倒数', accent: '#d4a72c', duration: 700, intent: '将节目上线时间与跨年倒数结合',
      }, [
        ['3', '预热｜放出第一段声音线索', '发布 15 秒声音预告和主视觉海报，邀请读者猜测今年的电台主题。'],
        ['2', '同行｜收集来自用户的回答', '在评论或社群征集一句话声音祝福，精选内容进入正式节目。'],
        ['1', '开播｜在跨年夜共同收听', '主推文、主题曲与互动任务同步上线，集中引导收听、评论和分享。'],
      ]),
      blockWith('heading-center', ['PART 03', '节目单｜用深度内容承接声音情绪']),
      sceneWith('svg-audio-expand-play', {
        name: '展开声浪节目单', title: '展开完整节目单，听见每一段的安排', subtitle: '点击展开节目笔记并播放；收起时暂停，让阅读节奏由读者掌握。', triggerLabel: '展开节目单播放', accent: '#16856b', collapsible: true, intent: '用音频和节目笔记同时服务轻阅读与深度阅读',
        audio: createAudioConfig({ style: 'podcast', themeColor: '#16856b', title: '新年声浪企划：完整节目单', artist: '小南播客 · 2027 特别篇', durationLabel: 'SHOW NOTES', hint: '展开节目单并播放，收起时暂停', fallback: '静态模式下完整展开节目单，音频通过公众号音频卡片播放。' }),
      }, [
        ['TRACK 01', '00:00 开场｜我们一起走过的这一年', '用三段真实故事快速建立共同记忆，同时说明本次企划为什么值得被听见。'],
        ['TRACK 02', '02:10 对谈｜关于新年的三个回答', '邀请三位同行者回答“最想留下什么、最想感谢谁、最想开始什么”，形成节目主体。'],
        ['TRACK 03', '06:30 尾声｜把祝福变成下一次行动', '公开项目新计划、参与时间和统一入口，让声音祝福落到可以执行的行动清单。'],
      ]),
      blockWith('list-grid', ['内容组', '声音采访 / 文案 / 节目笔记', '设计组', '电台视觉 / 封面 / 光轨烟花', '运营组', '声音征集 / 评论 / 社群接力', '转化组', '参与入口 / 数据记录 / 复盘']),
      sceneWith('svg-fireworks', {
        name: '声浪愿望烟花', title: '点击火箭，让每一句祝福都有回声', subtitle: '点燃新年烟花，把电台里的祝愿送给每一位同行者。', triggerLabel: '点燃声浪烟花', accent: '#e8b63e', duration: 800, intent: '用原生 SVG 粒子与祝福完成企划情绪高潮',
      }, [
        ['WISH 01', '愿你的声音被听见', '每一个真诚表达，都值得一次认真聆听。'],
        ['WISH 02', '愿每段同行有回声', '那些一起走过的路，会成为下一次出发的底气。'],
        ['WISH 03', '愿所有期待有下文', '把新年愿望写进计划，让祝福变成真实进展。'],
      ]),
      sceneWith('svg-quiz-poster', {
        name: '声浪关键词海报', title: '领取你的 2027 声浪关键词', subtitle: '选择最符合本次企划的关键词，生成可保存的纪念海报。', triggerLabel: '选择关键词', accent: '#b47b48', intent: '把节目参与转化为可保存和分享的传播结果',
      }, [
        ['A', '有回声', '你的 2027 声浪关键词是「有回声」：愿每次真诚表达都得到回应，也愿我们一起把期待变成进展。', true],
        ['B', '静音等待', '这场企划更希望主动表达。试试选择「有回声」，领取你的新年声音海报。'],
        ['C', '独自播放', '声音因为分享而产生连接。试试选择「有回声」，看看本次企划的专属关键词。'],
      ]),
      blockWith('notice-important', ['※ 发布前检查', '替换节目音频、封面、播出时间与参与规则；完成公众号后台保存、iOS/Android 微信音频播放和深色模式验收后再发布。']),
      blockWith('follow-cta', ['回复「声浪企划」，加入新年电台', '获取声音征集方式、完整节目单与项目参与入口']),
      blockWith('follow-share', ['把这段新年频率分享给同行者', '点赞、在看或转发，让每一份真诚期待都有回声']),
    ] },
  },
]
