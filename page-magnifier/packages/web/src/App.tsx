import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Music,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  createSplitPlan,
  type ContentBounds,
  type PagePlanOptions,
} from "@pocket-tools/page-magnifier-core";
import {
  createDemoSourcePage,
  decodeImageFile,
  type DecodedSourcePage,
} from "./adapters/imageDecode.js";
import { exportQueueToPdf } from "./adapters/pdfExport.js";
import { decodePdfFile } from "./adapters/pdfInput.js";
import { exportQueueToPng } from "./adapters/pngExport.js";
import { printQueueDirectly } from "./adapters/printExport.js";
import { ControlPanel } from "./components/ControlPanel.js";
import { HeaderBar } from "./components/HeaderBar.js";
import { OutputPreview } from "./components/OutputPreview.js";
import { PageQueuePanel } from "./components/PageQueuePanel.js";
import { SourceEditor } from "./components/SourceEditor.js";
import { loadUserPreferences, saveUserPreferences } from "./storage.js";
import type { ExportProgress, PageQueueItem } from "./types.js";

const IDLE_PROGRESS: ExportProgress = {
  active: false,
  action: null,
  current: 0,
  total: 0,
  message: "",
};

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildQueueItem(
  decoded: DecodedSourcePage,
  options: PagePlanOptions,
): PageQueueItem {
  const plan = createSplitPlan(decoded.previewImage, options);
  return {
    id: makeId(),
    name: decoded.name,
    sourceKind: decoded.sourceKind,
    sourcePageNumber: decoded.sourcePageNumber,
    selected: true,
    originalWidth: decoded.originalWidth,
    originalHeight: decoded.originalHeight,
    previewImage: decoded.previewImage,
    previewUrl: decoded.previewUrl,
    loadFullImage: decoded.loadFullImage,
    options: { ...options },
    plan,
  };
}

function recomputeItem(
  item: PageQueueItem,
  nextOptions: PagePlanOptions,
  nextCustomBounds: ContentBounds | undefined,
  nextManualSeams: readonly number[] | undefined,
): PageQueueItem {
  const plan = createSplitPlan(item.previewImage, nextOptions, {
    contentBounds: nextCustomBounds,
    manualSeamPositions: nextManualSeams,
  });
  return {
    ...item,
    options: nextOptions,
    customBounds: nextCustomBounds,
    manualSeams: nextManualSeams,
    plan,
  };
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [defaultOptions, setDefaultOptions] = useState<PagePlanOptions>(() =>
    loadUserPreferences(),
  );
  const [queue, setQueue] = useState<PageQueueItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ExportProgress>(IDLE_PROGRESS);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const activeItem = useMemo(
    () => queue.find((item) => item.id === activeId) ?? queue[0] ?? null,
    [queue, activeId],
  );

  const selectedItems = useMemo(
    () => queue.filter((item) => item.selected),
    [queue],
  );

  const totalOutputSheets = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.plan.slices.length, 0),
    [selectedItems],
  );

  // Batch offset for active item's live preview page numbers
  const activeBatchStartPage = useMemo(() => {
    if (!activeItem) return 1;
    let offset = 1;
    for (const item of selectedItems) {
      if (item.id === activeItem.id) return offset;
      offset += item.plan.slices.length;
    }
    return 1;
  }, [selectedItems, activeItem]);

  const ingestFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      setErrorMsg(null);
      setProgress({
        active: true,
        action: null,
        current: 0,
        total: list.length,
        message: "正在解析导入文件…",
      });

      const added: PageQueueItem[] = [];
      try {
        for (let i = 0; i < list.length; i++) {
          const file = list[i]!;
          const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");

          if (isPdf) {
            const pdfPages = await decodePdfFile(file, (p, total) => {
              setProgress({
                active: true,
                action: null,
                current: p,
                total,
                message: `正在解析 PDF：${file.name}（第 ${p}/${total} 页）`,
              });
            });
            for (const decoded of pdfPages) {
              added.push(buildQueueItem(decoded, defaultOptions));
            }
          } else if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name)) {
            setProgress({
              active: true,
              action: null,
              current: i + 1,
              total: list.length,
              message: `正在分析图片版面：${file.name}`,
            });
            const decoded = await decodeImageFile(file);
            added.push(buildQueueItem(decoded, defaultOptions));
          }
        }

        if (added.length > 0) {
          setQueue((prev) => [...prev, ...added]);
          setActiveId((prev) => prev ?? added[0]!.id);
        } else {
          setErrorMsg("未识别到受支持的图片（JPG/PNG/WebP）或 PDF 文件。");
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "文件解析失败，请重试。",
        );
      } finally {
        setProgress(IDLE_PROGRESS);
      }
    },
    [defaultOptions],
  );

  // Global clipboard paste support (Ctrl+V screenshots)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        void ingestFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [ingestFiles]);

  const handleLoadDemo = async (kind: "exam" | "score") => {
    setErrorMsg(null);
    const decoded = await createDemoSourcePage(kind);
    const presetOptions: PagePlanOptions = {
      ...defaultOptions,
      enhancementPreset:
        kind === "score" ? "high-contrast-mono" : "clear-document",
    };
    const item = buildQueueItem(decoded, presetOptions);
    setQueue((prev) => [...prev, item]);
    setActiveId(item.id);
  };

  const handleUpdateActiveOptions = (patch: Partial<PagePlanOptions>) => {
    if (!activeItem) return;
    const nextOptions: PagePlanOptions = { ...activeItem.options, ...patch };
    setDefaultOptions(nextOptions);
    saveUserPreferences(nextOptions);

    // If pageCount or splitAxis changed, clear manual seams so auto-detection recalculates cleanly
    const shouldResetManualSeams =
      patch.pageCount !== undefined || patch.splitAxis !== undefined;

    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? recomputeItem(
              item,
              nextOptions,
              item.customBounds,
              shouldResetManualSeams ? undefined : item.manualSeams,
            )
          : item,
      ),
    );
  };

  const handleApplyCurrentToAll = () => {
    if (!activeItem) return;
    const template = activeItem.options;
    setDefaultOptions(template);
    saveUserPreferences(template);
    setQueue((prev) =>
      prev.map((item) =>
        recomputeItem(item, { ...template }, item.customBounds, undefined),
      ),
    );
  };

  const handleChangeBounds = (bounds: ContentBounds) => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? recomputeItem(item, item.options, bounds, undefined)
          : item,
      ),
    );
  };

  const handleResetBounds = () => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? recomputeItem(item, item.options, undefined, undefined)
          : item,
      ),
    );
  };

  const handleChangeSeam = (seamIndex: number, normalizedPos: number) => {
    if (!activeItem) return;
    const currentPositions = activeItem.plan.seams.map((s) => s.position);
    if (seamIndex < 0 || seamIndex >= currentPositions.length) return;
    currentPositions[seamIndex] = normalizedPos;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? recomputeItem(item, item.options, item.customBounds, currentPositions)
          : item,
      ),
    );
  };

  const handleResetSeams = () => {
    if (!activeItem) return;
    setQueue((prev) =>
      prev.map((item) =>
        item.id === activeItem.id
          ? recomputeItem(item, item.options, item.customBounds, undefined)
          : item,
      ),
    );
  };

  const runExportAction = async (action: "pdf" | "png" | "print") => {
    if (selectedItems.length === 0 || progress.active) return;
    setErrorMsg(null);
    setProgress({
      active: true,
      action,
      current: 0,
      total: totalOutputSheets,
      message: "准备开始渲染…",
    });

    try {
      const onProgress = (current: number, total: number, message: string) => {
        setProgress({ active: true, action, current, total, message });
      };
      if (action === "pdf") {
        await exportQueueToPdf(queue, onProgress);
      } else if (action === "png") {
        await exportQueueToPng(queue, onProgress);
      } else {
        await printQueueDirectly(queue, onProgress);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "导出失败，请重试。");
    } finally {
      setProgress(IDLE_PROGRESS);
    }
  };

  return (
    <div
      className="flex h-screen flex-col overflow-hidden bg-[#f5f4f0]"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (e.dataTransfer.files.length > 0) {
          void ingestFiles(e.dataTransfer.files);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void ingestFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      <HeaderBar
        totalSourcePages={queue.length}
        selectedSourcePages={selectedItems.length}
        totalOutputSheets={totalOutputSheets}
        progress={progress}
        onAddFiles={() => fileInputRef.current?.click()}
        onExportPdf={() => void runExportAction("pdf")}
        onExportPng={() => void runExportAction("png")}
        onDirectPrint={() => void runExportAction("print")}
      />

      {errorMsg && (
        <div className="flex items-center justify-between bg-red-50 border-b border-red-200 px-4 py-2 text-xs text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-semibold underline cursor-pointer"
          >
            关闭
          </button>
        </div>
      )}

      {/* Main Content */}
      {queue.length === 0 ? (
        <main className="flex flex-1 items-center justify-center p-6 overflow-y-auto">
          <div className="w-full max-w-2xl space-y-6">
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`group rounded-2xl border-2 border-dashed bg-white p-10 text-center shadow-sm transition-all cursor-pointer ${
                isDragOver
                  ? "border-blue-500 bg-blue-50/50 scale-[1.01]"
                  : "border-slate-300 hover:border-blue-400 hover:bg-blue-50/20"
              }`}
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-105 transition-transform">
                <Upload className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                拖入试卷扫描件、歌谱图片或 PDF
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                点击选择文件，或直接 <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">Ctrl + V</kbd> 粘贴截图 · 支持 JPG / PNG / WebP / 多页 PDF
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="font-bold text-slate-800">A4 试卷 1 变 2</div>
                  <p className="mt-1 text-slate-500">
                    自动沿题间空白缝拆为 2 页横向 A4，字号等比放大约 141%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="font-bold text-slate-800">老人高清歌谱</div>
                  <p className="mt-1 text-slate-500">
                    不切坏乐行，去灰底增白、细线附点加黑，全页音符大小一致
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="font-bold text-slate-800 flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    纯本地离线
                  </div>
                  <p className="mt-1 text-slate-500">
                    图片绝不上传服务器，支持直接打印、多页 PDF 与 PNG 导出
                  </p>
                </div>
              </div>
            </div>

            {/* Instant built-in samples */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                手边暂时没图？点此立刻体验：
              </span>
              <button
                type="button"
                onClick={() => void handleLoadDemo("exam")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                载入模拟 A4 数学试卷
              </button>
              <button
                type="button"
                onClick={() => void handleLoadDemo("score")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <Music className="h-3.5 w-3.5 text-emerald-600" />
                载入模拟葫芦丝简谱
              </button>
            </div>
          </div>
        </main>
      ) : (
        <main className="flex flex-1 min-h-0 flex-col lg:grid lg:grid-cols-[248px_minmax(0,1fr)_336px]">
          {/* Compact page switcher on small/tablet screens */}
          {queue.length > 1 && (
            <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 text-xs">
              {queue.map((item, idx) => {
                const active = item.id === activeItem?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`shrink-0 rounded-full border px-3 py-1 font-medium cursor-pointer ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {idx + 1}. {item.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Left: Page Queue */}
          <div className="hidden lg:block min-h-0">
            <PageQueuePanel
              items={queue}
              activeId={activeItem?.id ?? null}
              onSelectActive={setActiveId}
              onToggleSelected={(id) =>
                setQueue((prev) =>
                  prev.map((item) =>
                    item.id === id
                      ? { ...item, selected: !item.selected }
                      : item,
                  ),
                )
              }
              onMoveItem={(id, delta) =>
                setQueue((prev) => {
                  const idx = prev.findIndex((i) => i.id === id);
                  const target = idx + delta;
                  if (idx < 0 || target < 0 || target >= prev.length) return prev;
                  const copy = [...prev];
                  const [moved] = copy.splice(idx, 1);
                  copy.splice(target, 0, moved!);
                  return copy;
                })
              }
              onRemoveItem={(id) =>
                setQueue((prev) => {
                  const next = prev.filter((i) => i.id !== id);
                  if (activeId === id) setActiveId(next[0]?.id ?? null);
                  return next;
                })
              }
              onClearAll={() => {
                setQueue([]);
                setActiveId(null);
              }}
              onApplyCurrentToAll={handleApplyCurrentToAll}
              onAddFiles={() => fileInputRef.current?.click()}
            />
          </div>

          {/* Center: Source Page Interactive Editor */}
          <div className="min-h-0">
            {activeItem && (
              <SourceEditor
                item={activeItem}
                onChangeBounds={handleChangeBounds}
                onResetBounds={handleResetBounds}
                onChangeSeam={handleChangeSeam}
                onResetSeams={handleResetSeams}
              />
            )}
          </div>

          {/* Right: Live Output Preview + Controls */}
          <aside className="flex min-h-0 flex-col border-l border-slate-200/90 bg-white">
            {activeItem && (
              <>
                <OutputPreview
                  item={activeItem}
                  batchStartPage={activeBatchStartPage}
                  batchTotalPages={totalOutputSheets}
                />
                <ControlPanel
                  options={activeItem.options}
                  onChange={handleUpdateActiveOptions}
                />
              </>
            )}
          </aside>
        </main>
      )}

      {/* Full-window drag overlay when files are already loaded */}
      {isDragOver && queue.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-blue-600/15 backdrop-blur-[2px]">
          <div className="rounded-2xl border-2 border-dashed border-blue-600 bg-white px-8 py-6 text-center shadow-xl">
            <Upload className="mx-auto mb-2 h-8 w-8 text-blue-600" />
            <p className="text-base font-bold text-slate-900">
              松开鼠标，追加到页面队列
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
