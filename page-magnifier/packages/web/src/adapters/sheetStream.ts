import {
  createSplitPlan,
  type ComposedOutputSheet,
} from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";
import { canvasToPngBlob, renderComposedSheetToCanvas } from "./pageLabel.js";
import { composeOutputSheetAsync } from "./workerClient.js";

export interface RenderedSheetArtifact {
  readonly item: PageQueueItem;
  readonly composed: ComposedOutputSheet;
  readonly sliceIndex: number;
  readonly globalPageNumber: number;
  readonly totalOutputSheets: number;
  readonly pngBlob: Blob;
}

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
 * Shared streaming export pipeline used by PDF export, PNG/ZIP export, and direct browser print.
 * Decodes one full-resolution Source Page at a time, renders each Output Sheet via Web Worker,
 * rasterizes page labels, yields the PNG Blob to `onSheet`, and frees canvas memory immediately.
 */
export async function streamRenderedOutputSheets(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
  onSheet: (artifact: RenderedSheetArtifact) => Promise<void> | void,
): Promise<{ selected: PageQueueItem[]; totalOutputSheets: number }> {
  const selected = items.filter((item) => item.selected);
  if (selected.length === 0) {
    return { selected: [], totalOutputSheets: 0 };
  }

  const totalOutputSheets = selected.reduce(
    (sum, item) => sum + item.plan.slices.length,
    0,
  );
  let renderedCount = 0;

  for (const item of selected) {
    onProgress(renderedCount, totalOutputSheets, `正在读取原图：${item.name}`);
    const fullImage = await item.loadFullImage();

    // Only lock seam positions when the user explicitly dragged them; otherwise let full-res
    // seam detection refine to exact pixel valleys within the locked Content Bounds.
    const fullPlan = createSplitPlan(fullImage, item.options, {
      contentBounds: item.plan.contentBounds,
      manualSeamPositions: item.manualSeams,
    });

    for (let s = 0; s < fullPlan.slices.length; s++) {
      renderedCount++;
      onProgress(
        renderedCount,
        totalOutputSheets,
        `正在生成第 ${renderedCount} / ${totalOutputSheets} 页…`,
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
      canvas.width = 0;
      canvas.height = 0;

      await onSheet({
        item,
        composed,
        sliceIndex: s,
        globalPageNumber: renderedCount,
        totalOutputSheets,
        pngBlob,
      });
    }
  }

  return { selected, totalOutputSheets };
}
