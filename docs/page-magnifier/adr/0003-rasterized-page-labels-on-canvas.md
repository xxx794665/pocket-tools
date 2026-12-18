# Rasterize page number labels directly onto Output Sheet images

Optional page indicators (e.g., `1 / 2` or `第 1 页 / 共 2 页`) are drawn directly onto the rendered **Output Sheet** canvas using local system fonts rather than embedded as PDF vector text. Embedding a CJK font into `pdf-lib` would add 5–10 MB to the offline single-file HTML distribution and introduce rendering discrepancies between PNG exports, PDF exports, and browser printing.

## Considered Options

- **Embed a CJK font subset in `pdf-lib`**: Keeps page numbers as selectable vector text in PDFs, but bloats offline distribution and requires separate label drawing code for PNG export and direct print.

## Consequences

- PNG exports, multi-page PDF exports, and direct browser prints remain 100% visually identical with zero bundled font weight.
- Page numbers inside exported PDFs are non-selectable pixels, which is acceptable for a print/reading magnifier tool.
