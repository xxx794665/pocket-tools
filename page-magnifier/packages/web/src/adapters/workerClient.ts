import {
  composeOutputSheet,
  type ComposedOutputSheet,
  type ComposeSheetOptions,
  type PixelImage,
  type SplitPlan,
} from "@pocket-tools/page-magnifier-core";
import InlineRenderWorker from "./renderWorker.ts?worker&inline";
import type {
  RenderWorkerRequest,
  RenderWorkerResponse,
} from "./renderWorker.js";

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;

const pending = new Map<
  number,
  {
    resolve: (res: ComposedOutputSheet) => void;
    reject: (err: Error) => void;
  }
>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (workerInstance) return workerInstance;

  try {
    const w = new InlineRenderWorker();
    w.onmessage = (event: MessageEvent<RenderWorkerResponse>) => {
      const { id, result, error } = event.data;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (error || !result) {
        entry.reject(new Error(error ?? "后台渲染失败"));
      } else {
        entry.resolve(result);
      }
    };
    w.onerror = () => {
      workerFailed = true;
      workerInstance?.terminate();
      workerInstance = null;
      for (const [, entry] of pending) {
        entry.reject(new Error("后台渲染线程不可用"));
      }
      pending.clear();
    };
    workerInstance = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Render one Output Sheet inside an inline Blob Web Worker (works across standard builds
 * AND offline file:// single-file HTML builds), falling back cleanly to async main-thread
 * rendering if Worker creation is blocked.
 */
export async function composeOutputSheetAsync(
  sourceImage: PixelImage,
  plan: SplitPlan,
  sliceIndex: number,
  options: ComposeSheetOptions,
): Promise<ComposedOutputSheet> {
  const worker = getWorker();
  if (worker) {
    try {
      const id = nextRequestId++;
      const clonedData = new Uint8ClampedArray(sourceImage.data);
      const req: RenderWorkerRequest = {
        id,
        sourceImage: {
          width: sourceImage.width,
          height: sourceImage.height,
          data: clonedData,
        },
        plan,
        sliceIndex,
        options,
      };
      return await new Promise<ComposedOutputSheet>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage(req, [clonedData.buffer]);
      });
    } catch {
      // Fall through to main-thread fallback seamlessly
    }
  }

  await yieldToUi();
  return composeOutputSheet(sourceImage, plan, sliceIndex, options);
}
