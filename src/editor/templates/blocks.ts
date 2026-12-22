import type { JSONContent } from '@tiptap/core'
import type { BlockKind, BlockTemplate, BlockVariant } from '../../types/article'

const text = (value: string, marks?: { type: string; attrs?: Record<string, unknown> }[]) => ({ type: 'text', text: value, marks })
const paragraph = (value: string, strong = false): JSONContent => ({ type: 'paragraph', content: [text(value, strong ? [{ type: 'bold' }] : undefined)] })
const block = (kind: BlockVariant, ...content: JSONContent[]): JSONContent => ({ type: 'wechatBlock', attrs: { kind, themeColor: '' }, content })
const list = (ordered: boolean, items: string[]): JSONContent => ({ type: ordered ? 'orderedList' : 'bulletList', attrs: ordered ? { start: 1 } : undefined, content: items.map(item => ({ type: 'listItem', content: [paragraph(item)] })) })
const meta = (id: string, name: string, category: BlockKind, description: string, accent: string, variant?: BlockVariant) => ({ id, name, category, description, accent, variant })

export const blockTemplates: BlockTemplate[] = [
  { ...meta('heading-line', '简约下划线', 'heading', '克制通用的章节标题', '#7257e8'), content: block('heading', paragraph('01  写下你的章节标题', true)) },
  { ...meta('heading-bracket', '书名号标题', 'heading', '适合文化与阅读主题', '#8b5e4a'), content: block('heading', paragraph('「 这里是一行好标题 」', true)) },
  { ...meta('heading-center', '居中序号', 'heading', '编号清晰的长文分段', '#3478d4'), content: block('heading', paragraph('PART 02', true), paragraph('把重要的话写在这里')) },
  { ...meta('heading-spark', '灵感标题', 'heading', '轻松活泼的内容开场', '#d86745'), content: block('heading', paragraph('✦  今日份灵感  ✦', true)) },
  { ...meta('heading-outline', '描边序号标题', 'heading', '边框收束，适合观点段落', '#7257e8', 'heading-outline'), content: block('heading-outline', paragraph('一个值得展开的小节', true)) },
  { ...meta('heading-number', '大号数字标题', 'heading', '强化章节节奏与记忆点', '#3478d4', 'heading-number'), content: block('heading-number', paragraph('03', true), paragraph('写下本章标题')) },

  { ...meta('card-soft', '柔和卡片', 'card', '承载一段重点正文', '#7257e8'), content: block('card', paragraph('一个值得注意的小标题', true), paragraph('把需要强调的内容放进卡片。点击这里即可直接修改文字，让重点信息更易被看见。')) },
  { ...meta('card-minimal', '极简信息卡', 'card', '适合观点与知识总结', '#26272b'), content: block('card', paragraph('KEY POINT', true), paragraph('好的排版不是装饰，而是帮助读者更快理解你的表达。')) },
  { ...meta('card-list', '要点清单', 'card', '三项重点一目了然', '#16856b'), content: block('card', paragraph('本期的三个重点', true), list(false, ['第一个值得记住的要点', '第二个值得记住的要点', '第三个值得记住的要点'])) },
  { ...meta('card-quote', '金句卡片', 'card', '把核心观点单独放大', '#c64f78', 'card-quote'), content: block('card-quote', paragraph('“好的表达，先让读者看见重点。”', true), paragraph('在这里补充一句解释或来源')) },
  { ...meta('card-profile', '人物名片', 'card', '人物介绍、头衔与一句话定位', '#8b5e4a', 'card-profile'), content: block('card-profile', paragraph('你的名字', true), paragraph('身份 / 所在领域'), paragraph('用一句话介绍这个人正在做什么，以及读者为什么会关注他。')) },
  { ...meta('card-qa', '问答卡片', 'card', '适合 FAQ、访谈和常见问题', '#3478d4', 'card-qa'), content: block('card-qa', paragraph('Q：读者最关心的问题是什么？', true), paragraph('A：在这里写出清晰、直接、容易理解的回答。')) },
  { ...meta('card-number', '编号要点卡', 'card', '三步以内的行动建议', '#16856b', 'card-number'), content: block('card-number', paragraph('01', true), paragraph('先确定最重要的目标'), paragraph('02', true), paragraph('再拆成可以执行的第一步')) },
  { ...meta('list-grid', '四宫格要点', 'card', '四个并列信息快速浏览', '#16856b', 'list-grid'), content: block('list-grid', paragraph('要点一', true), paragraph('简短说明'), paragraph('要点二', true), paragraph('简短说明'), paragraph('要点三', true), paragraph('简短说明'), paragraph('要点四', true), paragraph('简短说明')) },

  { ...meta('quote-left', '左侧引用', 'quote', '强调金句或他人观点', '#8b6f47'), content: block('quote', paragraph('“那些看似不起波澜的日复一日，会突然在某一天让人看到坚持的意义。”')) },
  { ...meta('quote-center', '居中寄语', 'quote', '适合情绪与故事表达', '#c64f78'), content: block('quote', paragraph('愿你的每一次出发，都有清风相伴。')) },
  { ...meta('quote-mark', '大引号引言', 'quote', '开场或转折处的强观点', '#7257e8', 'quote-mark'), content: block('quote-mark', paragraph('“把复杂的问题，拆成读者能看懂的一小步。”')) },

  { ...meta('notice-dashed', '虚线提示', 'notice', '温和地补充说明', '#3478d4'), content: block('notice', paragraph('小南提示', true), paragraph('这里可以放置补充资料、注意事项或一条温柔的提醒。')) },
  { ...meta('notice-important', '重要须知', 'notice', '活动时间与规则提醒', '#d86745'), content: block('notice', paragraph('※ 重要提醒', true), paragraph('请在发布前检查时间、地点、参与方式等关键信息。')) },
  { ...meta('notice-success', '完成状态提示', 'notice', '适合结果、进度与确认信息', '#16856b', 'notice-success'), content: block('notice-success', paragraph('✓ 已完成', true), paragraph('这件事已经完成，可以把结果、下一步或收获告诉读者。')) },
  { ...meta('notice-warning', '风险提醒', 'notice', '核对规则、价格和注意事项', '#d86745', 'notice-warning'), content: block('notice-warning', paragraph('⚠ 请留意', true), paragraph('发布前请核对时间、价格、规则、名额或链接是否准确。')) },
  { ...meta('notice-info', '资料补充', 'notice', '出处、背景和延伸阅读', '#3478d4', 'notice-info'), content: block('notice-info', paragraph('补充资料', true), paragraph('这里可以放出处、参考资料、延伸阅读，或读者需要知道的背景。')) },

  { ...meta('steps-list', '步骤清单', 'steps', '清晰呈现操作流程', '#16856b'), content: block('steps', paragraph('三步完成', true), list(true, ['准备你需要的素材', '完成核心内容的编辑', '检查并发布你的作品'])) },
  { ...meta('steps-timeline', '时间线', 'steps', '安排活动与行程', '#3478d4'), content: block('steps', paragraph('10:00  活动签到', true), paragraph('11:30  主题分享', true), paragraph('14:00  自由交流', true)) },
  { ...meta('steps-check', '完成清单', 'steps', '适合攻略与行动建议', '#7257e8'), content: block('steps', paragraph('✓ 明确今天最重要的一件事', true), paragraph('✓ 给专注留出完整时间', true), paragraph('✓ 在结束之前及时复盘', true)) },

  { ...meta('divider-dots', '三点半分割', 'divider', '轻盈的段落间隔', '#999ba8'), content: block('divider', paragraph('•••')) },
  { ...meta('divider-line', '细线分割', 'divider', '简洁自然的过渡', '#7257e8'), content: block('divider', paragraph('分割线')) },
  { ...meta('divider-star', '星芒分割', 'divider', '适合故事与文艺内容', '#d86745'), content: block('divider', paragraph('✦')) },
  { ...meta('divider-wave', '波浪分割', 'divider', '轻松柔和的段落过渡', '#16856b', 'divider-wave'), content: block('divider-wave', paragraph('~  ~  ~')) },

  { ...meta('follow-pill', '圆角关注卡', 'follow', '收尾引导关注公众号', '#7257e8'), content: block('follow', paragraph('喜欢这篇文章，就点个关注吧', true), paragraph('我们下次见')) },
  { ...meta('follow-share', '分享互动卡', 'follow', '鼓励评论与转发', '#16856b'), content: block('follow', paragraph('如果对你有启发', true), paragraph('欢迎点赞、在看，或分享给需要的朋友')) },
  { ...meta('follow-cta', '行动按钮卡', 'follow', '适合报名、咨询和转化引导', '#d86745', 'follow-cta'), content: block('follow-cta', paragraph('立即行动', true), paragraph('点击联系我们，或按文末方式获取完整方案')) },
  { ...meta('follow-comment', '留言互动卡', 'follow', '引导评论、提问和交流', '#3478d4', 'follow-comment'), content: block('follow-comment', paragraph('你的看法是什么？', true), paragraph('欢迎在评论区留下问题、建议和你的经历')) },

  { ...meta('cover-immersive', '全屏沉浸封面', 'cover', '全屏动态光影与居中标题', '#5142b9'), content: block('cover', paragraph('XIAONAN  /  2026'), paragraph('让灵感，被看见', true), paragraph('在这里写下你的封面副标题')) },
  { ...meta('cover-minimal', '简约纸本封面', 'cover', '适合观点、品牌和年度内容', '#26272b', 'cover-minimal'), content: block('cover-minimal', paragraph('MINIMAL'), paragraph('简洁而有分量的开场', true), paragraph('在这里写下副标题')) },
  { ...meta('cover-aurora', '极光渐变封面', 'aurora', '流动极光背景的全屏开场', '#16856b'), content: block('aurora', paragraph('A NEW PERSPECTIVE'), paragraph('换个角度，遇见新世界', true), paragraph('滑动开启本篇内容  ↓')) },
  { ...meta('poster-kinetic', '大字动态海报', 'poster', '高对比大字与脉冲光效', '#e8b63e'), content: block('poster', paragraph('年度关键词'), paragraph('向 新 而 生', true), paragraph('KEEP MOVING FORWARD')) },
  { ...meta('poster-quote', '黑底金句海报', 'poster', '把一句核心观点做成海报', '#c64f78', 'poster-quote'), content: block('poster-quote', paragraph('QUOTE'), paragraph('把时间留给真正重要的事', true), paragraph('KEEP A CLEAR MIND')) },

  { ...meta('stats-panel', '数据亮点面板', 'stats', '双栏数字与成果展示', '#3478d4'), content: block('stats', paragraph('86%'), paragraph('用户满意度'), paragraph('12,560'), paragraph('累计阅读与互动')) },
  { ...meta('stats-three', '三栏数据卡', 'stats', '三项指标并列展示', '#16856b', 'stats-three'), content: block('stats-three', paragraph('35%'), paragraph('效率提升'), paragraph('120+'), paragraph('服务案例'), paragraph('4.9'), paragraph('平均评分')) },
  { ...meta('stats-hero', '大数字成果', 'stats', '突出一个核心成果', '#7257e8', 'stats-hero'), content: block('stats-hero', paragraph('98%', true), paragraph('客户对整体体验表示满意')) },

  { ...meta('compare-panel', '双栏对比卡', 'compare', '前后对比与方案比较', '#7257e8'), content: block('compare', paragraph('以前', true), paragraph('信息分散，重点难以捕捉'), paragraph('现在', true), paragraph('结构清晰，阅读轻松高效')) },
  { ...meta('compare-card', '左右方案对比', 'compare', '方案 A/B 优劣势并列', '#3478d4', 'compare-card'), content: block('compare-card', paragraph('方案 A', true), paragraph('适合快速落地'), paragraph('方案 B', true), paragraph('适合长期规划')) },

  { ...meta('timeline-visual', '视觉时间线', 'timeline', '节点式进程与品牌历程', '#d86745'), content: block('timeline', paragraph('01  起点', true), paragraph('写下第一个重要节点'), paragraph('02  突破', true), paragraph('写下关键进展与成果'), paragraph('03  未来', true), paragraph('写下接下来的计划')) },
  { ...meta('timeline-event', '活动事件节点', 'timeline', '行程、发布会或历程节点', '#16856b', 'timeline-event'), content: block('timeline-event', paragraph('09:30  签到入场', true), paragraph('先了解活动流程与现场安排'), paragraph('11:00  主题分享', true), paragraph('听嘉宾拆解核心案例')) },
]
