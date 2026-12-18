# Page Magnifier 设计说明

本文档面向开发者与后续微信小程序移植，描述 `page-magnifier` 的模块分层、核心算法契约与双分辨率管线。术语定义以 [GLOSSARY.md](./GLOSSARY.md) 为准。

## 模块分层

```
page-magnifier/packages/
├── core/   # 零 DOM / 零浏览器 API 纯 TS 引擎（Web 与未来微信小程序直接共享）
└── web/    # Web 适配层与三栏中文工作台（PDF/图片解码、预览交互、Worker 流式渲染、导出与直接打印）
```

### `core/` 职责边界

`core` 仅接收标准像素数据（`PixelImage { width, height, data: Uint8ClampedArray }`）与归一化参数，不引用任何 `window`、`document`、`HTMLCanvasElement` 或 `ImageData` 构造器：

1. **Content Bounds 检测 (`bounds.ts`)**：先剥离贴边连续扫描黑边（最多 8%），再按暗像素密度计算内容外接矩形并留出 1.2% 呼吸边距。
2. **自动判向与页数推荐 (`planner.ts`)**：依据 `Content Bounds` 宽高比 $r = W / H$ 判定 `Split Axis`（$r > 1.25$ 垂直左右拆 2 页；$0.50 \le r \le 1.25$ 水平上下拆 2 页；$r < 0.50$ 按每段适配目标纸张计算推荐页数 $N$）。
3. **Whitespace Seam 检测 (`seam.ts`)**：忽略左右/上下边缘 6% 装订区，在理想等分点 ±18% 弹性窗口内按低墨迹密度与连续空白宽度寻优；若窗口内无干净空白缝，标记警告并自动启用 `Overlap Band`。
4. **Optimal Orientation 与 Uniform Scale (`paper.ts`, `planner.ts`)**：在目标纸张扣除 `Print Margin` 后的竖向/横向可用区内分别计算所有切片共享的最小等比倍率，取较大者锁定方向与全页统一缩放比例。
5. **确定性增强 (`enhance.ts`)**：支持可选小角度自动扶正（±5° 投影方差极值搜索，默认关闭）、分离式 Lanczos-3 高质量重采样、反锐化掩模、以及三套 `Enhancement Preset`（`clear-document`、`high-contrast-mono`、`original`）。
6. **纯像素合成 (`compose.ts`)**：将增强放大后的切片按 `Uniform Scale` 居中排布到纯白 `Output Sheet` 像素画布中，并返回建议的页码绘制锚点供平台层用系统字体栅格化绘制。

## 双分辨率管线（Web 端）

- **交互预览**：导入时生成长边约 `1200px` 的轻量预览图，所有裁剪框/切割线拖拽均在归一化坐标 `[0, 1]` 下实时更新。
- **导出与打印**：导出 PDF、PNG/ZIP 或调用系统打印时，通过 Web Worker（在 `file://` 单文件受限环境下自动退化为异步分片）逐页按源图全分辨率流式渲染 200/300 DPI `Output Sheet`，单页写入后立即释放像素缓冲。

## 相关架构决策

- [ADR-0001：确定性文档增强而非 AI 超分](./adr/0001-deterministic-enhancement-over-ai-upscaling.md)
- [ADR-0002：双分辨率预览与 Worker 流式导出](./adr/0002-dual-resolution-worker-pipeline.md)
- [ADR-0003：在输出画布上直接栅格化页码](./adr/0003-rasterized-page-labels-on-canvas.md)
