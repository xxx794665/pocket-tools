# Use a dual-resolution preview and Web Worker streaming export pipeline

Rendering a single 300 DPI A4 **Output Sheet** requires roughly 33 MB of uncompressed RGBA pixels (`2480 × 3508`), which would cause UI lag and browser out-of-memory errors if kept resident across multi-page batches. We separate interactive preview (lightweight downscaled proxy images, ~1200 px long edge, updated live as users drag seams or bounds) from final export and printing (streamed page-by-page at full source resolution inside a Web Worker at 200 or 300 DPI, releasing intermediate buffers after each page).

## Considered Options

- **Render full 300 DPI buffers upfront for every loaded page**: Simplifies code, but blocks the main thread during seam dragging and crashes browser tabs on 10+ page PDFs.

## Consequences

- All **Content Bounds** and **Whitespace Seam** coordinates in a **Split Plan** must be stored in normalized ratios (`0..1`) relative to the **Source Page**, so preview-resolution interactions map deterministically to full-resolution export.
- Export and print actions display explicit per-page progress rather than completing synchronously.
