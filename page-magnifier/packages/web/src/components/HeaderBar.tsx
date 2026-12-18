import {
  Download,
  FileImage,
  FilePlus2,
  Loader2,
  Printer,
  Sparkles,
} from "lucide-react";
import type { ExportProgress } from "../types.js";

interface HeaderBarProps {
  totalSourcePages: number;
  selectedSourcePages: number;
  totalOutputSheets: number;
  progress: ExportProgress;
  onAddFiles: () => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  onDirectPrint: () => void;
}

export function HeaderBar({
  totalSourcePages,
  selectedSourcePages,
  totalOutputSheets,
  progress,
  onAddFiles,
  onExportPdf,
  onExportPng,
  onDirectPrint,
}: HeaderBarProps) {
  const disabled = selectedSourcePages === 0 || progress.active;

  return (
    <header className="shrink-0 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                大字拆页印
              </h1>
              <span className="text-xs font-medium text-slate-400">
                Page Magnifier
              </span>
            </div>
            <p className="text-xs text-slate-500">
              100% 本地离线处理 · 试卷与歌谱智能放大拆分
            </p>
          </div>
        </div>

        {/* Progress indicator or summary */}
        <div className="flex items-center gap-3">
          {progress.active ? (
            <div className="flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3.5 py-1.5 text-xs font-medium text-blue-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>{progress.message}</span>
              {progress.total > 0 && (
                <span className="tabular-nums text-blue-600">
                  ({Math.round((progress.current / progress.total) * 100)}%)
                </span>
              )}
            </div>
          ) : (
            totalSourcePages > 0 && (
              <div className="hidden md:flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                <span>
                  已选 <strong className="text-slate-900">{selectedSourcePages}</strong> / {totalSourcePages} 源页
                </span>
                <span className="text-slate-300">→</span>
                <span>
                  将输出 <strong className="text-blue-700">{totalOutputSheets}</strong> 张成品页
                </span>
              </div>
            )
          )}

          {/* Primary Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddFiles}
              disabled={progress.active}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4 text-slate-600" />
              <span>导入文件</span>
            </button>

            <button
              type="button"
              onClick={onExportPng}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-45 transition-colors cursor-pointer"
              title="导出高清 PNG（多页自动打包 ZIP）"
            >
              <FileImage className="h-4 w-4 text-slate-600" />
              <span>导出图片</span>
            </button>

            <button
              type="button"
              onClick={onDirectPrint}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 active:bg-blue-200/70 disabled:opacity-45 transition-colors cursor-pointer"
              title="直接调用浏览器打印对话框"
            >
              <Printer className="h-4 w-4" />
              <span>直接打印</span>
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:bg-blue-800 disabled:opacity-45 transition-colors cursor-pointer"
              title="导出打印就绪的多页 A4 PDF"
            >
              <Download className="h-4 w-4" />
              <span>导出 PDF</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
