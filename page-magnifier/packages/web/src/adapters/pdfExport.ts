import { PDFDocument } from "pdf-lib";
import { createSplitPlan, mmToPt } from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";
import { canvasToPngBlob, renderComposedSheetToCanvas } from "./pageLabel.js";
import { composeOutputSheetAsync } from "./workerClient.js";

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Stream-render all selected Source Pages into a single print-ready multi-page PDF.
 * Each page is encoded and freed immediately to keep memory low on large batches.
 */
export async function exportQueueToPdf(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
): Promise<void> {
  const selected = items.filter((item) => item.selected);
  if (selected.length === 0) return;

  const totalOutputSheets = selected.reduce(
    (sum, item) => sum + item.plan.slices.length,
    0,
  );
  const pdfDoc = await PDFDocument.create();
  let renderedCount = 0;

  for (const item of selected) {
    onProgress(renderedCount, totalOutputSheets, `正在读取高清原图：${item.name}`);
    const fullImage = await item.loadFullImage();

    // Map preview-normalized Content Bounds & seams deterministically onto full-res dimensions
    const fullPlan = createSplitPlan(fullImage, item.options, {
      contentBounds: item.plan.contentBounds,
      manualSeamPositions: item.plan.seams.map((s) => s.position),
    });

    for (let s = 0; s < fullPlan.slices.length; s++) {
      renderedCount++;
      onProgress(
        renderedCount,
        totalOutputSheets,
        `正在生成第 ${renderedCount} / ${totalOutputSheets} 页（${item.options.dpi} DPI）`,
      );

      const composed = await composeOutputSheetAsync(fullImage, fullPlan, s, {
        dpi: item.options.dpi,
        enhancementPreset: item.options.enhancementPreset,
        pageLabelStyle: item.options.pageLabelStyle,
      });

      const canvas = renderComposedSheetToCanvas(
        composed,
        renderedCount,
        totalOutputSheets,
        item.options.pageLabelStyle,
      );

      const pngBlob = await canvasToPngBlob(canvas);
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const embedded = await pdfDoc.embedPng(pngBytes);

      const pageW = mmToPt(composed.sheetWidthMm);
      const pageH = mmToPt(composed.sheetHeightMm);
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pageW,
        height: pageH,
      });

      // Release canvas backing store promptly
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  onProgress(totalOutputSheets, totalOutputSheets, "正在打包 PDF 文件…");
  const pdfBytes = await pdfDoc.save();
  const baseName =
    selected.length === 1
      ? `${selected[0]!.name}_放大拆分`
      : `放大拆分_${totalOutputSheets}页`;
  triggerFileDownload(
    new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
    `${baseName}.pdf`,
  );
}
