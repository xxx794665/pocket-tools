import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Maximize2,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { composeOutputSheet } from "@pocket-tools/page-magnifier-core";
import { renderComposedSheetToCanvas } from "../adapters/pageLabel.js";
import type { PageQueueItem } from "../types.js";

interface OutputPreviewProps {
  item: PageQueueItem;
  /** Offset of this page's first output sheet in the overall selected batch (1-based). */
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

  // Lightbox modal state
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [hdPreviewUrl, setHdPreviewUrl] = useState<string | null>(null);
  const [isHdRendering, setIsHdRendering] = useState(false);
  const [zoomDetail, setZoomDetail] = useState(false);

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

  // Render crisp high-resolution sheet (~2200px edge from full source image) when lightbox is open
  useEffect(() => {
    if (!isLightboxOpen) return;
    let cancelled = false;
    setIsHdRendering(true);

    const run = async () => {
      try {
        const fullImage = await item.loadFullImage();
        if (cancelled) return;
        const composed = composeOutputSheet(fullImage, item.plan, safeSliceIndex, {
          dpi: 200,
          enhancementPreset: item.options.enhancementPreset,
          pageLabelStyle: item.options.pageLabelStyle,
          maxSheetEdgePx: 2200,
        });
        if (cancelled) return;
        const pageNum = batchStartPage + safeSliceIndex;
        const total = Math.max(batchTotalPages, sliceCount);
        const canvas = renderComposedSheetToCanvas(
          composed,
          pageNum,
          total,
          item.options.pageLabelStyle,
        );
        setHdPreviewUrl(canvas.toDataURL("image/png"));
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        setHdPreviewUrl(previewUrl);
      } finally {
        if (!cancelled) setIsHdRendering(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    isLightboxOpen,
    item,
    safeSliceIndex,
    batchStartPage,
    batchTotalPages,
    sliceCount,
    previewUrl,
  ]);

  // Sync native <dialog> open/close and keyboard pagination
  const openLightbox = () => {
    setZoomDetail(false);
    setIsLightboxOpen(true);
    const dlg = dialogRef.current;
    if (dlg && !dlg.open) {
      dlg.showModal();
    }
  };

  const closeLightbox = () => {
    const dlg = dialogRef.current;
    if (dlg && dlg.open) {
      dlg.close();
    }
    setIsLightboxOpen(false);
  };

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setSliceIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setSliceIndex((i) => Math.min(sliceCount - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLightboxOpen, sliceCount]);

  const marginRatioX =
    item.plan.sheetWidthMm > 0
      ? (item.plan.printMarginMm / item.plan.sheetWidthMm) * 100
      : 0;
  const marginRatioY =
    item.plan.sheetHeightMm > 0
      ? (item.plan.printMarginMm / item.plan.sheetHeightMm) * 100
      : 0;

  const paperSummary = `${item.plan.paperSize} ${
    item.plan.optimalOrientation === "landscape" ? "横向" : "纵向"
  } · ${Math.round(item.plan.sheetWidthMm)}×${Math.round(item.plan.sheetHeightMm)}mm`;

  return (
    <div className="border-b border-slate-200/90 bg-slate-50/70 p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Eye className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-800">输出效果预览</h2>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showMarginGuide}
              onChange={(e) => setShowMarginGuide(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>边距线</span>
          </label>

          {previewUrl && (
            <button
              type="button"
              onClick={openLightbox}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              title="放大查看清晰度细节"
            >
              <Maximize2 className="h-3 w-3" />
              <span>放大</span>
            </button>
          )}
        </div>
      </div>

      {/* Clickable sheet preview frame */}
      <div className="flex flex-col items-center justify-center rounded-xl bg-slate-200/60 p-3 min-h-[210px]">
        {previewUrl ? (
          <button
            type="button"
            onClick={openLightbox}
            className="group relative inline-block bg-white shadow-md ring-1 ring-slate-300/80 hover:ring-2 hover:ring-blue-500 transition-all cursor-zoom-in text-left"
            title="点击放大查看高清效果"
          >
            <img
              src={previewUrl}
              alt={`第 ${safeSliceIndex + 1} 页输出预览`}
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
            <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
              <Search className="h-3 w-3" />
              点击放大
            </span>
          </button>
        ) : (
          <div className="text-xs text-slate-400">正在生成预览…</div>
        )}

        {/* Pagination & spec footer */}
        <div className="mt-2.5 flex w-full items-center justify-between text-xs text-slate-600">
          <span className="text-[11px] text-slate-500">{paperSummary}</span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeSliceIndex === 0}
              onClick={() => setSliceIndex((i) => Math.max(0, i - 1))}
              className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
              aria-label="上一页"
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
              aria-label="下一页"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* High-resolution enlarged preview dialog */}
      <dialog
        ref={dialogRef}
        onClose={() => setIsLightboxOpen(false)}
        onClick={(e) => {
          // Light-dismiss when clicking backdrop outside dialog box
          if (e.target === dialogRef.current) {
            closeLightbox();
          }
        }}
        className="m-auto h-[92vh] w-[94vw] max-w-6xl rounded-2xl border border-slate-200 bg-[#f1f0eb] p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/65 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex h-full flex-col">
          {/* Modal header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-bold text-slate-900">
                输出大图预览 · 第 {safeSliceIndex + 1} / {sliceCount} 页
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                {paperSummary}
              </span>
              {isHdRendering && (
                <span className="inline-flex items-center gap-1 text-blue-600 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  正在加载高清细节…
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none mr-1">
                <input
                  type="checkbox"
                  checked={showMarginGuide}
                  onChange={(e) => setShowMarginGuide(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span>显示页边距线</span>
              </label>

              <button
                type="button"
                onClick={() => setZoomDetail((z) => !z)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                  zoomDetail
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {zoomDetail ? (
                  <>
                    <ZoomOut className="h-3.5 w-3.5" />
                    <span>适应窗口</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>放大看字迹</span>
                  </>
                )}
              </button>

              {sliceCount > 1 && (
                <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
                  <button
                    type="button"
                    disabled={safeSliceIndex === 0}
                    onClick={() => setSliceIndex((i) => Math.max(0, i - 1))}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                  >
                    上一页
                  </button>
                  <button
                    type="button"
                    disabled={safeSliceIndex >= sliceCount - 1}
                    onClick={() =>
                      setSliceIndex((i) => Math.min(sliceCount - 1, i + 1))
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                  >
                    下一页
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={closeLightbox}
                className="ml-1 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="关闭大图预览"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Modal viewport */}
          <div
            className={`flex-1 overflow-auto p-6 flex ${
              zoomDetail
                ? "items-start justify-center"
                : "items-center justify-center"
            }`}
          >
            {(hdPreviewUrl ?? previewUrl) && (
              <div
                onClick={() => setZoomDetail((z) => !z)}
                className={`relative inline-block bg-white shadow-xl ring-1 ring-slate-300 ${
                  zoomDetail ? "cursor-zoom-out" : "cursor-zoom-in"
                }`}
                title={zoomDetail ? "点击恢复适应窗口" : "点击放大检查字迹细节"}
              >
                <img
                  src={hdPreviewUrl ?? previewUrl ?? ""}
                  alt={`第 ${safeSliceIndex + 1} 页高清输出预览`}
                  className={
                    zoomDetail
                      ? "block w-[1350px] max-w-none h-auto"
                      : "block max-h-[calc(92vh-105px)] max-w-[calc(94vw-64px)] w-auto h-auto object-contain"
                  }
                />
                {showMarginGuide && item.plan.printMarginMm > 0 && (
                  <div
                    className="pointer-events-none absolute border border-dashed border-sky-400/90"
                    style={{
                      left: `${marginRatioX}%`,
                      right: `${marginRatioX}%`,
                      top: `${marginRatioY}%`,
                      bottom: `${marginRatioY}%`,
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
