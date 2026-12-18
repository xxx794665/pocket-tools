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
  { label: "不分页", value: 1 },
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
    title: "清晰彩色",
    desc: "去除纸张灰底并适度锐化，保留红笔批注与彩色插图",
  },
  {
    value: "high-contrast-mono",
    title: "黑白加深",
    desc: "净白背景、加深细线与音符，适合曲谱与细字文档",
  },
  {
    value: "original",
    title: "保持原貌",
    desc: "仅裁剪与高清放大，不改变原有色彩与明暗",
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
          <span className="font-bold text-slate-800">分页数量</span>
          {options.pageCount !== null && (
            <span className="text-[11px] text-blue-600">
              {options.pageCount === 1
                ? "单页增强，不分页"
                : `固定分为 ${options.pageCount} 页`}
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
          <span>自定义页数（5~12 页长图）：</span>
          <input
            type="number"
            min={5}
            max={12}
            placeholder="页数"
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
        <span className="mb-1.5 block font-bold text-slate-800">画面增强</span>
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
          <label className="mb-1 block font-bold text-slate-800">分页方向</label>
          <select
            value={options.splitAxis}
            onChange={(e) =>
              onChange({ splitAxis: e.target.value as SplitAxisPreference })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="auto">自动判断</option>
            <option value="horizontal">上下分页</option>
            <option value="vertical">左右分页</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block font-bold text-slate-800">打印纸张</label>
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
          <label className="mb-1 block font-bold text-slate-800">纸张方向</label>
          <select
            value={options.orientation}
            onChange={(e) =>
              onChange({ orientation: e.target.value as OrientationPreference })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="auto">自动（优先放大字号）</option>
            <option value="portrait">纵向</option>
            <option value="landscape">横向</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block font-bold text-slate-800">输出清晰度</label>
          <select
            value={options.dpi}
            onChange={(e) =>
              onChange({ dpi: Number(e.target.value) as OutputDpi })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value={300}>300 DPI（高清打印）</option>
            <option value={200}>200 DPI（标准清晰）</option>
          </select>
        </div>
      </div>

      {/* Sliders: Margin & Overlap */}
      <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-slate-700">打印留白边距</span>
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
            <span className="font-semibold text-slate-700">分页重叠留边</span>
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
            <span>所有分页处均保留重叠内容（默认仅在跨图表处自动启用）</span>
          </label>
        </div>
      </div>

      {/* Page label & Deskew */}
      <div className="space-y-2.5">
        <div>
          <label className="mb-1 block font-bold text-slate-800">底部页码</label>
          <select
            value={options.pageLabelStyle}
            onChange={(e) =>
              onChange({ pageLabelStyle: e.target.value as PageLabelStyle })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="chinese">第 1 页 / 共 2 页</option>
            <option value="compact">1 / 2</option>
            <option value="none">不添加页码</option>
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
              轻微歪斜自动摆正
            </div>
            <div className="text-[11px] text-slate-500">
              自动校正 ±5° 以内的扫描倾斜，端正页面无需开启
            </div>
          </div>
        </label>
      </div>
    </div>
  );
}
