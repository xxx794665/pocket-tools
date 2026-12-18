import type {
  ContentBounds,
  PagePlanOptions,
  PixelImage,
  SplitPlan,
} from "@pocket-tools/page-magnifier-core";

export interface PageQueueItem {
  readonly id: string;
  readonly name: string;
  readonly sourceKind: "image" | "pdf";
  /** 1-based page number inside original PDF if sourceKind === "pdf". */
  readonly sourcePageNumber?: number;
  readonly selected: boolean;
  /** Original full-resolution dimensions. */
  readonly originalWidth: number;
  readonly originalHeight: number;
  /** Lightweight preview PixelImage (~1200px max edge) for instant interactive editing. */
  readonly previewImage: PixelImage;
  /** Preview data URL for fast thumbnail & source canvas display. */
  readonly previewUrl: string;
  /** On-demand loader for full-resolution PixelImage during export/print. */
  readonly loadFullImage: () => Promise<PixelImage>;
  readonly options: PagePlanOptions;
  /** Optional user-dragged Content Bounds override. */
  readonly customBounds?: ContentBounds;
  /** Optional user-dragged Whitespace Seam positions (normalized 0..1 along Split Axis). */
  readonly manualSeams?: readonly number[];
  /** Computed SplitPlan derived from previewImage + options + overrides. */
  readonly plan: SplitPlan;
}

export interface ExportProgress {
  readonly active: boolean;
  readonly action: "pdf" | "png" | "print" | null;
  readonly current: number;
  readonly total: number;
  readonly message: string;
}
