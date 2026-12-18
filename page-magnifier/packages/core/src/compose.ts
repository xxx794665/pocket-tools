import {
  applyEnhancementPreset,
  cropNormalized,
  resampleLanczos3,
  rotateImageWhite,
} from "./enhance.js";
import { mmToPx } from "./paper.js";
import type {
  ComposedOutputSheet,
  EnhancementPreset,
  OutputDpi,
  OutputSheetLayoutPx,
  PageLabelStyle,
  PixelImage,
  SplitPlan,
} from "./types.js";

export interface ComposeSheetOptions {
  readonly dpi: OutputDpi | number;
  readonly enhancementPreset: EnhancementPreset;
  readonly pageLabelStyle: PageLabelStyle;
  /** Optional custom max pixel edge for lightweight preview rendering. */
  readonly maxSheetEdgePx?: number;
}

/**
 * Format a page label string according to the chosen style.
 */
export function formatPageLabel(
  pageNumber: number,
  totalPages: number,
  style: PageLabelStyle,
): string | null {
  if (style === "none") return null;
  if (style === "compact") return `${pageNumber} / ${totalPages}`;
  return `第 ${pageNumber} 页 / 共 ${totalPages} 页`;
}

/**
 * Compute pixel layout geometry for a single Output Sheet based on the SplitPlan's Uniform Scale.
 */
export function computeOutputSheetLayout(
  plan: SplitPlan,
  sliceIndex: number,
  dpi: number,
  pageLabelStyle: PageLabelStyle,
  maxSheetEdgePx?: number,
): OutputSheetLayoutPx {
  const slice = plan.slices[sliceIndex];
  if (!slice) {
    throw new Error(`Invalid sliceIndex ${sliceIndex} for plan with ${plan.slices.length} slices.`);
  }

  let effectiveDpi = dpi;
  if (maxSheetEdgePx && maxSheetEdgePx > 0) {
    const rawW = mmToPx(plan.sheetWidthMm, dpi);
    const rawH = mmToPx(plan.sheetHeightMm, dpi);
    const maxRaw = Math.max(rawW, rawH);
    if (maxRaw > maxSheetEdgePx) {
      effectiveDpi = dpi * (maxSheetEdgePx / maxRaw);
    }
  }

  const sheetWidthPx = mmToPx(plan.sheetWidthMm, effectiveDpi);
  const sheetHeightPx = mmToPx(plan.sheetHeightMm, effectiveDpi);
  const marginPx = Math.max(0, Math.round((plan.printMarginMm / 25.4) * effectiveDpi));

  const sliceSourceW = (slice.sourceRect.right - slice.sourceRect.left) * plan.sourceWidth;
  const sliceSourceH = (slice.sourceRect.bottom - slice.sourceRect.top) * plan.sourceHeight;

  // Apply the plan's Uniform Scale (mm per source pixel) so font/note sizes match across all sheets
  const contentWidthMm = sliceSourceW * plan.uniformScaleMmPerPx;
  const contentHeightMm = sliceSourceH * plan.uniformScaleMmPerPx;

  const reserveLabelPx =
    pageLabelStyle === "none" ? 0 : Math.round((6.5 / 25.4) * effectiveDpi);
  const availW = Math.max(1, sheetWidthPx - marginPx * 2);
  const availH = Math.max(1, sheetHeightPx - marginPx * 2 - reserveLabelPx);

  let contentWidthPx = Math.max(1, Math.round((contentWidthMm / 25.4) * effectiveDpi));
  let contentHeightPx = Math.max(1, Math.round((contentHeightMm / 25.4) * effectiveDpi));

  // Guard against 1-2px rounding overflow
  if (contentWidthPx > availW || contentHeightPx > availH) {
    const clampRatio = Math.min(availW / contentWidthPx, availH / contentHeightPx);
    contentWidthPx = Math.max(1, Math.floor(contentWidthPx * clampRatio));
    contentHeightPx = Math.max(1, Math.floor(contentHeightPx * clampRatio));
  }

  const contentX = Math.round((sheetWidthPx - contentWidthPx) / 2);
  // Top-align gently with a small balance offset so shorter final pages look natural for reading
  const extraV = availH - contentHeightPx;
  const contentY = marginPx + Math.round(Math.min(extraV * 0.25, sheetHeightPx * 0.06));

  const labelFontSizePx = Math.max(
    11,
    Math.round((3.4 / 25.4) * effectiveDpi),
  );
  const labelAnchorX = Math.round(sheetWidthPx / 2);
  const labelAnchorY = Math.round(
    sheetHeightPx - Math.max(marginPx * 0.55, labelFontSizePx * 0.9),
  );

  return {
    sheetWidthPx,
    sheetHeightPx,
    marginPx,
    contentX,
    contentY,
    contentWidthPx,
    contentHeightPx,
    labelAnchorX,
    labelAnchorY,
    labelFontSizePx,
  };
}

/**
 * Render one Output Sheet into a pure white RGBA PixelImage buffer.
 * Platform adapters (Web Canvas / WeChat Mini Program Canvas) can draw the optional page label
 * at `layout.labelAnchorX, layout.labelAnchorY`.
 */
export function composeOutputSheet(
  sourceImage: PixelImage,
  plan: SplitPlan,
  sliceIndex: number,
  options: ComposeSheetOptions,
): ComposedOutputSheet {
  const workingSource =
    Math.abs(plan.deskewAngleDeg) > 0.25
      ? rotateImageWhite(sourceImage, plan.deskewAngleDeg)
      : sourceImage;

  const slice = plan.slices[sliceIndex];
  if (!slice) {
    throw new Error(`Slice index ${sliceIndex} out of bounds.`);
  }

  const layout = computeOutputSheetLayout(
    plan,
    sliceIndex,
    options.dpi,
    options.pageLabelStyle,
    options.maxSheetEdgePx,
  );

  const cropped = cropNormalized(workingSource, slice.sourceRect);
  const resized = resampleLanczos3(
    cropped,
    layout.contentWidthPx,
    layout.contentHeightPx,
  );
  const enhanced = applyEnhancementPreset(resized, options.enhancementPreset);

  // Fill white sheet canvas
  const canvasData = new Uint8ClampedArray(
    layout.sheetWidthPx * layout.sheetHeightPx * 4,
  );
  canvasData.fill(255);

  // Blit enhanced slice onto white sheet
  const dstW = layout.sheetWidthPx;
  const srcW = enhanced.width;
  const srcH = enhanced.height;
  const srcData = enhanced.data;

  for (let y = 0; y < srcH; y++) {
    const dstY = layout.contentY + y;
    if (dstY < 0 || dstY >= layout.sheetHeightPx) continue;
    const srcRow = y * srcW * 4;
    const dstRow = (dstY * dstW + layout.contentX) * 4;
    canvasData.set(srcData.subarray(srcRow, srcRow + srcW * 4), dstRow);
  }

  return {
    image: {
      width: layout.sheetWidthPx,
      height: layout.sheetHeightPx,
      data: canvasData,
    },
    layout,
    sheetWidthMm: plan.sheetWidthMm,
    sheetHeightMm: plan.sheetHeightMm,
    orientation: plan.optimalOrientation,
    sliceIndex,
    totalSlicesInSource: plan.slices.length,
  };
}
