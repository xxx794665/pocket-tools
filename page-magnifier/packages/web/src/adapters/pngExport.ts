import JSZip from "jszip";
import type { PageQueueItem } from "../types.js";
import {
  streamRenderedOutputSheets,
  triggerFileDownload,
} from "./sheetStream.js";

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").trim() || "page";
}

/**
 * Stream-render all selected pages into PNGs.
 * Downloads directly when there is only 1 output page, or bundles into a ZIP archive.
 */
export async function exportQueueToPng(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
): Promise<void> {
  const expectedTotal = items
    .filter((i) => i.selected)
    .reduce((sum, i) => sum + i.plan.slices.length, 0);
  if (expectedTotal === 0) return;

  const zip = expectedTotal > 1 ? new JSZip() : null;
  let singleBlob: Blob | null = null;
  let singleFileName = "output.png";

  const { selected, totalOutputSheets } = await streamRenderedOutputSheets(
    items,
    onProgress,
    ({ item, sliceIndex, globalPageNumber, pngBlob }) => {
      const padNum = String(globalPageNumber).padStart(2, "0");
      const fileName = `${padNum}_${sanitizeFilename(item.name)}_第${sliceIndex + 1}页.png`;
      if (zip) {
        zip.file(fileName, pngBlob);
      } else {
        singleBlob = pngBlob;
        singleFileName = fileName;
      }
    },
  );

  if (zip) {
    onProgress(totalOutputSheets, totalOutputSheets, "正在打包图片…");
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const baseName =
      selected.length === 1
        ? `${sanitizeFilename(selected[0]!.name)}_分页放大`
        : `分页放大_共${totalOutputSheets}页`;
    triggerFileDownload(zipBlob, `${baseName}.zip`);
  } else if (singleBlob) {
    triggerFileDownload(singleBlob, singleFileName);
  }
}
