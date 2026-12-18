import {
  formatPageLabel,
  type ComposedOutputSheet,
  type PageLabelStyle,
} from "@pocket-tools/page-magnifier-core";

/**
 * Draw a ComposedOutputSheet PixelImage onto an HTMLCanvasElement and optionally
 * rasterize the page number label directly onto the sheet using system CJK fonts.
 * (ADR-0003: ensures 100% visual parity across PNG, PDF, and direct print with zero bundled fonts.)
 */
export function renderComposedSheetToCanvas(
  sheet: ComposedOutputSheet,
  pageNumber: number,
  totalPages: number,
  labelStyle: PageLabelStyle,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = sheet.image.width;
  canvas.height = sheet.image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法获取输出画布上下文");

  const imgData = new ImageData(
    new Uint8ClampedArray(sheet.image.data),
    sheet.image.width,
    sheet.image.height,
  );
  ctx.putImageData(imgData, 0, 0);

  const label = formatPageLabel(pageNumber, totalPages, labelStyle);
  if (label) {
    ctx.save();
    ctx.font = `500 ${sheet.layout.labelFontSizePx}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`;
    ctx.fillStyle = "#475569";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, sheet.layout.labelAnchorX, sheet.layout.labelAnchorY);
    ctx.restore();
  }

  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG 编码失败"));
      },
      "image/png",
    );
  });
}

export function canvasToJpegBytes(
  canvas: HTMLCanvasElement,
  quality = 0.94,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("图像编码失败"));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      "image/jpeg",
      quality,
    );
  });
}
