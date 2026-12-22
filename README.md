# 小南微信编辑器

[![CI](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.9.0-7257e8)](CHANGELOG.md)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-43853d)](package.json)

一款面向公众号创作者的本地专业排版工具。基于 Vue 3、TypeScript、Tiptap 和 IndexedDB，支持从写作、排版、SVG 互动、多模型 AI 辅助到公众号草稿发布的完整流程。

**开源协议：MIT｜本地数据优先｜25 个 SVG/音频场景预设｜22 套全文模板｜多模型 AI 网关**

![小南微信编辑器 AI 创作助手](docs/images/editor-overview.png)

## 在线源码与社区

- [GitHub 仓库](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor)
- [贡献指南](CONTRIBUTING.md) · [路线图](docs/ROADMAP.md) · [架构说明](docs/ARCHITECTURE.md)
- [Issue](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/issues) · [Discussions](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/discussions)
- [行为准则](CODE_OF_CONDUCT.md) · [安全政策](SECURITY.md) · [获取帮助](SUPPORT.md)

如果这个项目对你有帮助，欢迎 Star、提交 Issue、分享模板或参与维护。

## 核心能力

- **富文本与样式素材**：正文格式、列表、引用、链接、图片，以及标题、卡片、金句、人物名片、问答、数据、对比、时间线、行动引导等公众号样式。
- **高级编辑交互**：查找替换、可视化链接编辑、专注写作、全文模板搜索、样式块快捷键、快捷键说明，以及段首 `/` 快速搜索插入组件。
- **SVG 互动图文**：统一场景模型，提供 10 个基础场景、6 个组合场景、3 个原生节庆动效、3 款音频播放器和 3 类音频联动，共 25 个预设；支持状态、图层、热区、触发动作、时间线、内容、图片、音频配置、正确答案、媒体解锁与交互意图编辑。
- **音频互动组件**：黑胶唱片、极简播客和新年电台三种视觉；真实媒体事件驱动播放、暂停、进度和声波/唱片动效；支持公众号音频代码白名单导入、试听地址隔离诊断及静态降级。
- **全文互动模板**：共 22 套全文模板，其中“互动新品发布、互动年度报告、互动品牌展馆、跨年项目企划、新年声浪企划”直接组合多个 SVG 场景，可一键应用并继续编辑。
- **高效样式复用**：样式收藏、最近 8 个使用记录、最多 20 个“我的组件”和最多 12 套自定义主题，均可跨文章复用。
- **长文大纲导航**：自动读取二级、三级标题，支持点击定位和预计阅读时长。
- **文档中心**：多文章管理、搜索、副本、独立导出、当前文档切换。
- **版本保护**：导入、全文模板和恢复操作前自动快照；每篇保留最近 20 个历史版本。
- **可靠自动保存**：500ms 防抖、保存队列、页面隐藏或关闭前保存，并保留旧版单草稿自动迁移。
- **公众号兼容导出**：行内 CSS、受控 SVG、HTML 白名单清洗、图片与篇幅检查、富文本复制及 HTML/JSON 导出；互动场景可切换完整保留信息的静态兼容版。
- **图片兼容处理**：PNG/JPEG 本地草稿、WebP 自动转 PNG、GIF 明示转静态 PNG；公众号上传按图片定位错误。
- **公众号草稿管理**：连接测试、封面上传、正文图片替换、新增/覆盖/删除草稿、素材管理和分页。
- **多模型 AI 能力中心**：OpenAI 兼容协议、多厂商预设、自动模型路由、本机密钥保险库、费用确认和每日请求上限；支持六类写作任务与受约束的一键排版 Beta。
- **完整移动端入口**：素材、排版、文档、导入导出、预览和发布均可通过移动菜单使用。

## 快速开始

要求：Node.js 22.12 或更高版本，建议使用新版 Chrome 或 Edge。

```bash
git clone https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor.git
cd xiaonan-wechat-editor
npm ci
npm run dev
```

打开 `http://127.0.0.1:5173`。开发服务同时提供前端、公众号接口和本机 Kimi Code 接口。

## 正式本地运行

```powershell
npm run build
npm start
```

打开 `http://127.0.0.1:4173`。`npm start` 会启动同源静态服务和完整本地 API，不是只启动前端预览。

可通过 `PORT` 修改端口。默认仅监听 `127.0.0.1`；在完成更完整的身份认证、网络安全和密钥持久化设计前，不要直接暴露到局域网或公网。

> 如果只把 `dist` 部署到普通静态网站，编辑和导出仍可使用，但公众号连接及本机 Kimi Code 需要另行部署 `server` 接口。

## 配置

复制 `.env.example` 为 `.env.local`，按需填写：

- `VITE_IMAGE_UPLOAD_ENDPOINT`：可选 HTTPS 图床上传地址。未配置时图片保存在 IndexedDB，创建公众号草稿时自动上传 PNG/JPEG。
- `KIMI_CODE_BIN`：可选本机 Kimi Code 可执行文件路径。
- `XIAONAN_AI_CONFIG_DIR`：可选 AI 密钥保险库目录，默认 `%APPDATA%\xiaonan-wechat-editor`；仅用于 Windows DPAPI 密文。
- `HOST` / `PORT`：正式本地服务监听地址和端口。

图床上传接口接收表单字段 `file`，应返回：

```json
{"url":"https://example.com/image.png"}
```

也支持 `{"data":{"url":"https://..."}}`。直接复制到公众号后台时，建议优先使用 HTTPS 图床；通过公众号草稿接口创建时，本地 PNG/JPEG 会由服务端自动上传并替换。

## 公众号连接

1. 打开顶部“公众号”。
2. 输入公众号 AppID 和 AppSecret，完成连接测试。
3. 按微信要求配置本机公网 IP 白名单。
4. 选择 PNG/JPEG 封面，核对标题、作者、摘要和原文链接。
5. 创建为公众号草稿，再到公众号后台进行手机预览和最终发布。

AppSecret 只保存在当前 Node 进程内存中，重启即清除，不写入 IndexedDB、JSON 草稿或日志。AccessToken 在内存中缓存并提前刷新。

## 多模型 AI 能力中心

顶部“AI 助手”统一接入本机 Kimi Code 和远程模型服务。远程服务优先采用 OpenAI 兼容协议，内置 Moonshot/Kimi、DeepSeek、豆包方舟、通义千问兼容接口和 OpenAI 预设，也可填写自定义兼容服务。厂商预设只是初始配置，不代表已完成真实厂商兼容性验收。

1. 在“模型服务”中选择厂商，填写接口地址、API Key 和模型 ID。
2. 点击“保存服务”，再点击“读取模型列表”验证连接。
3. 选择“自动推荐”或手动指定模型；排版任务只会路由到启用 JSON 能力的模型。
4. 每次生成前勾选费用确认，再执行润色、续写、扩写、缩写、标题、大纲或一键排版。

**Key 安全**：远程请求由本机 Node 服务转发，浏览器不直连模型厂商。会话 Key 只保存在服务进程内存；勾选“使用 Windows 加密保存”时，Key 通过当前 Windows 用户的 DPAPI 加密后写入用户配置目录。浏览器 `xiaonan-ai-providers-v1` 只保存无密钥的服务配置，文章 JSON、IndexedDB、导出文件均不保存 Key。删除服务会同时移除对应密钥。

**网络安全**：自定义接口默认要求公网 HTTPS，并阻止本机、内网和云元数据地址。只有可信的本地模拟服务或企业内网服务才应开启“允许可信本机 / 内网接口”。不要对不可信服务开启该选项。

**费用与路由**：每个服务默认每日最多 20 次请求，可调整。自动路由按任务选择快速、推理、长上下文或 JSON 模型，不会在主模型失败后静默切换到另一家付费厂商；如需更换请手动选择并重新确认。

**一键排版 Beta**：模型只能返回受限组件 JSON，不允许直接生成 HTML、脚本或任意 SVG。结果经过模板、SVG 类型、文字数量和组件数量白名单校验后显示真实文章预览，用户确认才会应用；应用前自动保存“应用 AI 排版前”历史版本。当前最多 24 个组件、2 个 SVG 场景，每个场景 1—4 个条目。

原生 Claude、Gemini、Azure 协议以及图片理解、图片生成、语音生成不在 1.9.0 范围内。真实 API Key、真实付费模型和外部模型额度不会用于自动化测试；测试使用本机模拟厂商。详见 `docs/多模型AI使用说明.md` 和 `docs/1.9.0验收记录.md`。

## 数据与备份

文章保存在当前浏览器的 IndexedDB 数据库 `xiaonan-editor` 中，不会自动同步到其他浏览器或设备。样式收藏、最近使用、我的组件和自定义主题保存在本地偏好 `xiaonan-user-preferences-v1` 中。

- 文档中心可分别导出每篇文章的 JSON。
- 清理浏览器数据、使用无痕窗口或更换浏览器前，请导出重要文章。
- 图片较多时建议配置图床，减少本地存储占用。
- `Ctrl / Command + S` 可立即保存当前文章。

## 本地接口安全

开发、预览和正式服务共用同源校验、随机启动令牌和 JSON 写入限制。页面通过动态 meta 获取本次服务令牌，API 使用 `X-Xiaonan-Token` 请求头。令牌随服务重启变化，不应写入源码或日志。

## SVG 互动图文

“样式素材 → SVG互动”提供 19 个非音频场景预设，“音频播放器”和“音频互动”提供另外 6 个音频预设。正文选中场景后可在右侧修改标题、各层内容、HTTPS 图片、热区、动效时长和交互意图。场景支持刷新恢复、斜杠插入、收藏、最近使用和保存为“我的组件”。

“场景编排”面板提供初始/交互/完成状态、背景/内容/前景/热区/弹层显隐与锁定、逐步触发动作、延迟和时长配置。热区可直接拖拽定位，锁定后避免误移动；轨迹预览与 SVG 导出共同使用编排时间线。

六类组合场景为：选择器＋伸缩、切换＋自动伸长、视差＋热区弹窗、轨迹＋多段伸长、答题＋结果海报、密码解锁＋媒体。编辑器支持组合交互预览；互动 SVG 导出复用受控基础渲染结构，密码媒体以受控链接提供，不宣称所有编辑器视觉细节在公众号内完全等价。静态兼容版始终展开全部核心内容。

三类原生 SVG 动效为：翻牌倒计时、火箭烟花绽放、光轨描边叙事。编辑器直接渲染同一份 SVG/SMIL 进行预览，支持翻牌缩放、圆环与路径描边、火箭位移、放射粒子和运动光点；不使用任意 JavaScript，导出时保留受控动画属性。“跨年项目企划”全文模板包含 8 个 SVG 场景，将三类原生动效与企划内容组合成完整叙事。

三款音频播放器为黑胶唱片、极简播客和新年电台；三类音频联动为点击封面播放、点击换图播放和点击展开播放。播放、暂停、真实进度、唱片旋转和声波均跟随原生媒体事件，不自动播放，也不伪造进度。右侧“音频配置”区分编辑器 HTTPS 试听地址与公众号音频代码，支持受限 `mpvoice` / `qqmusic` 字段解析和重建；脚本、iframe、事件属性与任意 HTML 会被拒绝。“新年声浪企划”全文模板包含 8 个场景，其中 3 个为音频场景。具体配置与发布边界见 `docs/音频互动使用说明.md`。

“复制到公众号”提供两种模式：

- **互动 SVG 版**：由受限配置生成白名单 SVG/SMIL，不开放任意 JavaScript、事件属性或 SVG 源码注入；同文多个场景使用隔离 ID。
- **静态兼容版**：展开所有场景的核心图文，不保留 SVG，用于兼容性优先的发布链路。

编辑器预览是交互模拟，不等于公众号实际渲染。普通富文本粘贴、公众号后台保存及不同手机微信版本可能采用不同白名单策略，发布前必须完成后台与真机验收。案例研究见 `docs/SVG交互图文研究.md`，后台、真机与发布阻断检查见 `docs/SVG兼容验收清单.md`。

## 质量检查

```powershell
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
npm audit --omit=dev
```

当前 1.9.0 基线为 96 项单元测试和 29 项 Chromium 测试。单元测试覆盖草稿校验、公众号 HTML 导出、模板、SVG、音频、多模型配置与路由、OpenAI 兼容 SSE/JSON、DPAPI 密钥保险库、请求限额、SSRF 防护、AI 排版白名单、防注入、查找替换、链接校验、斜杠命令、多文档存储、个人偏好和本地接口访问控制。端到端测试使用真实 Chromium 验证多文档、历史版本、刷新恢复、移动端菜单、公众号连接页、组件与全文模板、SVG 场景编辑与互动、音频播放/暂停与联动、场景编排、静态导出，以及本机模拟厂商的服务保存、模型读取、流式写作、Key 安全、排版预览/应用、停止生成和移动端布局。

首次运行端到端测试可执行 `npx playwright install chromium`；Windows 也可复用本机 Edge：

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm run test:e2e
```

端到端测试默认使用 `4173` 端口；若正式服务已启动会复用，否则自动启动。

## 项目结构

```text
src/
  components/       编辑器、文档中心、AI、导出与公众号界面
  composables/      当前文章和保存状态
  editor/           Tiptap 扩展、主题和模板
  services/         IndexedDB、图片、导出、剪贴板和 API 客户端
server/
  httpServer.ts     正式本地静态与 API 服务
  localSecurity.ts  同源和访问令牌
  wechatBridge.ts   微信公众号接口
  kimiCodeBridge.ts 本机 Kimi Code 接口
  aiBridge.ts      多模型 AI 网关
  ai/              密钥保险库、模型路由、提示词、协议适配与用量控制
 tests/             Vitest 自动化测试
```

## 发布前建议

微信后台的粘贴和展示规则可能调整。每次重要版本发布后，至少用一篇包含标题、列表、链接、PNG 图片、样式块和长文的样例，在公众号后台完成一次复制粘贴、草稿创建和手机预览回归。

## 参与贡献

欢迎从文档、测试、模板和可访问性开始，也欢迎参与模型适配器、SVG 场景和发布链路。请先阅读 [贡献指南](CONTRIBUTING.md)，大型改动先通过 Issue 对齐方案。新手可优先关注 `good first issue`、`help wanted` 和 `documentation` 标签。

## 许可证

Copyright © 2026 福建省小南同学网络科技有限公司。

本项目基于 [MIT License](LICENSE) 开源，可自由使用、修改和分发，但需保留版权与许可声明。
