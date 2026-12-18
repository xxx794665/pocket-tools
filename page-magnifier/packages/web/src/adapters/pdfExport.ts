import { PDFDocument } from "pdf-lib";
import { mmToPt } from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";
import {
  streamRenderedOutputSheets,
  triggerFileDownload,
} from "./sheetStream.js";

/**
 * Stream-render all selected pages into a single print-ready multi-page PDF.
 */
export async function exportQueueToPdf(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
): Promise<void> {
  const pdfDoc = await PDFDocument.create();

  const { selected, totalOutputSheets } = await streamRenderedOutputSheets(
    items,
    onProgress,
    async ({ composed, pngBlob }) => {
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
    },
  );

  if (selected.length === 0) return;

  onProgress(totalOutputSheets, totalOutputSheets, "正在生成 PDF 文件…");
  const pdfBytes = await pdfDoc.save();
  const baseName =
    selected.length === 1
      ? `${selected[0]!.name}_分页放大`
      : `分页放大_共${totalOutputSheets}页`;
  triggerFileDownload(
    new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
    `${baseName}.pdf`,
  );
}
