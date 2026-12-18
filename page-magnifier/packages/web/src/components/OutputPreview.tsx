import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { composeOutputSheet } from "@pocket-tools/page-magnifier-core";
import { renderComposedSheetToCanvas } from "../adapters/pageLabel.js";
import type { PageQueueItem } from "../types.js";

interface OutputPreviewProps {
  item: PageQueueItem;
  /** Offset of this Source Page's first Output Sheet in the overall selected batch (1-based). */
  batchStartPage: number;
  batchTotalPages: number;
}

export function OutputPreview({
  item,
  batchStartPage,
  batchTotalPages,
}: OutputPreviewProps) {
  const [sliceIndex, setSliceIndex] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showMarginGuide, setShowMarginGuide] = useState(true);

  const sliceCount = item.plan.slices.length;
  const safeSliceIndex = Math.min(sliceIndex, Math.max(0, sliceCount - 1));

  useEffect(() => {
    setSliceIndex((prev) => Math.min(prev, Math.max(0, sliceCount - 1)));
  }, [item.id, sliceCount]);

  // Debounced lightweight preview rendering (~820px max edge) so seam dragging stays 60fps
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      try {
        const composed = composeOutputSheet(
          item.previewImage,
          item.plan,
          safeSliceIndex,
          {
            dpi: 150,
            enhancementPreset: item.options.enhancementPreset,
            pageLabelStyle: item.options.pageLabelStyle,
            maxSheetEdgePx: 820,
          },
        );
        if (cancelled) return;
        const pageNum = batchStartPage + safeSliceIndex;
        const total = Math.max(batchTotalPages, sliceCount);
        const canvas = renderComposedSheetToCanvas(
          composed,
          pageNum,
          total,
          item.options.pageLabelStyle,
        );
        setPreviewUrl(canvas.toDataURL("image/jpeg", 0.9));
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        // Ignore transient invalid state while dragging
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    item.previewImage,
    item.plan,
    item.options.enhancementPreset,
    item.options.pageLabelStyle,
    safeSliceIndex,
    batchStartPage,
    batchTotalPages,
    sliceCount,
  ]);

  const marginRatioX =
    item.plan.sheetWidthMm > 0
      ? (item.plan.printMarginMm / item.plan.sheetWidthMm) * 100
      : 0;
  const marginRatioY =
    item.plan.sheetHeightMm > 0
      ? (item.plan.printMarginMm / item.plan.sheetHeightMm) * 100
      : 0;

  return (
    <div className="border-b border-slate-200/90 bg-slate-50/70 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Eye className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-800">成品页实时预览</h2>
        </div>

        <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showMarginGuide}
            onChange={(e) => setShowMarginGuide(e.target.checked)}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>显示打印边距</span>
        </label>
      </div>

      {/* Sheet preview frame */}
      <div className="flex flex-col items-center justify-center rounded-xl bg-slate-200/60 p-3 min-h-[210px]">
        {previewUrl ? (
          <div className="relative inline-block bg-white shadow-md ring-1 ring-slate-300/80">
            <img
              src={previewUrl}
              alt={`成品第 ${safeSliceIndex + 1} 页预览`}
              className="block max-h-[235px] max-w-full w-auto h-auto object-contain"
            />
            {showMarginGuide && item.plan.printMarginMm > 0 && (
              <div
                className="pointer-events-none absolute border border-dashed border-sky-400/80"
                style={{
                  left: `${marginRatioX}%`,
                  right: `${marginRatioX}%`,
                  top: `${marginRatioY}%`,
                  bottom: `${marginRatioY}%`,
                }}
              />
            )}
          </div>
        ) : (
          <div className="text-xs text-slate-400">正在生成预览…</div>
        )}

        {/* Pagination & spec footer */}
        <div className="mt-2.5 flex w-full items-center justify-between text-xs text-slate-600">
          <span className="text-[11px] text-slate-500">
            {item.plan.paperSize}{" "}
            {item.plan.optimalOrientation === "landscape" ? "横向" : "纵向"} ·{" "}
            {Math.round(item.plan.sheetWidthMm)}×{Math.round(item.plan.sheetHeightMm)}mm
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeSliceIndex === 0}
              onClick={() => setSliceIndex((i) => Math.max(0, i - 1))}
              className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
              aria-label="上一成品页"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[54px] text-center font-semibold tabular-nums text-slate-800">
              {safeSliceIndex + 1} / {sliceCount}
            </span>
            <button
              type="button"
              disabled={safeSliceIndex >= sliceCount - 1}
              onClick={() =>
                setSliceIndex((i) => Math.min(sliceCount - 1, i + 1))
              }
              className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
              aria-label="下一成品页"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
