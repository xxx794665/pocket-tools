import { estimateBackgroundLuminance, toGrayscale } from "./bounds.js";
import type {
  ContentBounds,
  PixelImage,
  SplitAxis,
  WhitespaceSeam,
} from "./types.js";

/**
 * Compute per-line ink density [0..1] along the Split Axis inside Content Bounds,
 * ignoring outer 6% binding/edge margins orthogonal to the cut direction.
 */
export function computeInkProfile(
  image: PixelImage,
  bounds: ContentBounds,
  axis: SplitAxis,
): {
  profile: Float32Array;
  startPx: number;
  endPx: number;
  axisLengthPx: number;
} {
  const { width, height } = image;
  const gray = toGrayscale(image);
  const bgLuma = estimateBackgroundLuminance(gray);
  const inkThreshold = Math.min(225, Math.max(120, Math.round(bgLuma - 28)));

  const x0 = Math.max(0, Math.floor(bounds.left * width));
  const x1 = Math.min(width - 1, Math.ceil(bounds.right * width) - 1);
  const y0 = Math.max(0, Math.floor(bounds.top * height));
  const y1 = Math.min(height - 1, Math.ceil(bounds.bottom * height) - 1);

  if (axis === "horizontal") {
    // Horizontal cuts scan rows y in [y0..y1], ignoring 6% left/right binding zone
    const spanW = Math.max(1, x1 - x0 + 1);
    const ignoreX = spanW > 40 ? Math.floor(spanW * 0.06) : 0;
    const sampleX0 = x0 + ignoreX;
    const sampleX1 = Math.max(sampleX0, x1 - ignoreX);
    const sampleWidth = Math.max(1, sampleX1 - sampleX0 + 1);

    const len = Math.max(1, y1 - y0 + 1);
    const profile = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const base = (y0 + i) * width;
      let dark = 0;
      for (let x = sampleX0; x <= sampleX1; x++) {
        if (gray[base + x]! < inkThreshold) dark++;
      }
      profile[i] = dark / sampleWidth;
    }
    return { profile, startPx: y0, endPx: y1, axisLengthPx: height };
  } else {
    // Vertical cuts scan columns x in [x0..x1], ignoring 6% top/bottom header/footer margin
    const spanH = Math.max(1, y1 - y0 + 1);
    const ignoreY = spanH > 40 ? Math.floor(spanH * 0.06) : 0;
    const sampleY0 = y0 + ignoreY;
    const sampleY1 = Math.max(sampleY0, y1 - ignoreY);
    const sampleHeight = Math.max(1, sampleY1 - sampleY0 + 1);

    const len = Math.max(1, x1 - x0 + 1);
    const profile = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const col = x0 + i;
      let dark = 0;
      for (let y = sampleY0; y <= sampleY1; y++) {
        if (gray[y * width + col]! < inkThreshold) dark++;
      }
      profile[i] = dark / sampleHeight;
    }
    return { profile, startPx: x0, endPx: x1, axisLengthPx: width };
  }
}

interface WhitespaceRun {
  start: number;
  end: number;
  center: number;
  length: number;
  meanInk: number;
}

const CLEAN_INK_THRESHOLD = 0.008; // <= 0.8% dark pixels counts as visually clean whitespace
const WARNING_INK_THRESHOLD = 0.025; // > 2.5% ink density means we are cutting across real content
const SEARCH_WINDOW_RATIO = 0.18; // +/- 18% of Content Bounds span around ideal equal split

/**
 * Find optimal Whitespace Seams for splitting Content Bounds into `pageCount` sheets.
 */
export function detectWhitespaceSeams(
  image: PixelImage,
  bounds: ContentBounds,
  axis: SplitAxis,
  pageCount: number,
): WhitespaceSeam[] {
  if (pageCount <= 1) return [];

  const { profile, startPx, axisLengthPx } = computeInkProfile(
    image,
    bounds,
    axis,
  );
  const span = profile.length;
  if (span < pageCount * 4) {
    // Degenerate tiny image: fall back to equal splits
    return Array.from({ length: pageCount - 1 }, (_, idx) => {
      const posPx = startPx + ((idx + 1) / pageCount) * span;
      return {
        position: posPx / axisLengthPx,
        inkDensity: 0,
        gapRatio: 0,
        hasWarning: false,
        isManual: false,
      };
    });
  }

  // Pre-collect contiguous near-white runs so we prefer the center of wider clean gaps
  const runs: WhitespaceRun[] = [];
  let runStart = -1;
  let runInkSum = 0;
  for (let i = 0; i < span; i++) {
    const d = profile[i]!;
    if (d <= CLEAN_INK_THRESHOLD) {
      if (runStart === -1) {
        runStart = i;
        runInkSum = d;
      } else {
        runInkSum += d;
      }
    } else if (runStart !== -1) {
      const len = i - runStart;
      runs.push({
        start: runStart,
        end: i - 1,
        center: runStart + (len - 1) / 2,
        length: len,
        meanInk: runInkSum / len,
      });
      runStart = -1;
    }
  }
  if (runStart !== -1) {
    const len = span - runStart;
    runs.push({
      start: runStart,
      end: span - 1,
      center: runStart + (len - 1) / 2,
      length: len,
      meanInk: runInkSum / len,
    });
  }

  const seams: WhitespaceSeam[] = [];
  const halfWindow = Math.max(
    4,
    Math.floor(span * Math.min(SEARCH_WINDOW_RATIO, 0.42 / pageCount)),
  );
  let prevChosen = 0;

  for (let k = 1; k < pageCount; k++) {
    const ideal = Math.round((k / pageCount) * span);
    const minIdx = Math.max(prevChosen + Math.max(2, Math.floor(span * 0.08)), ideal - halfWindow);
    const maxIdx = Math.min(
      span - Math.max(2, Math.floor(span * 0.08)) * (pageCount - k),
      ideal + halfWindow,
    );

    if (minIdx >= maxIdx) {
      const fallback = Math.max(1, Math.min(span - 1, ideal));
      prevChosen = fallback;
      seams.push({
        position: (startPx + fallback) / axisLengthPx,
        inkDensity: profile[fallback] ?? 0,
        gapRatio: 0,
        hasWarning: (profile[fallback] ?? 0) > WARNING_INK_THRESHOLD,
        isManual: false,
      });
      continue;
    }

    // First try clean whitespace runs intersecting [minIdx, maxIdx]
    let bestRun: WhitespaceRun | null = null;
    let bestRunScore = Number.POSITIVE_INFINITY;

    for (const run of runs) {
      // Skip outer border whitespace touching top/bottom edges
      if (run.start <= 1 || run.end >= span - 2) continue;
      const clampedCenter = Math.max(minIdx, Math.min(maxIdx, run.center));
      if (run.end < minIdx || run.start > maxIdx) continue;

      const distRatio = Math.abs(clampedCenter - ideal) / Math.max(1, halfWindow);
      const widthBonus = Math.min(0.65, (run.length / span) * 18);
      // Lower score is better: prefer wider pure-white gaps near ideal
      const score = run.meanInk * 25 + distRatio * 0.42 - widthBonus;
      if (score < bestRunScore) {
        bestRunScore = score;
        bestRun = run;
      }
    }

    if (bestRun) {
      const chosenIdx = Math.round(
        Math.max(minIdx, Math.min(maxIdx, bestRun.center)),
      );
      prevChosen = chosenIdx;
      seams.push({
        position: (startPx + chosenIdx) / axisLengthPx,
        inkDensity: bestRun.meanInk,
        gapRatio: bestRun.length / span,
        hasWarning: false,
        isManual: false,
      });
      continue;
    }

    // No clean whitespace run found: search lowest local 3-line smoothed ink density valley
    let bestIdx = ideal;
    let bestScore = Number.POSITIVE_INFINITY;
    let bestDensity = 1;

    for (let i = minIdx; i <= maxIdx; i++) {
      const prev = profile[Math.max(0, i - 1)]!;
      const curr = profile[i]!;
      const next = profile[Math.min(span - 1, i + 1)]!;
      const smoothed = (prev + curr * 2 + next) / 4;
      const distRatio = Math.abs(i - ideal) / Math.max(1, halfWindow);
      const score = smoothed + distRatio * 0.015;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
        bestDensity = smoothed;
      }
    }

    prevChosen = bestIdx;
    seams.push({
      position: (startPx + bestIdx) / axisLengthPx,
      inkDensity: bestDensity,
      gapRatio: 0,
      hasWarning: bestDensity > WARNING_INK_THRESHOLD,
      isManual: false,
    });
  }

  return seams;
}

/**
 * Evaluate ink density / warning status at manually provided seam positions.
 */
export function evaluateManualSeams(
  image: PixelImage,
  bounds: ContentBounds,
  axis: SplitAxis,
  manualPositions: readonly number[],
): WhitespaceSeam[] {
  const { profile, startPx, axisLengthPx } = computeInkProfile(
    image,
    bounds,
    axis,
  );
  const span = profile.length;
  const boundStart = axis === "horizontal" ? bounds.top : bounds.left;
  const boundEnd = axis === "horizontal" ? bounds.bottom : bounds.right;

  const sorted = [...manualPositions]
    .map((p) => Math.max(boundStart + 0.03, Math.min(boundEnd - 0.03, p)))
    .sort((a, b) => a - b);

  return sorted.map((pos) => {
    const idx = Math.max(
      0,
      Math.min(span - 1, Math.round(pos * axisLengthPx) - startPx),
    );
    const d = profile[idx] ?? 0;
    return {
      position: pos,
      inkDensity: d,
      gapRatio: d <= CLEAN_INK_THRESHOLD ? 0.01 : 0,
      hasWarning: d > WARNING_INK_THRESHOLD,
      isManual: true,
    };
  });
}
