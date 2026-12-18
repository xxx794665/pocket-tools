# Standardize pocket-tools web apps on pnpm workspace with Vite, React, TypeScript, and Tailwind CSS

`pocket-tools` is structured as a `pnpm` workspace monorepo where each utility lives in its own top-level subfolder and separates reusable pure-TypeScript core logic from its Web UI. Web frontends standardize on Vite, React, TypeScript, and Tailwind CSS, with both standard static output and an optional single-file HTML bundle (`vite-plugin-singlefile`) for zero-install offline sharing.

## Considered Options

- **Vanilla TypeScript without a UI framework**: Smaller bundle, but tedious to maintain complex multi-page queue state, interactive drag-crop overlays, and reactive previews.
- **Vue 3 + Vite**: Viable alternative; React + TypeScript was chosen for broad ecosystem compatibility with canvas/worker tooling and shared component patterns across future tools.

## Consequences

- Shared core packages must remain framework-agnostic TypeScript so future non-Web targets (such as WeChat Mini Program) can import them directly.
- Every tool must verify its `build:singlefile` bundle works offline when opened directly via `file://`, including inline Blob workers for PDF parsing and image processing.
