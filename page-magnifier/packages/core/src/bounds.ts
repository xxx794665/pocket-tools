import type { ContentBounds, PixelImage } from "./types.js";

/**
 * Compute grayscale luminance array [0..255] from an RGBA PixelImage.
 * Transparent pixels are composited against white paper (255).
 */
export function toGrayscale(image: PixelImage): Uint8Array {
  const { width, height, data } = image;
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    const a = data[p + 3]! / 255;
    const r = data[p]! * a + 255 * (1 - a);
    const g = data[p + 1]! * a + 255 * (1 - a);
    const b = data[p + 2]! * a + 255 * (1 - a);
    out[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return out;
}

/**
 * Estimate paper background luminance using a high percentile (90th) sampled across the image.
 */
export function estimateBackgroundLuminance(gray: Uint8Array): number {
  const hist = new Uint32Array(256);
  const step = Math.max(1, Math.floor(gray.length / 50000));
  let total = 0;
  for (let i = 0; i < gray.length; i += step) {
    hist[gray[i]!]!++;
    total++;
  }
  const target = Math.floor(total * 0.9);
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= target) return Math.max(160, v);
  }
  return 245;
}

/**
 * Detect effective Content Bounds by:
 * 1) Stripping continuous dark scanner borders attached to outer edges (up to 8%).
 * 2) Finding the tight ink bounding box relative to estimated paper background.
 * 3) Adding a small breathing margin (1.2%) so characters/notes never touch the crop edge.
 */
export function detectContentBounds(image: PixelImage): ContentBounds {
  const { width, height } = image;
  if (width < 8 || height < 8) {
    return { left: 0, top: 0, right: 1, bottom: 1 };
  }

  const gray = toGrayscale(image);
  const bgLuma = estimateBackgroundLuminance(gray);
  const inkThreshold = Math.min(225, Math.max(120, Math.round(bgLuma - 30)));
  const darkBorderLuma = 85;

  const maxStripX = Math.floor(width * 0.08);
  const maxStripY = Math.floor(height * 0.08);

  const rowMeanLuma = (y: number, x0: number, x1: number): number => {
    let sum = 0;
    const base = y * width;
    for (let x = x0; x < x1; x++) sum += gray[base + x]!;
    return sum / Math.max(1, x1 - x0);
  };

  const colMeanLuma = (x: number, y0: number, y1: number): number => {
    let sum = 0;
    for (let y = y0; y < y1; y++) sum += gray[y * width + x]!;
    return sum / Math.max(1, y1 - y0);
  };

  // Step 1: peel continuous scanner black borders from each edge
  let scanTop = 0;
  while (scanTop < maxStripY && rowMeanLuma(scanTop, 0, width) < darkBorderLuma) {
    scanTop++;
  }
  let scanBottom = height - 1;
  while (
    scanBottom > height - 1 - maxStripY &&
    rowMeanLuma(scanBottom, 0, width) < darkBorderLuma
  ) {
    scanBottom--;
  }
  let scanLeft = 0;
  while (
    scanLeft < maxStripX &&
    colMeanLuma(scanLeft, scanTop, scanBottom + 1) < darkBorderLuma
  ) {
    scanLeft++;
  }
  let scanRight = width - 1;
  while (
    scanRight > width - 1 - maxStripX &&
    colMeanLuma(scanRight, scanTop, scanBottom + 1) < darkBorderLuma
  ) {
    scanRight--;
  }

  // Step 2: compute ink pixel counts per row and column inside peeled region
  const innerW = Math.max(1, scanRight - scanLeft + 1);
  const innerH = Math.max(1, scanBottom - scanTop + 1);
  const minRowInk = Math.max(2, Math.round(innerW * 0.004));
  const minColInk = Math.max(2, Math.round(innerH * 0.004));

  const rowHasInk = (y: number): boolean => {
    let count = 0;
    const base = y * width;
    for (let x = scanLeft; x <= scanRight; x++) {
      if (gray[base + x]! < inkThreshold) {
        count++;
        if (count >= minRowInk) return true;
      }
    }
    return false;
  };

  const colHasInk = (x: number, y0: number, y1: number): boolean => {
    let count = 0;
    for (let y = y0; y <= y1; y++) {
      if (gray[y * width + x]! < inkThreshold) {
        count++;
        if (count >= minColInk) return true;
      }
    }
    return false;
  };

  // Require at least 2 active rows/cols within a tiny window to avoid single dust specks
  let top = scanTop;
  while (top < scanBottom && !rowHasInk(top)) top++;
  let bottom = scanBottom;
  while (bottom > top && !rowHasInk(bottom)) bottom--;

  let left = scanLeft;
  while (left < scanRight && !colHasInk(left, top, bottom)) left++;
  let right = scanRight;
  while (right > left && !colHasInk(right, top, bottom)) right--;

  // Fallback if image is almost blank
  if (right - left < width * 0.08 || bottom - top < height * 0.08) {
    return { left: 0, top: 0, right: 1, bottom: 1 };
  }

  // Step 3: add gentle breathing margin so edge glyphs/dots stay intact
  const padX = Math.max(2, Math.round((right - left + 1) * 0.012));
  const padY = Math.max(2, Math.round((bottom - top + 1) * 0.012));

  const finalLeft = Math.max(scanLeft, left - padX);
  const finalRight = Math.min(scanRight, right + padX);
  const finalTop = Math.max(scanTop, top - padY);
  const finalBottom = Math.min(scanBottom, bottom + padY);

  return clampContentBounds({
    left: finalLeft / width,
    top: finalTop / height,
    right: (finalRight + 1) / width,
    bottom: (finalBottom + 1) / height,
  });
}

export function clampContentBounds(bounds: ContentBounds): ContentBounds {
  const minSpan = 0.08;
  let left = Math.max(0, Math.min(1 - minSpan, bounds.left));
  let top = Math.max(0, Math.min(1 - minSpan, bounds.top));
  let right = Math.max(left + minSpan, Math.min(1, bounds.right));
  let bottom = Math.max(top + minSpan, Math.min(1, bounds.bottom));
  if (right - left < minSpan) {
    left = Math.max(0, right - minSpan);
  }
  if (bottom - top < minSpan) {
    top = Math.max(0, bottom - minSpan);
  }
  return { left, top, right, bottom };
}
