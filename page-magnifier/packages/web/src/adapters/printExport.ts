import type { PageQueueItem } from "../types.js";
import { streamRenderedOutputSheets } from "./sheetStream.js";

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
  const printRoot = document.getElementById("print-root");
  if (!printRoot) throw new Error("未找到打印容器 #print-root");

  printRoot.innerHTML = "";
  const createdUrls: string[] = [];
  const pageRules = new Map<string, { w: number; h: number }>();
  const pageElements: HTMLDivElement[] = [];

  const { selected } = await streamRenderedOutputSheets(
    items,
    onProgress,
    ({ composed, globalPageNumber, pngBlob }) => {
      const url = URL.createObjectURL(pngBlob);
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
      img.alt = `打印第 ${globalPageNumber} 页`;
      div.appendChild(img);
      pageElements.push(div);
    },
  );

  if (selected.length === 0) return;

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

  const imgs = Array.from(printRoot.querySelectorAll("img"));
  await Promise.all(imgs.map((img) => img.decode().catch(() => undefined)));

  const cleanup = () => {
    window.removeEventListener("afterprint", cleanup);
    printRoot.innerHTML = "";
    document.getElementById(DYNAMIC_STYLE_ID)?.remove();
    for (const u of createdUrls) URL.revokeObjectURL(u);
  };
  window.addEventListener("afterprint", cleanup);
  setTimeout(cleanup, 300_000);
  window.print();
}
