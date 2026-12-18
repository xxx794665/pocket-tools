import {
  DEFAULT_PAGE_PLAN_OPTIONS,
  type EnhancementPreset,
  type OrientationPreference,
  type OutputDpi,
  type PageLabelStyle,
  type PagePlanOptions,
  type PaperSizeId,
  type SplitAxisPreference,
} from "@pocket-tools/page-magnifier-core";

const STORAGE_KEY = "pocket-tools:page-magnifier:prefs:v1";

const VALID_PAPERS: PaperSizeId[] = ["A4", "A3", "B5", "Letter"];
const VALID_ORIENTATIONS: OrientationPreference[] = ["auto", "portrait", "landscape"];
const VALID_AXES: SplitAxisPreference[] = ["auto", "horizontal", "vertical"];
const VALID_PRESETS: EnhancementPreset[] = [
  "clear-document",
  "high-contrast-mono",
  "original",
];
const VALID_LABELS: PageLabelStyle[] = ["none", "compact", "chinese"];
const VALID_DPIS: OutputDpi[] = [200, 300];

/**
 * Load persisted export parameter preferences from localStorage.
 * User images and PDFs are NEVER stored.
 */
export function loadUserPreferences(): PagePlanOptions {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PAGE_PLAN_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<PagePlanOptions>;
    return {
      paperSize: VALID_PAPERS.includes(parsed.paperSize as PaperSizeId)
        ? (parsed.paperSize as PaperSizeId)
        : DEFAULT_PAGE_PLAN_OPTIONS.paperSize,
      orientation: VALID_ORIENTATIONS.includes(
        parsed.orientation as OrientationPreference,
      )
        ? (parsed.orientation as OrientationPreference)
        : DEFAULT_PAGE_PLAN_OPTIONS.orientation,
      splitAxis: VALID_AXES.includes(parsed.splitAxis as SplitAxisPreference)
        ? (parsed.splitAxis as SplitAxisPreference)
        : DEFAULT_PAGE_PLAN_OPTIONS.splitAxis,
      pageCount:
        parsed.pageCount === null ||
        (typeof parsed.pageCount === "number" &&
          parsed.pageCount >= 1 &&
          parsed.pageCount <= 12)
          ? parsed.pageCount
          : DEFAULT_PAGE_PLAN_OPTIONS.pageCount,
      printMarginMm:
        typeof parsed.printMarginMm === "number" &&
        parsed.printMarginMm >= 0 &&
        parsed.printMarginMm <= 20
          ? parsed.printMarginMm
          : DEFAULT_PAGE_PLAN_OPTIONS.printMarginMm,
      overlapRatio:
        typeof parsed.overlapRatio === "number" &&
        parsed.overlapRatio >= 0 &&
        parsed.overlapRatio <= 0.1
          ? parsed.overlapRatio
          : DEFAULT_PAGE_PLAN_OPTIONS.overlapRatio,
      forceOverlap:
        typeof parsed.forceOverlap === "boolean"
          ? parsed.forceOverlap
          : DEFAULT_PAGE_PLAN_OPTIONS.forceOverlap,
      enhancementPreset: VALID_PRESETS.includes(
        parsed.enhancementPreset as EnhancementPreset,
      )
        ? (parsed.enhancementPreset as EnhancementPreset)
        : DEFAULT_PAGE_PLAN_OPTIONS.enhancementPreset,
      autoDeskew:
        typeof parsed.autoDeskew === "boolean"
          ? parsed.autoDeskew
          : DEFAULT_PAGE_PLAN_OPTIONS.autoDeskew,
      pageLabelStyle: VALID_LABELS.includes(
        parsed.pageLabelStyle as PageLabelStyle,
      )
        ? (parsed.pageLabelStyle as PageLabelStyle)
        : DEFAULT_PAGE_PLAN_OPTIONS.pageLabelStyle,
      dpi: VALID_DPIS.includes(parsed.dpi as OutputDpi)
        ? (parsed.dpi as OutputDpi)
        : DEFAULT_PAGE_PLAN_OPTIONS.dpi,
    };
  } catch {
    return { ...DEFAULT_PAGE_PLAN_OPTIONS };
  }
}

export function saveUserPreferences(options: PagePlanOptions): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Ignore private-browsing quota errors
  }
}
