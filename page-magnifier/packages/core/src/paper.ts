import type {
  OrientationPreference,
  OutputDpi,
  PageOrientation,
  PaperDimensionsMm,
  PaperSizeId,
} from "./types.js";

export const PAPER_SIZES: Record<PaperSizeId, PaperDimensionsMm> = {
  A4: { id: "A4", label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  A3: { id: "A3", label: "A3 (297 × 420 mm)", widthMm: 297, heightMm: 420 },
  B5: { id: "B5", label: "B5 (176 × 250 mm)", widthMm: 176, heightMm: 250 },
  Letter: {
    id: "Letter",
    label: "Letter (216 × 279 mm)",
    widthMm: 215.9,
    heightMm: 279.4,
  },
};

export function getOrientedPaperMm(
  paperSize: PaperSizeId,
  orientation: PageOrientation,
): { widthMm: number; heightMm: number } {
  const base = PAPER_SIZES[paperSize];
  return orientation === "portrait"
    ? { widthMm: base.widthMm, heightMm: base.heightMm }
    : { widthMm: base.heightMm, heightMm: base.widthMm };
}

export function mmToPx(mm: number, dpi: OutputDpi | number): number {
  return Math.max(1, Math.round((mm / 25.4) * dpi));
}

export function mmToPt(mm: number): number {
  return (mm / 25.4) * 72;
}

/**
 * Compute the single Uniform Scale (mm per source px) that fits EVERY slice inside
 * the printable area for a given orientation.
 */
export function computeUniformScaleForOrientation(
  sliceSizesPx: ReadonlyArray<{ width: number; height: number }>,
  paperSize: PaperSizeId,
  orientation: PageOrientation,
  printMarginMm: number,
  reserveBottomLabelMm: number,
): number {
  const { widthMm, heightMm } = getOrientedPaperMm(paperSize, orientation);
  const margin = Math.max(0, Math.min(25, printMarginMm));
  const availW = Math.max(10, widthMm - margin * 2);
  const availH = Math.max(10, heightMm - margin * 2 - reserveBottomLabelMm);

  let minScale = Number.POSITIVE_INFINITY;
  for (const slice of sliceSizesPx) {
    const sw = Math.max(1, slice.width);
    const sh = Math.max(1, slice.height);
    const s = Math.min(availW / sw, availH / sh);
    if (s < minScale) minScale = s;
  }
  return Number.isFinite(minScale) ? minScale : 1;
}

/**
 * Pick Optimal Orientation (portrait vs landscape) maximizing Uniform Scale,
 * unless the user explicitly locked an orientation.
 */
export function selectOptimalOrientation(
  sliceSizesPx: ReadonlyArray<{ width: number; height: number }>,
  paperSize: PaperSizeId,
  preference: OrientationPreference,
  printMarginMm: number,
  reserveBottomLabelMm: number,
): { orientation: PageOrientation; uniformScaleMmPerPx: number } {
  if (preference !== "auto") {
    return {
      orientation: preference,
      uniformScaleMmPerPx: computeUniformScaleForOrientation(
        sliceSizesPx,
        paperSize,
        preference,
        printMarginMm,
        reserveBottomLabelMm,
      ),
    };
  }

  const portraitScale = computeUniformScaleForOrientation(
    sliceSizesPx,
    paperSize,
    "portrait",
    printMarginMm,
    reserveBottomLabelMm,
  );
  const landscapeScale = computeUniformScaleForOrientation(
    sliceSizesPx,
    paperSize,
    "landscape",
    printMarginMm,
    reserveBottomLabelMm,
  );

  // Prefer portrait slightly on near-ties (within 2%) because portrait feels natural to hold
  if (landscapeScale > portraitScale * 1.02) {
    return {
      orientation: "landscape",
      uniformScaleMmPerPx: landscapeScale,
    };
  }
  return {
    orientation: "portrait",
    uniformScaleMmPerPx: portraitScale,
  };
}
