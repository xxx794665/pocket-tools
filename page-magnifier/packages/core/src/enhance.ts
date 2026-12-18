import { estimateBackgroundLuminance, toGrayscale } from "./bounds.js";
import type { ContentBounds, EnhancementPreset, PixelImage } from "./types.js";

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return Math.round(v);
}

/**
 * Crop a sub-rectangle defined in normalized [0..1] Source Page coordinates.
 */
export function cropNormalized(
  image: PixelImage,
  rect: ContentBounds,
): PixelImage {
  const x0 = Math.max(0, Math.min(image.width - 1, Math.floor(rect.left * image.width)));
  const y0 = Math.max(0, Math.min(image.height - 1, Math.floor(rect.top * image.height)));
  const x1 = Math.max(x0 + 1, Math.min(image.width, Math.ceil(rect.right * image.width)));
  const y1 = Math.max(y0 + 1, Math.min(image.height, Math.ceil(rect.bottom * image.height)));

  const w = x1 - x0;
  const h = y1 - y0;
  const out = new Uint8ClampedArray(w * h * 4);
  const src = image.data;

  for (let y = 0; y < h; y++) {
    const srcRowOffset = ((y0 + y) * image.width + x0) * 4;
    const dstRowOffset = y * w * 4;
    out.set(src.subarray(srcRowOffset, srcRowOffset + w * 4), dstRowOffset);
  }
  return { width: w, height: h, data: out };
}

function lanczos3Weight(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-6) return 1;
  if (ax >= 3) return 0;
  const pix = Math.PI * ax;
  return (3 * Math.sin(pix) * Math.sin(pix / 3)) / (pix * pix);
}

interface FilterTapTable {
  offsets: Int32Array;
  weights: Float32Array;
  tapsPerPixel: number;
}

function buildLanczosTable(srcSize: number, dstSize: number): FilterTapTable {
  const scale = srcSize / dstSize;
  const support = scale > 1 ? 3 * scale : 3;
  const tapsPerPixel = Math.min(srcSize, Math.ceil(support * 2) + 2);
  const offsets = new Int32Array(dstSize * tapsPerPixel);
  const weights = new Float32Array(dstSize * tapsPerPixel);
  const invSupportScale = scale > 1 ? 1 / scale : 1;

  for (let dst = 0; dst < dstSize; dst++) {
    const center = (dst + 0.5) * scale - 0.5;
    const left = Math.max(0, Math.floor(center - support));
    const right = Math.min(srcSize - 1, Math.ceil(center + support));

    let weightSum = 0;
    const base = dst * tapsPerPixel;
    let count = 0;

    for (let src = left; src <= right && count < tapsPerPixel; src++) {
      const w = lanczos3Weight((src - center) * invSupportScale);
      if (Math.abs(w) > 1e-6) {
        offsets[base + count] = src;
        weights[base + count] = w;
        weightSum += w;
        count++;
      }
    }

    if (weightSum === 0 || count === 0) {
      offsets[base] = Math.max(0, Math.min(srcSize - 1, Math.round(center)));
      weights[base] = 1;
      count = 1;
      weightSum = 1;
    }

    const invSum = 1 / weightSum;
    for (let t = 0; t < count; t++) {
      weights[base + t] = weights[base + t]! * invSum;
    }
    for (let t = count; t < tapsPerPixel; t++) {
      offsets[base + t] = offsets[base + count - 1]!;
      weights[base + t] = 0;
    }
  }

  return { offsets, weights, tapsPerPixel };
}

/**
 * Separable Lanczos-3 resampling for crisp text and musical notation enlargement.
 */
export function resampleLanczos3(
  image: PixelImage,
  dstWidth: number,
  dstHeight: number,
): PixelImage {
  const targetW = Math.max(1, Math.round(dstWidth));
  const targetH = Math.max(1, Math.round(dstHeight));
  if (targetW === image.width && targetH === image.height) {
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  }

  const srcW = image.width;
  const srcH = image.height;
  const src = image.data;

  // Pass 1: Horizontal (srcW x srcH -> targetW x srcH)
  const hTable = buildLanczosTable(srcW, targetW);
  const temp = new Float32Array(targetW * srcH * 4);
  const hTaps = hTable.tapsPerPixel;

  for (let y = 0; y < srcH; y++) {
    const srcRow = y * srcW;
    const dstRow = y * targetW;
    for (let x = 0; x < targetW; x++) {
      const tBase = x * hTaps;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let t = 0; t < hTaps; t++) {
        const w = hTable.weights[tBase + t]!;
        if (w === 0) continue;
        const p = (srcRow + hTable.offsets[tBase + t]!) * 4;
        r += src[p]! * w;
        g += src[p + 1]! * w;
        b += src[p + 2]! * w;
        a += src[p + 3]! * w;
      }
      const outP = (dstRow + x) * 4;
      temp[outP] = r;
      temp[outP + 1] = g;
      temp[outP + 2] = b;
      temp[outP + 3] = a;
    }
  }

  // Pass 2: Vertical (targetW x srcH -> targetW x targetH)
  const vTable = buildLanczosTable(srcH, targetH);
  const out = new Uint8ClampedArray(targetW * targetH * 4);
  const vTaps = vTable.tapsPerPixel;

  for (let y = 0; y < targetH; y++) {
    const tBase = y * vTaps;
    const outRow = y * targetW;
    for (let x = 0; x < targetW; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let t = 0; t < vTaps; t++) {
        const w = vTable.weights[tBase + t]!;
        if (w === 0) continue;
        const p = (vTable.offsets[tBase + t]! * targetW + x) * 4;
        r += temp[p]! * w;
        g += temp[p + 1]! * w;
        b += temp[p + 2]! * w;
        a += temp[p + 3]! * w;
      }
      const outP = (outRow + x) * 4;
      out[outP] = clampByte(r);
      out[outP + 1] = clampByte(g);
      out[outP + 2] = clampByte(b);
      out[outP + 3] = clampByte(a);
    }
  }

  return { width: targetW, height: targetH, data: out };
}

/**
 * Separable 5-tap Gaussian Unsharp Mask operating on RGBA or grayscale data.
 */
function applyUnsharpMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
  threshold: number,
  grayscaleOnly: boolean,
): void {
  // 5-tap binomial kernel [1, 4, 6, 4, 1] / 16 (approx sigma ~ 1.0)
  const channels = grayscaleOnly ? 1 : 3;
  const pixelCount = width * height;
  const temp = new Float32Array(pixelCount * channels);
  const blurred = new Float32Array(pixelCount * channels);

  // Horizontal blur
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const xm2 = Math.max(0, x - 2);
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(width - 1, x + 1);
      const xp2 = Math.min(width - 1, x + 2);
      const dstBase = (row + x) * channels;

      for (let c = 0; c < channels; c++) {
        const v =
          data[(row + xm2) * 4 + c]! +
          data[(row + xm1) * 4 + c]! * 4 +
          data[(row + x) * 4 + c]! * 6 +
          data[(row + xp1) * 4 + c]! * 4 +
          data[(row + xp2) * 4 + c]!;
        temp[dstBase + c] = v * 0.0625;
      }
    }
  }

  // Vertical blur
  for (let y = 0; y < height; y++) {
    const ym2 = Math.max(0, y - 2) * width;
    const ym1 = Math.max(0, y - 1) * width;
    const y0 = y * width;
    const yp1 = Math.min(height - 1, y + 1) * width;
    const yp2 = Math.min(height - 1, y + 2) * width;

    for (let x = 0; x < width; x++) {
      const dstBase = (y0 + x) * channels;
      for (let c = 0; c < channels; c++) {
        const v =
          temp[(ym2 + x) * channels + c]! +
          temp[(ym1 + x) * channels + c]! * 4 +
          temp[(y0 + x) * channels + c]! * 6 +
          temp[(yp1 + x) * channels + c]! * 4 +
          temp[(yp2 + x) * channels + c]!;
        blurred[dstBase + c] = v * 0.0625;
      }
    }
  }

  // Apply unsharp mask
  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    if (grayscaleOnly) {
      const orig = data[p]!;
      const diff = orig - blurred[i]!;
      if (Math.abs(diff) >= threshold) {
        const v = clampByte(orig + amount * diff);
        data[p] = v;
        data[p + 1] = v;
        data[p + 2] = v;
      }
    } else {
      const bBase = i * 3;
      for (let c = 0; c < 3; c++) {
        const orig = data[p + c]!;
        const diff = orig - blurred[bBase + c]!;
        if (Math.abs(diff) >= threshold) {
          data[p + c] = clampByte(orig + amount * diff);
        }
      }
    }
  }
}

/**
 * Apply deterministic readability enhancement according to the selected EnhancementPreset.
 */
export function applyEnhancementPreset(
  image: PixelImage,
  preset: EnhancementPreset,
): PixelImage {
  const outData = new Uint8ClampedArray(image.data);
  const { width, height } = image;

  // Composite any transparency onto crisp white paper
  for (let p = 0; p < outData.length; p += 4) {
    const alpha = outData[p + 3]!;
    if (alpha < 255) {
      const a = alpha / 255;
      outData[p] = clampByte(outData[p]! * a + 255 * (1 - a));
      outData[p + 1] = clampByte(outData[p + 1]! * a + 255 * (1 - a));
      outData[p + 2] = clampByte(outData[p + 2]! * a + 255 * (1 - a));
      outData[p + 3] = 255;
    }
  }

  if (preset === "original") {
    return { width, height, data: outData };
  }

  const gray = toGrayscale({ width, height, data: outData });
  const bgLuma = estimateBackgroundLuminance(gray);

  if (preset === "high-contrast-mono") {
    // Convert to pure grayscale first
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      const v = gray[i]!;
      outData[p] = v;
      outData[p + 1] = v;
      outData[p + 2] = v;
    }

    // Crisp unsharp mask before tone mapping (matches elderly-friendly sheet-music workflow)
    applyUnsharpMask(outData, width, height, 1.45, 3, true);

    // Smooth white-floor cleanup + ink darkening with gamma 1.25 for thin strokes & dots
    const high = Math.min(230, Math.max(195, bgLuma - 12));
    const low = Math.min(110, Math.max(70, Math.round(high * 0.43)));
    const invRange = 1 / Math.max(1, high - low);

    const lut = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      const norm = Math.max(0, Math.min(1, (v - low) * invRange));
      lut[v] = clampByte(Math.pow(norm, 1.25) * 255);
    }

    for (let p = 0; p < outData.length; p += 4) {
      const mapped = lut[outData[p]!]!;
      outData[p] = mapped;
      outData[p + 1] = mapped;
      outData[p + 2] = mapped;
    }

    return { width, height, data: outData };
  }

  // "clear-document": preserve red annotations & color illustrations while cleaning gray paper
  const whitePoint = Math.min(242, Math.max(190, bgLuma - 6));
  const blackPoint = 18;
  const invRange = 1 / Math.max(1, whitePoint - blackPoint);

  for (let p = 0; p < outData.length; p += 4) {
    const r = outData[p]!;
    const g = outData[p + 1]!;
    const b = outData[p + 2]!;
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const sat = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    if (sat < 0.12 && luma >= whitePoint - 6) {
      // Neutral gray paper background -> clean pure white
      outData[p] = 255;
      outData[p + 1] = 255;
      outData[p + 2] = 255;
    } else {
      // Stretch luminance cleanly while preserving chromatic ratio (red stamps, colored ink)
      const norm = Math.max(0, Math.min(1, (luma - blackPoint) * invRange));
      const targetLuma = Math.pow(norm, 1.08) * 255;
      if (luma < 1) {
        outData[p] = 0;
        outData[p + 1] = 0;
        outData[p + 2] = 0;
      } else {
        const gain = targetLuma / luma;
        outData[p] = clampByte(r * gain);
        outData[p + 1] = clampByte(g * gain);
        outData[p + 2] = clampByte(b * gain);
      }
    }
  }

  applyUnsharpMask(outData, width, height, 0.7, 4, false);
  return { width, height, data: outData };
}

/**
 * Estimate small skew angle in degrees within [-5, +5] by maximizing horizontal ink projection variance.
 * Returns 0 if the page is already straight (|angle| <= 0.25 deg).
 */
export function estimateDeskewAngle(image: PixelImage): number {
  // Downsample to <= 360px max dimension for fast angle search
  const maxDim = Math.max(image.width, image.height);
  const scale = maxDim > 360 ? 360 / maxDim : 1;
  const sw = Math.max(16, Math.round(image.width * scale));
  const sh = Math.max(16, Math.round(image.height * scale));
  const gray = toGrayscale(
    scale < 1 ? resampleLanczos3(image, sw, sh) : image,
  );
  const bgLuma = estimateBackgroundLuminance(gray);
  const thresh = Math.min(220, Math.max(120, bgLuma - 30));

  // Collect dark foreground pixel coordinates relative to image center
  const cx = sw / 2;
  const cy = sh / 2;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 2; y < sh - 2; y++) {
    const row = y * sw;
    for (let x = 2; x < sw - 2; x++) {
      if (gray[row + x]! < thresh) {
        xs.push(x - cx);
        ys.push(y - cy);
      }
    }
  }

  if (xs.length < 40) return 0;

  const scoreAngle = (deg: number): number => {
    const rad = (deg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const bins = new Int32Array(sh + 40);
    const offset = cy + 20;

    for (let i = 0; i < xs.length; i++) {
      const ry = Math.round(xs[i]! * sinA + ys[i]! * cosA + offset);
      if (ry >= 0 && ry < bins.length) bins[ry]!++;
    }

    let sumSq = 0;
    for (let i = 0; i < bins.length; i++) {
      const v = bins[i]!;
      sumSq += v * v;
    }
    return sumSq;
  };

  let bestDeg = 0;
  let bestScore = scoreAngle(0);

  // Coarse search: -5..+5 deg step 0.5
  for (let deg = -5; deg <= 5.001; deg += 0.5) {
    const s = scoreAngle(deg);
    if (s > bestScore) {
      bestScore = s;
      bestDeg = deg;
    }
  }

  // Fine search: bestDeg +/- 0.5 step 0.1
  const fineStart = Math.max(-5, bestDeg - 0.5);
  const fineEnd = Math.min(5, bestDeg + 0.5);
  for (let deg = fineStart; deg <= fineEnd + 0.001; deg += 0.1) {
    const s = scoreAngle(deg);
    if (s > bestScore) {
      bestScore = s;
      bestDeg = deg;
    }
  }

  const rounded = Math.round(bestDeg * 10) / 10;
  return Math.abs(rounded) > 0.25 ? rounded : 0;
}

/**
 * Rotate image by small angle in degrees around center, filling uncovered corners with pure white.
 */
export function rotateImageWhite(
  image: PixelImage,
  angleDeg: number,
): PixelImage {
  if (Math.abs(angleDeg) < 0.05) {
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  }

  const { width, height, data } = image;
  const out = new Uint8ClampedArray(width * height * 4);
  const rad = (-angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const outRow = y * width;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const sx = dx * cosA - dy * sinA + cx;
      const sy = dx * sinA + dy * cosA + cy;
      const dstP = (outRow + x) * 4;

      if (sx < 0 || sx >= width - 1 || sy < 0 || sy >= height - 1) {
        out[dstP] = 255;
        out[dstP + 1] = 255;
        out[dstP + 2] = 255;
        out[dstP + 3] = 255;
        continue;
      }

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      const p00 = (y0 * width + x0) * 4;
      const p10 = p00 + 4;
      const p01 = p00 + width * 4;
      const p11 = p01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      for (let c = 0; c < 3; c++) {
        out[dstP + c] = clampByte(
          data[p00 + c]! * w00 +
            data[p10 + c]! * w10 +
            data[p01 + c]! * w01 +
            data[p11 + c]! * w11,
        );
      }
      out[dstP + 3] = 255;
    }
  }

  return { width, height, data: out };
}
