import JSZip from "jszip";
import { createSplitPlan } from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";
import { canvasToPngBlob, renderComposedSheetToCanvas } from "./pageLabel.js";
import { triggerFileDownload } from "./pdfExport.js";
import { composeOutputSheetAsync } from "./workerClient.js";

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "page";
}

/**
 * Stream-render all selected Source Pages into PNGs.
 * Downloads directly when there is only 1 output sheet, or bundles into a ZIP archive.
 */
export async function exportQueueToPng(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
): Promise<void> {
  const selected = items.filter((item) => item.selected);
  if (selected.length === 0) return;

  const totalOutputSheets = selected.reduce(
    (sum, item) => sum + item.plan.slices.length,
    0,
  );
  const zip = totalOutputSheets > 1 ? new JSZip() : null;
  let renderedCount = 0;
  let singleBlob: Blob | null = null;
  let singleFileName = "output.png";

  for (const item of selected) {
    onProgress(renderedCount, totalOutputSheets, `正在读取高清原图：${item.name}`);
    const fullImage = await item.loadFullImage();

    const fullPlan = createSplitPlan(fullImage, item.options, {
      contentBounds: item.plan.contentBounds,
      manualSeamPositions: item.plan.seams.map((s) => s.position),
    });

    for (let s = 0; s < fullPlan.slices.length; s++) {
      renderedCount++;
      onProgress(
        renderedCount,
        totalOutputSheets,
        `正在导出 PNG 第 ${renderedCount} / ${totalOutputSheets} 页`,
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
      const blob = await canvasToPngBlob(canvas);
      canvas.width = 0;
      canvas.height = 0;

      const padNum = String(renderedCount).padStart(2, "0");
      const fileName = `${padNum}_${sanitizeFilename(item.name)}_第${s + 1}页.png`;

      if (zip) {
        zip.file(fileName, blob);
      } else {
        singleBlob = blob;
        singleFileName = fileName;
      }
    }
  }

  if (zip) {
    onProgress(totalOutputSheets, totalOutputSheets, "正在压缩 PNG 图片包…");
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const baseName =
      selected.length === 1
        ? `${sanitizeFilename(selected[0]!.name)}_放大拆分`
        : `放大拆分_${totalOutputSheets}页`;
    triggerFileDownload(zipBlob, `${baseName}.zip`);
  } else if (singleBlob) {
    triggerFileDownload(singleBlob, singleFileName);
  }
}
