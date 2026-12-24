# Xiaonan WeChat Editor

[![CI](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-2.0.0-7257e8)](CHANGELOG.md)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-43853d)](package.json)

[简体中文](README.md) | **English**

A local, privacy-friendly layout editor for WeChat Official Account creators, built with Vue 3, TypeScript, Tiptap and IndexedDB. It covers writing, styling, interactive SVG scenes, multi-model AI assistance, and publishing drafts to WeChat.

**MIT License · Local data first · 25 SVG/audio scene presets · 22 full-article templates · Multi-model AI gateway**

![Xiaonan WeChat Editor AI assistant](docs/images/editor-overview.png)

## Highlights

- **Rich text and styled blocks**: headings, cards, quotes, Q&A, data blocks, comparisons, timelines, call-to-actions and reusable style blocks.
- **Local image library**: upload with deduplication, search, rename, replace, cross-article insertion and restore-after-refresh; images are shared between article content and SVG scenes.
- **Multimodal AI**: OpenAI-compatible image generation and vision APIs for covers and asset understanding, with preview-before-insert.
- **Open template packs**: safely share `.xiaonan.json` component/full-article/theme packs with real previews and embedded image handling.
- **Pre-publish checks**: local image checks, alt text, hotspot overlap, text length, animation duration and media URL checks, with static fallback reminders.
- **Editing workflow**: find and replace, visual link editing, focus mode, full-article template search, style shortcuts, keyboard shortcut help and `/` quick insertion.
- **Interactive SVG scenes**: 25 presets across base scenes, combined scenes, festival animations, audio players and audio-reactive components, with timeline, hotspot, trigger and media editing.
- **Full-article templates**: 22 templates, including multi-scene interactive launches and reports.
- **Reliable local data**: automatic save, version snapshots (latest 20 per article), document center, outline navigation and safe export.

## Requirements

- Node.js **22.12 or newer**
- A current version of Chrome or Edge

## Quick Start

```bash
git clone https://github.com/liangfuliang541-pixel/xiaonan-wechat-editor.git
cd xiaonan-wechat-editor
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. The dev server provides the frontend, the WeChat integration API and the local Kimi Code endpoint.

### Production-like local run

```powershell
npm run build
npm start
```

Open <http://127.0.0.1:4173>. `npm start` starts the same-origin static server and the full local API. Set `PORT` to change the port. By default it listens on `127.0.0.1` only; do not expose it to a LAN or the public internet without adding proper authentication and secret storage.

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # build output + local API server
npm run typecheck  # vue-tsc --noEmit
npm run lint       # ESLint
npm test           # Vitest
npm run test:e2e   # Playwright end-to-end tests
```

## Configuration

Copy `.env.example` to `.env.local` and fill in what you need:

- `VITE_IMAGE_UPLOAD_ENDPOINT`: optional HTTPS image-host upload endpoint. When unset, images stay in IndexedDB and are uploaded when creating a WeChat draft.
- `KIMI_CODE_BIN`: optional path to a local Kimi Code executable.
- `XIAONAN_AI_CONFIG_DIR`: optional AI key vault directory (Windows DPAPI-encrypted keys).
- `HOST` / `PORT`: address and port for the local production server.

## Documentation

- [Contributing](CONTRIBUTING.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE)
