import { describe, expect, it } from "vitest";
import {
  applyEnhancementPreset,
  composeOutputSheet,
  createSplitPlan,
  DEFAULT_PAGE_PLAN_OPTIONS,
  detectContentBounds,
  detectWhitespaceSeams,
  formatPageLabel,
  resampleLanczos3,
  rotateImageWhite,
  type PixelImage,
} from "../index.js";

function createBlankImage(
  width: number,
  height: number,
  bg = 255,
): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < data.length; p += 4) {
    data[p] = bg;
    data[p + 1] = bg;
    data[p + 2] = bg;
    data[p + 3] = 255;
  }
  return { width, height, data };
}

function drawRect(
  image: PixelImage,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  g = r,
  b = r,
): void {
  const sx = Math.max(0, Math.floor(x0));
  const ex = Math.min(image.width, Math.ceil(x1));
  const sy = Math.max(0, Math.floor(y0));
  const ey = Math.min(image.height, Math.ceil(y1));
  for (let y = sy; y < ey; y++) {
    for (let x = sx; x < ex; x++) {
      const p = (y * image.width + x) * 4;
      image.data[p] = r;
      image.data[p + 1] = g;
      image.data[p + 2] = b;
      image.data[p + 3] = 255;
    }
  }
}

describe("@pocket-tools/page-magnifier-core", () => {
  it("strips scanner black borders and outer whitespace when detecting Content Bounds", () => {
    const img = createBlankImage(200, 300, 250);
    // Dark scanner border on top and left
    drawRect(img, 0, 0, 200, 10, 20);
    drawRect(img, 0, 0, 8, 300, 20);
    // Actual text block in center
    drawRect(img, 30, 40, 170, 250, 30);

    const bounds = detectContentBounds(img);
    expect(bounds.left).toBeGreaterThan(0.1);
    expect(bounds.left).toBeLessThan(0.18);
    expect(bounds.right).toBeGreaterThan(0.83);
    expect(bounds.right).toBeLessThan(0.9);
    expect(bounds.top).toBeGreaterThan(0.1);
    expect(bounds.bottom).toBeLessThan(0.88);
  });

  it("splits a portrait A4 exam horizontally into 2 landscape A4 sheets with ~1.4x gain", () => {
    // Portrait A4 proportion (210 x 297 -> 420 x 594)
    const img = createBlankImage(420, 594, 255);
    // Draw 10 distinct text lines separated by whitespace gaps
    for (let line = 0; line < 10; line++) {
      const y = 30 + line * 54;
      drawRect(img, 30, y, 390, y + 24, 30);
    }

    const plan = createSplitPlan(img, DEFAULT_PAGE_PLAN_OPTIONS);
    expect(plan.splitAxis).toBe("horizontal");
    expect(plan.pageCount).toBe(2);
    expect(plan.optimalOrientation).toBe("landscape");
    expect(plan.magnificationGain).toBeGreaterThan(1.3);
    expect(plan.hasSeamWarning).toBe(false);
    expect(plan.seams).toHaveLength(1);
    expect(plan.seams[0]!.inkDensity).toBeLessThan(0.01);
  });

  it("splits a tall sheet-music image vertically into 2 portrait A4 sheets", () => {
    // Tall sheet music proportion like 544 x 1024 -> 272 x 512
    const img = createBlankImage(272, 512, 248);
    for (let row = 0; row < 12; row++) {
      const y = 20 + row * 39;
      drawRect(img, 20, y, 240, y + 18, 25);
    }

    const plan = createSplitPlan(img, DEFAULT_PAGE_PLAN_OPTIONS);
    expect(plan.splitAxis).toBe("horizontal");
    expect(plan.pageCount).toBe(2);
    expect(plan.optimalOrientation).toBe("portrait");
    expect(plan.hasSeamWarning).toBe(false);
  });

  it("detects wide two-column spread and splits vertically into 2 portrait A4 sheets", () => {
    const img = createBlankImage(600, 400, 255);
    // Left column & right column with a clear center gutter around x=300
    drawRect(img, 30, 30, 275, 370, 30);
    drawRect(img, 325, 30, 570, 370, 30);

    const plan = createSplitPlan(img, DEFAULT_PAGE_PLAN_OPTIONS);
    expect(plan.splitAxis).toBe("vertical");
    expect(plan.pageCount).toBe(2);
    expect(plan.optimalOrientation).toBe("portrait");
    expect(plan.seams[0]!.position).toBeGreaterThan(0.45);
    expect(plan.seams[0]!.position).toBeLessThan(0.55);
    expect(plan.hasSeamWarning).toBe(false);
  });

  it("triggers seam warning and activates Overlap Band when no clean gap exists", () => {
    const img = createBlankImage(300, 420, 255);
    // Solid continuous chart/table filling the entire interior with zero horizontal gaps
    drawRect(img, 20, 20, 280, 400, 50);

    const plan = createSplitPlan(img, {
      ...DEFAULT_PAGE_PLAN_OPTIONS,
      overlapRatio: 0.06,
    });
    expect(plan.hasSeamWarning).toBe(true);
    expect(plan.slices[0]!.overlapEnd).toBeGreaterThan(0.01);
    expect(plan.slices[1]!.overlapStart).toBeGreaterThan(0.01);
    // Overlapping slices share pixels across the cut boundary
    expect(plan.slices[0]!.sourceRect.bottom).toBeGreaterThan(
      plan.slices[1]!.sourceRect.top,
    );
  });

  it("ignores outer binding lines when locating a clean Whitespace Seam", () => {
    const img = createBlankImage(300, 400, 255);
    // Continuous vertical binding line along the left 3% margin
    drawRect(img, 4, 10, 8, 390, 20);
    // Two distinct content blocks with a clean gap at y=190..210
    drawRect(img, 30, 20, 270, 185, 30);
    drawRect(img, 30, 215, 270, 380, 30);

    const seams = detectWhitespaceSeams(
      img,
      { left: 0, top: 0, right: 1, bottom: 1 },
      "horizontal",
      2,
    );
    expect(seams[0]!.hasWarning).toBe(false);
    expect(seams[0]!.position).toBeGreaterThan(0.46);
    expect(seams[0]!.position).toBeLessThan(0.54);
  });

  it("preserves red annotations in clear-document preset while whitening gray paper", () => {
    const img = createBlankImage(60, 60, 215); // Grayish scanned paper
    // Red teacher annotation
    drawRect(img, 10, 10, 30, 30, 210, 35, 35);

    const clear = applyEnhancementPreset(img, "clear-document");
    // Background pixel should become crisp white
    expect(clear.data[0]).toBe(255);
    expect(clear.data[1]).toBe(255);
    expect(clear.data[2]).toBe(255);

    // Red annotation should stay visibly red (R >> G, B)
    const redIdx = (20 * 60 + 20) * 4;
    expect(clear.data[redIdx]!).toBeGreaterThan(clear.data[redIdx + 1]! + 80);

    // High-contrast monochrome should whiten background and convert to grayscale
    const mono = applyEnhancementPreset(img, "high-contrast-mono");
    expect(mono.data[0]).toBe(255);
    expect(mono.data[redIdx]).toBe(mono.data[redIdx + 1]);
  });

  it("composes Output Sheets with identical dimensions and Uniform Scale across unequal slices", () => {
    const img = createBlankImage(300, 450, 255);
    drawRect(img, 20, 20, 280, 250, 30);
    drawRect(img, 20, 280, 280, 420, 30);

    const plan = createSplitPlan(img, DEFAULT_PAGE_PLAN_OPTIONS);
    const s0 = composeOutputSheet(img, plan, 0, {
      dpi: 200,
      enhancementPreset: "high-contrast-mono",
      pageLabelStyle: "chinese",
      maxSheetEdgePx: 600,
    });
    const s1 = composeOutputSheet(img, plan, 1, {
      dpi: 200,
      enhancementPreset: "high-contrast-mono",
      pageLabelStyle: "chinese",
      maxSheetEdgePx: 600,
    });

    expect(s0.image.width).toBe(s1.image.width);
    expect(s0.image.height).toBe(s1.image.height);
    // Identical width because both slices span full Content Bounds width under Uniform Scale
    expect(Math.abs(s0.layout.contentWidthPx - s1.layout.contentWidthPx)).toBeLessThanOrEqual(2);
    expect(formatPageLabel(1, 2, "chinese")).toBe("第 1 页 / 共 2 页");
    expect(formatPageLabel(1, 2, "compact")).toBe("1 / 2");
    expect(formatPageLabel(1, 2, "none")).toBeNull();
  });

  it("upscales cleanly with Lanczos-3 without crashing on small images", () => {
    const small = createBlankImage(12, 12, 255);
    drawRect(small, 4, 4, 8, 8, 0);
    const up = resampleLanczos3(small, 36, 36);
    expect(up.width).toBe(36);
    expect(up.height).toBe(36);
    // Center remains dark
    const center = (18 * 36 + 18) * 4;
    expect(up.data[center]!).toBeLessThan(30);
  });

  it("deskews a tilted page before detecting horizontal Whitespace Seams", () => {
    const straight = createBlankImage(360, 480, 255);
    // Tightly packed horizontal lines leaving only a narrow central gap at y=230..250
    for (let y = 40; y <= 215; y += 16) {
      drawRect(straight, 30, y, 330, y + 9, 25);
    }
    for (let y = 260; y <= 435; y += 16) {
      drawRect(straight, 30, y, 330, y + 9, 25);
    }

    // Tilt by +3.5 degrees so un-deskewed horizontal rows cross lines
    const tilted = rotateImageWhite(straight, 3.5);

    const planWithDeskew = createSplitPlan(tilted, {
      ...DEFAULT_PAGE_PLAN_OPTIONS,
      autoDeskew: true,
    });
    expect(Math.abs(planWithDeskew.deskewAngleDeg)).toBeGreaterThan(2);
    expect(planWithDeskew.hasSeamWarning).toBe(false);
  });
});
