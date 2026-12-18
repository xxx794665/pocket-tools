import {
  composeOutputSheet,
  type ComposedOutputSheet,
  type ComposeSheetOptions,
  type PixelImage,
  type SplitPlan,
} from "@pocket-tools/page-magnifier-core";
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
  // In single-file HTML builds opened over file://, module workers may be blocked by CORS
  if (typeof __SINGLEFILE__ !== "undefined" && __SINGLEFILE__) return null;
  if (workerInstance) return workerInstance;

  try {
    const w = new Worker(new URL("./renderWorker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (event: MessageEvent<RenderWorkerResponse>) => {
      const { id, result, error } = event.data;
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (error || !result) {
        entry.reject(new Error(error ?? "Worker 渲染失败"));
      } else {
        entry.resolve(result);
      }
    };
    w.onerror = () => {
      workerFailed = true;
      workerInstance?.terminate();
      workerInstance = null;
      for (const [, entry] of pending) {
        entry.reject(new Error("Worker 不可用"));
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
 * Render one Output Sheet in a Web Worker when available, falling back to an async
 * main-thread slice that yields between frames in file:// single-file mode.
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
      // Clone buffer if caller may reuse sourceImage across slices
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
