import { clampContentBounds, detectContentBounds } from "./bounds.js";
import { estimateDeskewAngle, rotateImageWhite } from "./enhance.js";
import {
  computeUniformScaleForOrientation,
  getOrientedPaperMm,
  PAPER_SIZES,
  selectOptimalOrientation,
} from "./paper.js";
import { detectWhitespaceSeams, evaluateManualSeams } from "./seam.js";
import type {
  ContentBounds,
  PagePlanOptions,
  PixelImage,
  SheetSliceSpec,
  SplitAxis,
  SplitPlan,
  WhitespaceSeam,
} from "./types.js";

const BOTTOM_LABEL_RESERVE_MM = 6.5;

/**
 * Recommend SplitAxis and page count based on Content Bounds aspect ratio (W / H).
 */
export function recommendSplitStrategy(
  contentWidthPx: number,
  contentHeightPx: number,
  options: Pick<PagePlanOptions, "splitAxis" | "pageCount" | "paperSize">,
): { splitAxis: SplitAxis; pageCount: number } {
  const ratio = contentWidthPx / Math.max(1, contentHeightPx);

  const splitAxis: SplitAxis =
    options.splitAxis !== "auto"
      ? options.splitAxis
      : ratio > 1.25
        ? "vertical"
        : "horizontal";

  if (options.pageCount !== null) {
    return {
      splitAxis,
      pageCount: Math.max(1, Math.min(12, Math.round(options.pageCount))),
    };
  }

  // Auto page count recommendation:
  // - Wide spread (r > 1.25): split vertically into 2 portrait sheets.
  // - Standard portrait exam or sheet music (0.50 <= r <= 1.25): split horizontally into 2 sheets.
  // - Tall strip (r < 0.50): divide so each segment fits cleanly near target paper proportion.
  if (splitAxis === "vertical") {
    const pages = ratio > 2.4 ? Math.min(6, Math.round(ratio / 0.8)) : 2;
    return { splitAxis, pageCount: Math.max(2, pages) };
  }

  if (ratio >= 0.5) {
    return { splitAxis: "horizontal", pageCount: 2 };
  }

  const paper = PAPER_SIZES[options.paperSize];
  const targetSegmentAspect = (paper.widthMm / paper.heightMm) * 1.15; // ~0.81 for A4
  const recommended = Math.ceil(targetSegmentAspect / Math.max(0.08, ratio));
  return {
    splitAxis: "horizontal",
    pageCount: Math.max(2, Math.min(12, recommended)),
  };
}

/**
 * Build slice rectangles from Content Bounds, Whitespace Seams, and Overlap Band settings.
 */
export function buildSheetSlices(
  bounds: ContentBounds,
  axis: SplitAxis,
  seams: readonly WhitespaceSeam[],
  overlapRatio: number,
  forceOverlap: boolean,
): SheetSliceSpec[] {
  const boundStart = axis === "horizontal" ? bounds.top : bounds.left;
  const boundEnd = axis === "horizontal" ? bounds.bottom : bounds.right;
  const span = Math.max(0.001, boundEnd - boundStart);
  const clampedOverlap = Math.max(0, Math.min(0.1, overlapRatio));
  const halfOverlapNorm = (clampedOverlap * span) / 2;

  const pageCount = seams.length + 1;
  const slices: SheetSliceSpec[] = [];

  for (let i = 0; i < pageCount; i++) {
    const prevSeam = i > 0 ? seams[i - 1]! : null;
    const nextSeam = i < seams.length ? seams[i]! : null;

    const rawStart = prevSeam ? prevSeam.position : boundStart;
    const rawEnd = nextSeam ? nextSeam.position : boundEnd;

    const addStart =
      prevSeam && (forceOverlap || prevSeam.hasWarning) ? halfOverlapNorm : 0;
    const addEnd =
      nextSeam && (forceOverlap || nextSeam.hasWarning) ? halfOverlapNorm : 0;

    const start = Math.max(boundStart, rawStart - addStart);
    const end = Math.min(boundEnd, rawEnd + addEnd);

    const sourceRect: ContentBounds =
      axis === "horizontal"
        ? {
            left: bounds.left,
            right: bounds.right,
            top: start,
            bottom: Math.max(start + 0.01, end),
          }
        : {
            left: start,
            right: Math.max(start + 0.01, end),
            top: bounds.top,
            bottom: bounds.bottom,
          };

    slices.push({
      index: i,
      sourceRect,
      overlapStart: rawStart - start,
      overlapEnd: end - rawEnd,
    });
  }

  return slices;
}

export interface PlanOverrides {
  readonly contentBounds?: ContentBounds;
  readonly manualSeamPositions?: readonly number[];
}

/**
 * Create a complete SplitPlan for a Source Page.
 * All coordinates are normalized [0..1] so plans generated on a lightweight preview image
 * map deterministically onto full-resolution export images.
 */
export function createSplitPlan(
  image: PixelImage,
  options: PagePlanOptions,
  overrides?: PlanOverrides,
): SplitPlan {
  const deskewAngleDeg = options.autoDeskew ? estimateDeskewAngle(image) : 0;
  const workingImage =
    Math.abs(deskewAngleDeg) > 0.25
      ? rotateImageWhite(image, deskewAngleDeg)
      : image;

  const contentBounds = overrides?.contentBounds
    ? clampContentBounds(overrides.contentBounds)
    : detectContentBounds(workingImage);

  const contentW = Math.max(
    1,
    (contentBounds.right - contentBounds.left) * workingImage.width,
  );
  const contentH = Math.max(
    1,
    (contentBounds.bottom - contentBounds.top) * workingImage.height,
  );

  const { splitAxis, pageCount } = recommendSplitStrategy(
    contentW,
    contentH,
    options,
  );

  let seams: WhitespaceSeam[];
  if (pageCount <= 1) {
    seams = [];
  } else if (
    overrides?.manualSeamPositions &&
    overrides.manualSeamPositions.length === pageCount - 1
  ) {
    seams = evaluateManualSeams(
      workingImage,
      contentBounds,
      splitAxis,
      overrides.manualSeamPositions,
    );
  } else {
    seams = detectWhitespaceSeams(
      workingImage,
      contentBounds,
      splitAxis,
      pageCount,
    );
  }

  const slices = buildSheetSlices(
    contentBounds,
    splitAxis,
    seams,
    options.overlapRatio,
    options.forceOverlap,
  );

  const sliceSizesPx = slices.map((s) => ({
    width: Math.max(1, (s.sourceRect.right - s.sourceRect.left) * image.width),
    height: Math.max(
      1,
      (s.sourceRect.bottom - s.sourceRect.top) * image.height,
    ),
  }));

  const labelReserveMm =
    options.pageLabelStyle === "none" ? 0 : BOTTOM_LABEL_RESERVE_MM;

  const { orientation: optimalOrientation, uniformScaleMmPerPx } =
    selectOptimalOrientation(
      sliceSizesPx,
      options.paperSize,
      options.orientation,
      options.printMarginMm,
      labelReserveMm,
    );

  // Baseline scale if unsplit Content Bounds were fitted onto a single sheet (best of portrait/landscape)
  const unsplitBestScale = Math.max(
    computeUniformScaleForOrientation(
      [{ width: contentW, height: contentH }],
      options.paperSize,
      "portrait",
      options.printMarginMm,
      labelReserveMm,
    ),
    computeUniformScaleForOrientation(
      [{ width: contentW, height: contentH }],
      options.paperSize,
      "landscape",
      options.printMarginMm,
      labelReserveMm,
    ),
  );

  const { widthMm: sheetWidthMm, heightMm: sheetHeightMm } = getOrientedPaperMm(
    options.paperSize,
    optimalOrientation,
  );

  return {
    sourceWidth: image.width,
    sourceHeight: image.height,
    contentBounds,
    splitAxis,
    pageCount,
    seams,
    slices,
    paperSize: options.paperSize,
    optimalOrientation,
    sheetWidthMm,
    sheetHeightMm,
    printMarginMm: options.printMarginMm,
    uniformScaleMmPerPx,
    magnificationGain:
      unsplitBestScale > 0 ? uniformScaleMmPerPx / unsplitBestScale : 1,
    deskewAngleDeg,
    hasSeamWarning: seams.some((s) => s.hasWarning),
  };
}
