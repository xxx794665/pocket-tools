import {
  PAPER_SIZES,
  type EnhancementPreset,
  type OrientationPreference,
  type OutputDpi,
  type PageLabelStyle,
  type PagePlanOptions,
  type PaperSizeId,
  type SplitAxisPreference,
} from "@pocket-tools/page-magnifier-core";

interface ControlPanelProps {
  options: PagePlanOptions;
  onChange: (patch: Partial<PagePlanOptions>) => void;
}

const PAGE_COUNT_CHOICES: Array<{ label: string; value: number | null }> = [
  { label: "自动", value: null },
  { label: "不拆", value: 1 },
  { label: "2 页", value: 2 },
  { label: "3 页", value: 3 },
  { label: "4 页", value: 4 },
];

const ENHANCEMENT_CHOICES: Array<{
  value: EnhancementPreset;
  title: string;
  desc: string;
}> = [
  {
    value: "clear-document",
    title: "清晰文档",
    desc: "保留红批注/彩色，去灰底微锐化",
  },
  {
    value: "high-contrast-mono",
    title: "高对比黑白",
    desc: "老人乐谱/纯文字强效增白加黑",
  },
  {
    value: "original",
    title: "原图无损",
    desc: "仅裁切与高清放大，不动色阶",
  },
];

export function ControlPanel({ options, onChange }: ControlPanelProps) {
  const isCustomCount =
    options.pageCount !== null && options.pageCount > 4;

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
      {/* Split count */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-bold text-slate-800">拆分页数</span>
          {options.pageCount !== null && (
            <span className="text-[11px] text-blue-600">
              {options.pageCount === 1 ? "单页增强" : `固定拆为 ${options.pageCount} 页`}
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {PAGE_COUNT_CHOICES.map((choice) => {
            const active = options.pageCount === choice.value;
            return (
              <button
                key={choice.label}
                type="button"
                onClick={() => onChange({ pageCount: choice.value })}
                className={`rounded-lg border py-1.5 font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {choice.label}
              </button>
            );
          })}
        </div>

        {/* Custom N pages input */}
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>更多页数（5~12页长图）：</span>
          <input
            type="number"
            min={5}
            max={12}
            placeholder="自定义"
            value={isCustomCount ? options.pageCount ?? "" : ""}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!Number.isNaN(v)) {
                onChange({ pageCount: Math.max(1, Math.min(12, v)) });
              }
            }}
            className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-right text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Enhancement Preset */}
      <div>
        <span className="mb-1.5 block font-bold text-slate-800">清晰度增强</span>
        <div className="space-y-1.5">
          {ENHANCEMENT_CHOICES.map((preset) => {
            const active = options.enhancementPreset === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                onClick={() => onChange({ enhancementPreset: preset.value })}
                className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-500/20"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-semibold ${active ? "text-blue-800" : "text-slate-800"}`}
                  >
                    {preset.title}
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">{preset.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split axis & paper */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block font-bold text-slate-800">拆分方向</label>
          <select
            value={options.splitAxis}
            onChange={(e) =>
              onChange({ splitAxis: e.target.value as SplitAxisPreference })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="auto">自动识别</option>
            <option value="horizontal">水平上下拆</option>
            <option value="vertical">垂直左右拆</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block font-bold text-slate-800">目标纸张</label>
          <select
            value={options.paperSize}
            onChange={(e) =>
              onChange({ paperSize: e.target.value as PaperSizeId })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            {Object.values(PAPER_SIZES).map((p) => (
              <option key={p.id} value={p.id}>
                {p.id}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block font-bold text-slate-800">纸张朝向</label>
          <select
            value={options.orientation}
            onChange={(e) =>
              onChange({ orientation: e.target.value as OrientationPreference })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="auto">自动最大扩印</option>
            <option value="portrait">固定纵向</option>
            <option value="landscape">固定横向</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block font-bold text-slate-800">导出清晰度</label>
          <select
            value={options.dpi}
            onChange={(e) =>
              onChange({ dpi: Number(e.target.value) as OutputDpi })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value={300}>300 DPI（印刷高清）</option>
            <option value={200}>200 DPI（快速标准）</option>
          </select>
        </div>
      </div>

      {/* Sliders: Margin & Overlap */}
      <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-slate-700">安全打印边距</span>
            <span className="tabular-nums font-bold text-slate-900">
              {options.printMarginMm} mm
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={20}
            step={1}
            value={options.printMarginMm}
            onChange={(e) =>
              onChange({ printMarginMm: Number(e.target.value) })
            }
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-slate-700">切缝重叠带保护</span>
            <span className="tabular-nums font-bold text-slate-900">
              {Math.round(options.overlapRatio * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={Math.round(options.overlapRatio * 100)}
            onChange={(e) =>
              onChange({ overlapRatio: Number(e.target.value) / 100 })
            }
            className="w-full accent-blue-600 cursor-pointer"
          />
          <label className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={options.forceOverlap}
              onChange={(e) => onChange({ forceOverlap: e.target.checked })}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>所有刀口始终保留重叠带（默认仅无干净缝时触发）</span>
          </label>
        </div>
      </div>

      {/* Page label & Deskew */}
      <div className="space-y-2.5">
        <div>
          <label className="mb-1 block font-bold text-slate-800">页码角标</label>
          <select
            value={options.pageLabelStyle}
            onChange={(e) =>
              onChange({ pageLabelStyle: e.target.value as PageLabelStyle })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="chinese">中文页码（第 1 页 / 共 2 页）</option>
            <option value="compact">简洁页码（1 / 2）</option>
            <option value="none">不显示页码</option>
          </select>
        </div>

        <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={options.autoDeskew}
            onChange={(e) => onChange({ autoDeskew: e.target.checked })}
            className="mt-0.5 rounded border-slate-300 text-blue-600"
          />
          <div>
            <div className="font-semibold text-slate-800">
              小角度自动扶正（±5°）
            </div>
            <div className="text-[11px] text-slate-500">
              仅在扫描件轻微歪斜时开启，端正文档建议保持关闭
            </div>
          </div>
        </label>
      </div>
    </div>
  );
}
