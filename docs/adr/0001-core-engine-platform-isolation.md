# Separate pure-TypeScript core engine from platform adapters

Tools in `pocket-tools` ship first as offline-capable Web applications, with a planned future WeChat Mini Program target. We isolate all image analysis, layout planning, and pixel enhancement logic in a pure-TypeScript `core/` layer with zero DOM or browser API dependencies, while keeping file/PDF I/O, canvas preview, export, and system printing in a replaceable `web/` adapter layer.

## Considered Options

- **Browser-native Canvas/DOM implementation**: Faster to prototype on Web, but tightly couples processing logic to Web APIs and would force a rewrite when porting to WeChat Mini Program.
- **Desktop binary (Python/PyInstaller or Electron/Tauri)**: Offers easy access to native libraries (OpenCV/Pillow), but loses zero-install cross-device sharing and cannot share code with a Mini Program.

## Consequences

- Core resampling, sharpening, and tonal enhancement must operate on plain typed arrays (`Uint8ClampedArray` + dimensions) rather than browser canvas filters.
- Heavy pixel computations on Web should run inside a Web Worker to keep interactive seam dragging responsive.
- A future Mini Program client only needs to implement its own UI and Canvas 2D / file adapter against the existing `core/` package.
