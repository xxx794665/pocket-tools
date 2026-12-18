import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerCode from "pdfjs-dist/build/pdf.worker.min.mjs?raw";
import type { PixelImage } from "@pocket-tools/page-magnifier-core";
import {
  canvasToPixelImage,
  PREVIEW_MAX_EDGE,
  type DecodedSourcePage,
} from "./imageDecode.js";

let workerConfigured = false;

function ensurePdfWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;
  const blob = new Blob([pdfWorkerCode], { type: "text/javascript" });
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
}

/**
 * Decode a PDF File into an array of Source Pages (one per PDF page).
 * Preview bitmaps are rendered at ~1200px max edge; full-resolution pages are rendered on demand
 * during export/printing at ~300 DPI equivalent so memory stays bounded.
 */
export async function decodePdfFile(
  file: File,
  onProgress?: (page: number, total: number) => void,
): Promise<DecodedSourcePage[]> {
  ensurePdfWorker();

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const baseName = file.name.replace(/\.pdf$/i, "") || "PDF文档";

  // Keep a reusable copy of bytes so on-demand full renders work even if pdf.js transfers buffers
  const loadingTask = pdfjsLib.getDocument({ data: rawBytes.slice() });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;

  const pages: DecodedSourcePage[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });

    // Target 300 DPI equivalent relative to 72pt PDF units (300 / 72 ≈ 4.167), capped at 4200px edge
    const fullScale = Math.min(
      300 / 72,
      4200 / Math.max(1, Math.max(baseViewport.width, baseViewport.height)),
    );
    const originalWidth = Math.max(1, Math.round(baseViewport.width * fullScale));
    const originalHeight = Math.max(1, Math.round(baseViewport.height * fullScale));

    const previewScale = Math.min(
      fullScale,
      PREVIEW_MAX_EDGE / Math.max(1, Math.max(baseViewport.width, baseViewport.height)),
    );
    const previewViewport = page.getViewport({ scale: previewScale });
    const previewCanvas = document.createElement("canvas");
    previewCanvas.width = Math.max(1, Math.round(previewViewport.width));
    previewCanvas.height = Math.max(1, Math.round(previewViewport.height));
    const ctx = previewCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("无法创建 PDF 预览画布");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

    await page.render({ canvasContext: ctx, viewport: previewViewport }).promise;
    const previewImage = canvasToPixelImage(previewCanvas);
    const previewUrl = previewCanvas.toDataURL("image/jpeg", 0.9);
    page.cleanup();

    const capturedPageNum = pageNum;
    const loadFullImage = async (): Promise<PixelImage> => {
      const fullPage = await pdfDoc.getPage(capturedPageNum);
      const vp = fullPage.getViewport({ scale: fullScale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      const fctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!fctx) throw new Error("无法创建 PDF 高清渲染画布");
      fctx.fillStyle = "#ffffff";
      fctx.fillRect(0, 0, canvas.width, canvas.height);
      await fullPage.render({ canvasContext: fctx, viewport: vp }).promise;
      const img = canvasToPixelImage(canvas);
      fullPage.cleanup();
      return img;
    };

    pages.push({
      name: totalPages > 1 ? `${baseName} · P${pageNum}` : baseName,
      sourceKind: "pdf",
      sourcePageNumber: pageNum,
      originalWidth,
      originalHeight,
      previewImage,
      previewUrl,
      loadFullImage,
    });
  }

  return pages;
}
