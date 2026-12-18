import {
  composeOutputSheet,
  type ComposedOutputSheet,
  type ComposeSheetOptions,
  type PixelImage,
  type SplitPlan,
} from "@pocket-tools/page-magnifier-core";

export interface RenderWorkerRequest {
  id: number;
  sourceImage: PixelImage;
  plan: SplitPlan;
  sliceIndex: number;
  options: ComposeSheetOptions;
}

export interface RenderWorkerResponse {
  id: number;
  result?: ComposedOutputSheet;
  error?: string;
}

self.onmessage = (event: MessageEvent<RenderWorkerRequest>) => {
  const { id, sourceImage, plan, sliceIndex, options } = event.data;
  try {
    const composed = composeOutputSheet(sourceImage, plan, sliceIndex, options);
    const response: RenderWorkerResponse = { id, result: composed };
    // Transfer the output pixel buffer with zero copy
    self.postMessage(response, { transfer: [composed.image.data.buffer] });
  } catch (err) {
    const response: RenderWorkerResponse = {
      id,
      error: err instanceof Error ? err.message : "渲染失败",
    };
    self.postMessage(response);
  }
};
