/**
 * Platform-agnostic RGBA pixel buffer.
 * Compatible with Web Canvas ImageData, Web Workers, and WeChat Mini Program Canvas 2D.
 */
export interface PixelImage {
  readonly width: number;
  readonly height: number;
  /** Tightly packed RGBA bytes, length = width * height * 4 */
  readonly data: Uint8ClampedArray;
}

export type PaperSizeId = "A4" | "A3" | "B5" | "Letter";

export interface PaperDimensionsMm {
  readonly id: PaperSizeId;
  readonly label: string;
  /** Portrait width in millimeters */
  readonly widthMm: number;
  /** Portrait height in millimeters */
  readonly heightMm: number;
}

export type PageOrientation = "portrait" | "landscape";

export type OrientationPreference = "auto" | PageOrientation;

/**
 * Direction along which Content Bounds are divided into multiple Output Sheets.
 * - "horizontal": horizontal cut lines divide content top-to-bottom.
 * - "vertical": vertical cut lines divide wide/two-column content left-to-right.
 */
export type SplitAxis = "horizontal" | "vertical";

export type SplitAxisPreference = "auto" | SplitAxis;

export type EnhancementPreset =
  | "clear-document"
  | "high-contrast-mono"
  | "original";

export type PageLabelStyle = "none" | "compact" | "chinese";

export type OutputDpi = 200 | 300;

/**
 * Normalized [0..1] effective rectangular content region relative to a Source Page.
 */
export interface ContentBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * Detected or manually adjusted cut position along the Split Axis,
 * stored as a normalized [0..1] ratio relative to the full Source Page.
 */
export interface WhitespaceSeam {
  /** Normalized coordinate along the Split Axis (y/height for horizontal, x/width for vertical). */
  readonly position: number;
  /** Average ink density [0..1] along the chosen scan line (0 = pure white). */
  readonly inkDensity: number;
  /** Width of the surrounding near-white band as a fraction of Content Bounds span. */
  readonly gapRatio: number;
  /** True if no clean whitespace valley was found inside the search window. */
  readonly hasWarning: boolean;
  /** True if the user manually dragged this seam. */
  readonly isManual: boolean;
}

/**
 * Source slice rectangle in normalized [0..1] Source Page coordinates for one Output Sheet.
 */
export interface SheetSliceSpec {
  readonly index: number;
  /** Normalized slice rect in Source Page coordinates (includes Overlap Band when active). */
  readonly sourceRect: ContentBounds;
  /** Overlap amount (normalized Source Page ratio) added at the start edge (top or left). */
  readonly overlapStart: number;
  /** Overlap amount (normalized Source Page ratio) added at the end edge (bottom or right). */
  readonly overlapEnd: number;
}

export interface PagePlanOptions {
  readonly paperSize: PaperSizeId;
  readonly orientation: OrientationPreference;
  readonly splitAxis: SplitAxisPreference;
  /**
   * Desired number of Output Sheets per Source Page.
   * null = Auto recommendation based on Content Bounds aspect ratio.
   * 1 = Enhance & fit to single page without splitting.
   */
  readonly pageCount: number | null;
  /** Physical safe margin in millimeters on all four edges (0..20). */
  readonly printMarginMm: number;
  /** Overlap band ratio (0..0.10) applied automatically when a seam has a warning (or forced). */
  readonly overlapRatio: number;
  /** Apply overlap to all seams even when a clean seam exists. */
  readonly forceOverlap: boolean;
  readonly enhancementPreset: EnhancementPreset;
  readonly autoDeskew: boolean;
  readonly pageLabelStyle: PageLabelStyle;
  readonly dpi: OutputDpi;
}

export interface SplitPlan {
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly contentBounds: ContentBounds;
  readonly splitAxis: SplitAxis;
  readonly pageCount: number;
  readonly seams: readonly WhitespaceSeam[];
  readonly slices: readonly SheetSliceSpec[];
  readonly paperSize: PaperSizeId;
  /** Chosen paper orientation maximizing Uniform Scale. */
  readonly optimalOrientation: PageOrientation;
  /** Output sheet physical dimensions in mm (accounting for optimalOrientation). */
  readonly sheetWidthMm: number;
  readonly sheetHeightMm: number;
  readonly printMarginMm: number;
  /**
   * Uniform Scale in mm per source pixel, shared across all Output Sheets of this Source Page.
   */
  readonly uniformScaleMmPerPx: number;
  /**
   * Relative magnification factor vs fitting the unsplit Content Bounds onto one portrait target page.
   * E.g. ~1.41 when splitting a portrait A4 exam into 2 landscape A4 sheets.
   */
  readonly magnificationGain: number;
  /** Estimated deskew angle in degrees (0 if autoDeskew is off or image is already straight). */
  readonly deskewAngleDeg: number;
  /** True if any seam could not find a clean whitespace valley. */
  readonly hasSeamWarning: boolean;
}

export interface OutputSheetLayoutPx {
  readonly sheetWidthPx: number;
  readonly sheetHeightPx: number;
  readonly marginPx: number;
  readonly contentX: number;
  readonly contentY: number;
  readonly contentWidthPx: number;
  readonly contentHeightPx: number;
  /** Center bottom anchor where platform adapters should draw the rasterized page label. */
  readonly labelAnchorX: number;
  readonly labelAnchorY: number;
  readonly labelFontSizePx: number;
}

export interface ComposedOutputSheet {
  readonly image: PixelImage;
  readonly layout: OutputSheetLayoutPx;
  readonly sheetWidthMm: number;
  readonly sheetHeightMm: number;
  readonly orientation: PageOrientation;
  readonly sliceIndex: number;
  readonly totalSlicesInSource: number;
}

export const DEFAULT_PAGE_PLAN_OPTIONS: PagePlanOptions = {
  paperSize: "A4",
  orientation: "auto",
  splitAxis: "auto",
  pageCount: null,
  printMarginMm: 10,
  overlapRatio: 0.04,
  forceOverlap: false,
  enhancementPreset: "clear-document",
  autoDeskew: false,
  pageLabelStyle: "chinese",
  dpi: 300,
};
