# pocket-tools

一组轻量、纯本地离线运行的个人实用小工具集合。核心算法统一以零 DOM 依赖的纯 TypeScript 封装，支持静态网页、单文件离线 HTML 分发，并为后续微信小程序等端保留直接复用能力。

## 工具列表

- **[page-magnifier](./page-magnifier/)**：自动识别试卷扫描件、长条歌谱与多页 PDF 的版面尺寸，按空白缝智能拆分、最优纸张方向扩印、跨页统一字号倍率与确定性清晰增强，支持导出打印 PDF、高清 PNG/ZIP 及浏览器直接打印。

## 架构与设计文档

所有跨工具架构决策与领域术语表集中维护在 [`/docs`](./docs/)：

- [术语总图](./docs/GLOSSARY-MAP.md)
- [ADR-0001：纯 TS 核心引擎与平台适配层隔离](./docs/adr/0001-core-engine-platform-isolation.md)
- [ADR-0002：pnpm workspace 与 Vite/React/TS/Tailwind 标准化](./docs/adr/0002-pnpm-workspace-vite-react-stack.md)
- [Page Magnifier 领域术语表](./docs/page-magnifier/GLOSSARY.md)
- [Page Magnifier 设计说明](./docs/page-magnifier/DESIGN.md)

## 快速开始

```bash
pnpm install

# 启动 page-magnifier 本地开发
pnpm dev:magnifier

# 运行核心引擎测试与类型检查
pnpm test
pnpm typecheck

# 构建标准静态包 / 单文件离线 HTML
pnpm build:magnifier
pnpm build:magnifier:singlefile
```
