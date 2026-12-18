# Use deterministic document enhancement instead of AI super-resolution

For enlarging blurry exam scans and low-resolution sheet music, `page-magnifier` uses a deterministic image pipeline (high-quality resampling, unsharp masking, adaptive background whitening, and gamma ink darkening) rather than client-side AI super-resolution models. Text strokes, decimal points, and musical notation dots cannot tolerate hallucinated artifacts, and multi-megabyte neural weights conflict with offline single-file HTML distribution and future WeChat Mini Program package limits.

## Considered Options

- **Client-side ONNX/WebGPU super-resolution (e.g., Real-ESRGAN)**: Can synthesize sharper textures on photos, but risks distorting thin strokes/digits/dots and adds tens of megabytes of model weights.
- **Cloud API upscaling**: Violates the offline-first, local-privacy design goal.

## Consequences

- Severely compressed ultra-low-resolution inputs cannot recover lost detail synthetically; legibility relies on splitting into more **Output Sheet** pages combined with ink darkening.
- The preprocessing pipeline keeps an extensible stage boundary so Phase 2 camera-photo perspective correction and dewarping can be inserted cleanly before layout analysis.
