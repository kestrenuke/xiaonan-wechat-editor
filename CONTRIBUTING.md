# 贡献指南

感谢你关注小南微信编辑器。无论是修复错别字、补充测试、改进移动端，还是实现新的 SVG 交互和模型协议，都欢迎参与。

## 开始之前

- 普通问题、功能建议和使用讨论优先在 GitHub Issues / Discussions 进行。
- 安全漏洞不要在公开 Issue 中披露，请按 [安全政策](SECURITY.md) 私密报告。
- 大型改动建议先开 Issue 说明目标、方案和影响范围，避免重复工作。
- 参与即表示同意遵守 [社区行为准则](CODE_OF_CONDUCT.md)，贡献内容采用项目的 MIT 许可证。

## 本地开发

要求 Node.js 22.12 或更高版本，建议使用新版 Chrome 或 Edge。

```bash
git clone https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor.git
cd xiaonan-wechat-editor
npm ci
npm run dev
```

打开 `http://127.0.0.1:5173`。生产模式：

```bash
npm run build
npm start
```

打开 `http://127.0.0.1:4173`。

## 推荐贡献流程

1. Fork 仓库并同步 `main`。
2. 从 `main` 创建语义化分支，例如 `fix/mobile-toolbar`、`feat/gemini-adapter`、`docs/contributing`。
3. 小步提交，保持单个 PR 聚焦一个目标。
4. 提交前运行完整检查。
5. 发起 Pull Request，填写动机、实现、测试和兼容性影响。
6. 根据评审意见修改；回复讨论后集中推送，避免无意义的反复强制推送。

提交信息推荐使用 Conventional Commits：

- `feat:` 新能力
- `fix:` 问题修复
- `docs:` 文档
- `test:` 测试
- `refactor:` 不改变外部行为的重构
- `perf:` 性能优化
- `chore:` 构建与维护

## 提交前检查

```bash
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm audit --omit=dev
```

提交应包含与改动相对应的测试。修复 bug 时优先添加能复现原问题的回归测试；新增模板、SVG 类型或导出结构时，同时覆盖编辑器、保存恢复和公众号导出。

## 代码约定

- 使用 Vue 3、TypeScript 和现有 Composition API 风格。
- 优先复用现有 schema、normalizer、服务和组件，不重复建立平行的数据模型。
- 文章结构变更必须考虑旧草稿迁移、IndexedDB 保存、JSON 导入导出和历史版本。
- SVG 与公众号导出坚持白名单，不接受任意脚本、事件属性或未清洗 HTML。
- 所有用户可见错误应提供可操作的提示，不静默失败。
- 移动端不是桌面版的附属品；新界面至少检查 390px 视口。

## AI 功能贡献特别约定

- 自动化测试必须使用本机模拟服务，不要求真实 API Key。
- 未经任务确认，不调用真实付费模型，不消耗贡献者或维护者额度。
- 不在日志、测试快照、Issue 或 PR 中提交真实 Key。
- 新厂商优先通过独立适配器接入，不让厂商细节泄漏到编辑器数据层。
- 跨厂商调用必须明确展示费用和目标服务，不做静默降级。
- 模型输出必须经过结构与内容校验，不能直接执行模型返回的 HTML、JavaScript 或任意 SVG。

## 适合新贡献者的方向

- 文档校对、使用示例和英文翻译。
- 组件可访问性、键盘操作和移动端细节。
- 边界条件单元测试与 Chromium 回归。
- 新全文模板、样式组件及其导出动图/截图。
- 真实公众号后台和微信真机兼容性报告。

可在 Issues 中寻找 `good first issue`、`help wanted` 和 `documentation` 标签。维护者会尽量为新手补充实现提示和验收标准。

## 发布与维护

维护者负责版本号、CHANGELOG、发布说明和仓库标签。一般贡献者无需修改版本号，除非 PR 本身就是发布准备。版本发布前必须通过 CI、完整浏览器回归和敏感信息检查。
