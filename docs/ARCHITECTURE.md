# 架构说明

## 技术栈

- Vue 3 + TypeScript：界面和状态组合。
- Tiptap / ProseMirror：正文、样式块和 SVG 场景节点。
- IndexedDB v3：多文章、历史版本、素材仓库及旧数据迁移。
- Vite：开发与生产构建。
- Node.js 本地服务：公众号接口、本机 Kimi Code 和多模型 AI 网关。
- Vitest + Playwright：单元与真实 Chromium 回归。

## 主要目录

```text
src/
  components/       编辑器、素材、AI、文档、导出与公众号界面
  composables/      当前文章、保存状态和对话框等共享逻辑
  editor/           节点、模板、主题、SVG、音频、AI 排版与编辑命令
  services/         存储、规范化、导出、图片、API 和本地偏好
  types/            文章与 AI 类型
server/
  httpServer.ts     本地同源 HTTP 服务
  aiBridge.ts       AI 配置、模型、生成和用量接口
  ai/               密钥、路由、提示词、协议适配和限额
  wechatBridge.ts   公众号接口
tests/              Vitest 测试
e2e/                Playwright 测试
docs/               使用、研究、架构和验收文档
```

## 文章数据流

编辑器节点与样式配置保存在统一 `ArticleDocument` 中。导入、AI 排版和恢复等外部入口先经过 `normalizeArticle` / 节点 normalizer，再进入当前文章状态。

重要写操作先保存历史快照，然后更新文章并触发防抖保存。文章可导出为 JSON、公众号行内 HTML 或静态兼容版；导出不是原始内容的任意拼接，而是经过专门的渲染与白名单清洗。

## 图片素材与模板包

`assets` 对象仓库以源内容 SHA-256 为唯一索引。正文、SVG 场景和音频封面统一扫描素材引用；删除时以当前文章覆盖同 ID 的已保存副本，避免自动保存窗口内误删。素材替换只更新素材记录，不静默修改文章。

模板包通过 `templatePackage.ts` 创建、校验和导入。所有外部内容重新经过文章、组件、主题和 SVG normalizer；图片导入按内容去重并重新映射 URL。模板包只包含白名单创作数据，不读取 AI Key、AppSecret、历史快照或无关本地记录。

## SVG 场景

SVG 以受限配置节点存在，场景 normalizer 负责数量和字段约束。编辑器预览、互动导出和静态降级共享场景数据，避免维护互相漂移的模板副本。

新增场景需要同时考虑：编辑器交互、保存恢复、ID 隔离、移动端、公众号导出、静态降级和恶意字段处理。

## AI 数据流

浏览器只保存无密钥的服务配置。远程请求经由 `/api/ai`，由本机网关读取会话密钥或 DPAPI 密文，完成 URL 检查、模型路由和请求限额后调用厂商。

写作采用 NDJSON 向前端传输正文与元信息。封面与图片理解沿用同一网关、费用确认、路由和限额：封面使用兼容 `/images/generations`，结果经 MIME 与来源校验后仅进入临时预览；图片理解使用多模态聊天消息，不自动写入正文。只有用户确认保存或插入后才修改素材库或文章。

排版采用：

`模型 JSON → parseAiLayout → normalizeArticle / normalizeSvgScene → 真实预览 → 用户确认`

模型不能直接生成可执行 HTML、脚本或任意 SVG。

## 测试策略

- schema、normalizer、导出和协议适配使用单元测试。
- 需要真实媒体、DOM、IndexedDB 和用户操作的链路使用 Chromium。
- 远程 AI 使用本机 mock，不依赖真实 Key 或外部付费服务。
- 真实公众号后台和微信真机仍需人工验收，不能由浏览器模拟替代。
