import { useRef, useState } from "react";
import {
  AlertTriangle,
  Crop,
  RotateCcw,
  Scissors,
  Sparkles,
} from "lucide-react";
import {
  clampContentBounds,
  type ContentBounds,
} from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";

interface SourceEditorProps {
  item: PageQueueItem;
  onChangeBounds: (bounds: ContentBounds) => void;
  onResetBounds: () => void;
  onChangeSeam: (seamIndex: number, normalizedPos: number) => void;
  onResetSeams: () => void;
}

type DragTarget =
  | { kind: "edge"; edge: "left" | "right" | "top" | "bottom" }
  | { kind: "seam"; index: number };

function formatSeamLabel(index: number, totalSeams: number, isWarn: boolean): string {
  const base =
    totalSeams === 1 ? "分页线" : `第 ${index + 1} / ${index + 2} 页分界`;
  return isWarn ? `${base} · 已留重叠` : base;
}

export function SourceEditor({
  item,
  onChangeBounds,
  onResetBounds,
  onChangeSeam,
  onResetSeams,
}: SourceEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<DragTarget | null>(null);

  const { plan } = item;
  const bounds = plan.contentBounds;
  const isHorizontal = plan.splitAxis === "horizontal";

  const updateFromPointer = (
    clientX: number,
    clientY: number,
    target: DragTarget,
  ) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    if (target.kind === "edge") {
      const next: ContentBounds = {
        left:
          target.edge === "left" ? Math.min(nx, bounds.right - 0.1) : bounds.left,
        right:
          target.edge === "right" ? Math.max(nx, bounds.left + 0.1) : bounds.right,
        top:
          target.edge === "top" ? Math.min(ny, bounds.bottom - 0.1) : bounds.top,
        bottom:
          target.edge === "bottom" ? Math.max(ny, bounds.top + 0.1) : bounds.bottom,
      };
      onChangeBounds(clampContentBounds(next));
    } else {
      const pos = isHorizontal ? ny : nx;
      onChangeSeam(target.index, pos);
    }
  };

  const handlePointerDown = (
    e: React.PointerEvent<HTMLElement>,
    target: DragTarget,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(target);
    updateFromPointer(e.clientX, e.clientY, target);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY, dragging);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(null);
  };

  const gainPercent = Math.round(plan.magnificationGain * 100);
  const splitSummary =
    plan.pageCount <= 1
      ? "不分页"
      : `${isHorizontal ? "上下分" : "左右分"} ${plan.pageCount} 页`;
  const orientLabel =
    plan.optimalOrientation === "landscape" ? "横向" : "纵向";

  return (
    <section className="flex h-full flex-col bg-[#f1f0eb]">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-800">{item.name}</span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600 tabular-nums">
            {item.originalWidth} × {item.originalHeight} px
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
            <Sparkles className="h-3 w-3" />
            {splitSummary} · {orientLabel} {plan.paperSize}
            {gainPercent > 105 ? `（约放大 ${gainPercent}%）` : ""}
          </span>
          {plan.deskewAngleDeg !== 0 && (
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
              已自动摆正{" "}
              {plan.deskewAngleDeg > 0
                ? `+${plan.deskewAngleDeg}°`
                : `${plan.deskewAngleDeg}°`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {item.customBounds && (
            <button
              type="button"
              onClick={onResetBounds}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <Crop className="h-3 w-3" />
              <span>重置裁剪范围</span>
            </button>
          )}
          {item.manualSeams && (
            <button
              type="button"
              onClick={onResetSeams}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重置分页位置</span>
            </button>
          )}
        </div>
      </div>

      {/* Warning banner when a seam crosses dense graphics/tables */}
      {plan.hasSeamWarning && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            橙色分页线经过了图表或密集内容，已自动保留{" "}
            <strong>{Math.round(item.options.overlapRatio * 100)}% 重叠内容</strong>
            以防缺字；您也可以直接拖动分页线调整位置。
          </span>
        </div>
      )}

      {/* Interactive Image Stage */}
      <div className="flex-1 overflow-auto p-5 flex items-center justify-center">
        <div
          ref={stageRef}
          className="relative inline-block select-none shadow-lg ring-1 ring-slate-300/80 bg-white max-w-full"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <img
            src={item.previewUrl}
            alt={item.name}
            draggable={false}
            className="block max-h-[calc(100vh-195px)] max-w-full w-auto h-auto object-contain"
          />

          {/* 4 outer crop masks indicating excluded margins / watermarks */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-0 bg-slate-900/40"
            style={{ height: `${bounds.top * 100}%` }}
          />
          <div
            className="pointer-events-none absolute left-0 right-0 bottom-0 bg-slate-900/40"
            style={{ height: `${(1 - bounds.bottom) * 100}%` }}
          />
          <div
            className="pointer-events-none absolute left-0 bg-slate-900/40"
            style={{
              top: `${bounds.top * 100}%`,
              height: `${(bounds.bottom - bounds.top) * 100}%`,
              width: `${bounds.left * 100}%`,
            }}
          />
          <div
            className="pointer-events-none absolute right-0 bg-slate-900/40"
            style={{
              top: `${bounds.top * 100}%`,
              height: `${(bounds.bottom - bounds.top) * 100}%`,
              width: `${(1 - bounds.right) * 100}%`,
            }}
          />

          {/* Content Bounds active border */}
          <div
            className="pointer-events-none absolute border-2 border-emerald-500/90"
            style={{
              left: `${bounds.left * 100}%`,
              top: `${bounds.top * 100}%`,
              width: `${(bounds.right - bounds.left) * 100}%`,
              height: `${(bounds.bottom - bounds.top) * 100}%`,
            }}
          />

          {/* Draggable Content Bounds edges */}
          <div
            role="slider"
            aria-label="拖动上边框调整裁剪范围"
            onPointerDown={(e) =>
              handlePointerDown(e, { kind: "edge", edge: "top" })
            }
            className="absolute z-20 flex items-center justify-center cursor-ns-resize group"
            style={{
              left: `${bounds.left * 100}%`,
              width: `${(bounds.right - bounds.left) * 100}%`,
              top: `calc(${bounds.top * 100}% - 8px)`,
              height: "16px",
            }}
          >
            <span className="h-1.5 w-12 rounded-full bg-emerald-500 shadow group-hover:bg-emerald-400 group-hover:scale-x-110 transition-transform" />
          </div>

          <div
            role="slider"
            aria-label="拖动下边框调整裁剪范围"
            onPointerDown={(e) =>
              handlePointerDown(e, { kind: "edge", edge: "bottom" })
            }
            className="absolute z-20 flex items-center justify-center cursor-ns-resize group"
            style={{
              left: `${bounds.left * 100}%`,
              width: `${(bounds.right - bounds.left) * 100}%`,
              top: `calc(${bounds.bottom * 100}% - 8px)`,
              height: "16px",
            }}
          >
            <span className="h-1.5 w-12 rounded-full bg-emerald-500 shadow group-hover:bg-emerald-400 group-hover:scale-x-110 transition-transform" />
          </div>

          <div
            role="slider"
            aria-label="拖动左边框调整裁剪范围"
            onPointerDown={(e) =>
              handlePointerDown(e, { kind: "edge", edge: "left" })
            }
            className="absolute z-20 flex items-center justify-center cursor-ew-resize group"
            style={{
              top: `${bounds.top * 100}%`,
              height: `${(bounds.bottom - bounds.top) * 100}%`,
              left: `calc(${bounds.left * 100}% - 8px)`,
              width: "16px",
            }}
          >
            <span className="w-1.5 h-12 rounded-full bg-emerald-500 shadow group-hover:bg-emerald-400 group-hover:scale-y-110 transition-transform" />
          </div>

          <div
            role="slider"
            aria-label="拖动右边框调整裁剪范围"
            onPointerDown={(e) =>
              handlePointerDown(e, { kind: "edge", edge: "right" })
            }
            className="absolute z-20 flex items-center justify-center cursor-ew-resize group"
            style={{
              top: `${bounds.top * 100}%`,
              height: `${(bounds.bottom - bounds.top) * 100}%`,
              left: `calc(${bounds.right * 100}% - 8px)`,
              width: "16px",
            }}
          >
            <span className="w-1.5 h-12 rounded-full bg-emerald-500 shadow group-hover:bg-emerald-400 group-hover:scale-y-110 transition-transform" />
          </div>

          {/* Overlap Band highlights */}
          {plan.seams.map((seam, idx) => {
            const sliceBefore = plan.slices[idx];
            const sliceAfter = plan.slices[idx + 1];
            const overlapStart = sliceAfter?.overlapStart ?? 0;
            const overlapEnd = sliceBefore?.overlapEnd ?? 0;
            if (overlapStart + overlapEnd <= 0.0005) return null;

            const startPos = seam.position - overlapStart;
            const totalBand = overlapStart + overlapEnd;

            return isHorizontal ? (
              <div
                key={`ov-${idx}`}
                className="pointer-events-none absolute bg-amber-400/25 border-y border-amber-400/60"
                style={{
                  left: `${bounds.left * 100}%`,
                  width: `${(bounds.right - bounds.left) * 100}%`,
                  top: `${startPos * 100}%`,
                  height: `${totalBand * 100}%`,
                }}
              />
            ) : (
              <div
                key={`ov-${idx}`}
                className="pointer-events-none absolute bg-amber-400/25 border-x border-amber-400/60"
                style={{
                  top: `${bounds.top * 100}%`,
                  height: `${(bounds.bottom - bounds.top) * 100}%`,
                  left: `${startPos * 100}%`,
                  width: `${totalBand * 100}%`,
                }}
              />
            );
          })}

          {/* Draggable pagination lines */}
          {plan.seams.map((seam, idx) => {
            const isWarn = seam.hasWarning;
            const lineColor = isWarn ? "border-amber-500" : "border-blue-600";
            const pillColor = isWarn
              ? "bg-amber-600 text-white"
              : "bg-blue-600 text-white";
            const labelText = formatSeamLabel(idx, plan.seams.length, isWarn);

            return isHorizontal ? (
              <div
                key={`seam-${idx}`}
                role="slider"
                aria-label={`拖动调整${labelText}`}
                onPointerDown={(e) =>
                  handlePointerDown(e, { kind: "seam", index: idx })
                }
                className="absolute z-30 flex items-center justify-center cursor-ns-resize group"
                style={{
                  left: `${bounds.left * 100}%`,
                  width: `${(bounds.right - bounds.left) * 100}%`,
                  top: `calc(${seam.position * 100}% - 10px)`,
                  height: "20px",
                }}
              >
                <div
                  className={`w-full border-t-2 border-dashed ${lineColor}`}
                />
                <span
                  className={`absolute inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm whitespace-nowrap ${pillColor}`}
                >
                  <Scissors className="h-3 w-3" />
                  {labelText}
                </span>
              </div>
            ) : (
              <div
                key={`seam-${idx}`}
                role="slider"
                aria-label={`拖动调整${labelText}`}
                onPointerDown={(e) =>
                  handlePointerDown(e, { kind: "seam", index: idx })
                }
                className="absolute z-30 flex items-center justify-center cursor-ew-resize group"
                style={{
                  top: `${bounds.top * 100}%`,
                  height: `${(bounds.bottom - bounds.top) * 100}%`,
                  left: `calc(${seam.position * 100}% - 10px)`,
                  width: "20px",
                }}
              >
                <div
                  className={`h-full border-l-2 border-dashed ${lineColor}`}
                />
                <span
                  className={`absolute inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm whitespace-nowrap ${pillColor}`}
                >
                  <Scissors className="h-3 w-3" />
                  {labelText}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom hint bar */}
      <div className="border-t border-slate-200/80 bg-white/75 px-4 py-1.5 text-[11px] text-slate-500 flex items-center justify-between">
        <span>
          拖动<strong className="text-emerald-700">绿色边框</strong>可裁去多余白边或页脚水印；拖动
          <strong className="text-blue-700">蓝色分页线</strong>可微调分页位置
        </span>
        <span className="hidden sm:inline text-slate-400">
          支持 Ctrl + V 直接粘贴截图
        </span>
      </div>
    </section>
  );
}
