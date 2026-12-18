import { createSplitPlan } from "@pocket-tools/page-magnifier-core";
import type { PageQueueItem } from "../types.js";
import { canvasToPngBlob, renderComposedSheetToCanvas } from "./pageLabel.js";
import { composeOutputSheetAsync } from "./workerClient.js";

const DYNAMIC_STYLE_ID = "pm-dynamic-print-style";

/**
 * Stream-render all selected pages into #print-root with exact physical @page sizes
 * (including named @page rules when portrait & landscape sheets are mixed in one batch),
 * then invoke window.print() and clean up resources afterwards.
 */
export async function printQueueDirectly(
  items: readonly PageQueueItem[],
  onProgress: (current: number, total: number, message: string) => void,
): Promise<void> {
  const selected = items.filter((item) => item.selected);
  if (selected.length === 0) return;

  const printRoot = document.getElementById("print-root");
  if (!printRoot) throw new Error("未找到打印容器 #print-root");

  const totalOutputSheets = selected.reduce(
    (sum, item) => sum + item.plan.slices.length,
    0,
  );

  // Clean any leftover print artifacts
  printRoot.innerHTML = "";
  const createdUrls: string[] = [];
  const pageRules = new Map<string, { w: number; h: number }>();
  const pageElements: HTMLDivElement[] = [];

  let renderedCount = 0;

  for (const item of selected) {
    onProgress(renderedCount, totalOutputSheets, `正在准备打印：${item.name}`);
    const fullImage = await item.loadFullImage();

    const fullPlan = createSplitPlan(fullImage, item.options, {
      contentBounds: item.plan.contentBounds,
      manualSeamPositions: item.plan.seams.map((s) => s.position),
    });

    for (let s = 0; s < fullPlan.slices.length; s++) {
      renderedCount++;
      onProgress(
        renderedCount,
        totalOutputSheets,
        `正在渲染打印页 ${renderedCount} / ${totalOutputSheets}`,
      );

      const composed = await composeOutputSheetAsync(fullImage, fullPlan, s, {
        dpi: item.options.dpi,
        enhancementPreset: item.options.enhancementPreset,
        pageLabelStyle: item.options.pageLabelStyle,
      });

      const canvas = renderComposedSheetToCanvas(
        composed,
        renderedCount,
        totalOutputSheets,
        item.options.pageLabelStyle,
      );
      const blob = await canvasToPngBlob(canvas);
      canvas.width = 0;
      canvas.height = 0;

      const url = URL.createObjectURL(blob);
      createdUrls.push(url);

      const ruleName = `pm-p-${Math.round(composed.sheetWidthMm)}x${Math.round(composed.sheetHeightMm)}`;
      pageRules.set(ruleName, {
        w: composed.sheetWidthMm,
        h: composed.sheetHeightMm,
      });

      const div = document.createElement("div");
      div.className = "pm-print-page";
      div.style.width = `${composed.sheetWidthMm}mm`;
      div.style.height = `${composed.sheetHeightMm}mm`;
      (div.style as CSSStyleDeclaration & { page: string }).page = ruleName;

      const img = document.createElement("img");
      img.src = url;
      img.alt = `打印第 ${renderedCount} 页`;
      div.appendChild(img);
      pageElements.push(div);
    }
  }

  // Inject dynamic @page rules
  document.getElementById(DYNAMIC_STYLE_ID)?.remove();
  const styleEl = document.createElement("style");
  styleEl.id = DYNAMIC_STYLE_ID;
  const rulesCss: string[] = [];
  const entries = [...pageRules.entries()];
  if (entries.length === 1) {
    const [, dim] = entries[0]!;
    rulesCss.push(`@page { size: ${dim.w}mm ${dim.h}mm; margin: 0; }`);
  } else {
    rulesCss.push(`@page { margin: 0; }`);
  }
  for (const [name, dim] of entries) {
    rulesCss.push(`@page ${name} { size: ${dim.w}mm ${dim.h}mm; margin: 0; }`);
  }
  styleEl.textContent = rulesCss.join("\n");
  document.head.appendChild(styleEl);

  for (const el of pageElements) {
    printRoot.appendChild(el);
  }

  // Wait for every <img> in printRoot to decode before opening the print dialog
  const imgs = Array.from(printRoot.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) =>
      img.decode().catch(() => undefined),
    ),
  );

  const cleanup = () => {
    window.removeEventListener("afterprint", cleanup);
    printRoot.innerHTML = "";
    document.getElementById(DYNAMIC_STYLE_ID)?.remove();
    for (const u of createdUrls) URL.revokeObjectURL(u);
  };
  window.addEventListener("afterprint", cleanup);

  // Fallback cleanup after 5 minutes in case afterprint doesn't fire in some browsers
  setTimeout(cleanup, 300_000);
  window.print();
}
