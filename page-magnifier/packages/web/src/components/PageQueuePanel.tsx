import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  CopyCheck,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import type { PageQueueItem } from "../types.js";

interface PageQueuePanelProps {
  items: readonly PageQueueItem[];
  activeId: string | null;
  onSelectActive: (id: string) => void;
  onToggleSelected: (id: string) => void;
  onMoveItem: (id: string, delta: -1 | 1) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onApplyCurrentToAll: () => void;
  onAddFiles: () => void;
}

export function PageQueuePanel({
  items,
  activeId,
  onSelectActive,
  onToggleSelected,
  onMoveItem,
  onRemoveItem,
  onClearAll,
  onApplyCurrentToAll,
  onAddFiles,
}: PageQueuePanelProps) {
  return (
    <aside className="flex h-full flex-col border-r border-slate-200/90 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
        <div>
          <h2 className="text-sm font-bold text-slate-800">页面列表</h2>
          <p className="text-[11px] text-slate-500">共 {items.length} 页</p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
          >
            清空列表
          </button>
        )}
      </div>

      {/* Queue list */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {items.map((item, idx) => {
          const isActive = item.id === activeId;
          const orientLabel =
            item.plan.optimalOrientation === "landscape" ? "横向" : "纵向";
          const gainPct = Math.round(item.plan.magnificationGain * 100);
          const splitLabel =
            item.plan.pageCount <= 1
              ? "不分页"
              : `分 ${item.plan.pageCount} 页`;

          return (
            <div
              key={item.id}
              onClick={() => onSelectActive(item.id)}
              className={`group relative rounded-xl border p-2 transition-all cursor-pointer ${
                isActive
                  ? "border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/15"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {/* Thumbnail */}
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-50">
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute bottom-0.5 left-0.5 rounded bg-slate-900/75 px-1 text-[10px] font-semibold text-white">
                    {idx + 1}
                  </span>
                </div>

                {/* Meta */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p
                      className="truncate text-xs font-semibold text-slate-800"
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSelected(item.id);
                      }}
                      className="shrink-0 text-slate-400 hover:text-blue-600 cursor-pointer"
                      title={item.selected ? "取消勾选此页" : "勾选此页参与输出"}
                    >
                      {item.selected ? (
                        <CheckSquare className="h-4 w-4 text-blue-600" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {splitLabel}
                    </span>
                    <span className="inline-flex items-center rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                      {orientLabel} {item.plan.paperSize}
                    </span>
                    {gainPct > 105 && (
                      <span className="inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        放大 {gainPct}%
                      </span>
                    )}
                  </div>

                  {item.plan.hasSeamWarning && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-700">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>分页处已留重叠</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Reorder & delete actions */}
              <div className="mt-1.5 flex items-center justify-end gap-1 border-t border-slate-100 pt-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveItem(item.id, -1);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  title="上移"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveItem(item.id, 1);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  title="下移"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveItem(item.id);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  title="移除此页"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer batch actions */}
      <div className="border-t border-slate-100 p-2.5 space-y-2 bg-slate-50/70">
        {items.length > 1 && (
          <button
            type="button"
            onClick={onApplyCurrentToAll}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
          >
            <CopyCheck className="h-3.5 w-3.5" />
            <span>应用当前设置到全部页面</span>
          </button>
        )}
        <button
          type="button"
          onClick={onAddFiles}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>添加图片或 PDF</span>
        </button>
      </div>
    </aside>
  );
}
