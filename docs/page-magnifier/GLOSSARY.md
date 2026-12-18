# Page Magnifier

Analyzes document scans, exam papers, and sheet music, then splits, enlarges, and enhances them into legible, print-ready sheets with consistent scale across pages.

## Language

**Page Queue**:
The ordered collection of **Source Page** items currently loaded in the workspace, supporting batch parameter application, per-page fine-tuning, and combined sequential export.
_Avoid_: File list, batch, session

**Source Page**:
A single original page image to be processed, coming either from a standalone image file or extracted from a multi-page PDF.
_Avoid_: Raw image, input file, document

**Content Bounds**:
The effective rectangular region of a **Source Page** that holds actual text or notation after removing scanner dark borders, excess whitespace, or manually excluded watermarks.
_Avoid_: Crop box, bounding box, active area

**Split Axis**:
The direction along which **Content Bounds** are divided into multiple pages: horizontal cuts stack portrait pages top-to-bottom, while vertical cuts divide wide two-column spreads left-to-right.
_Avoid_: Cut direction, split orientation

**Whitespace Seam**:
The lowest-ink valley found within a flexible search window along the **Split Axis** so a cut avoids slicing through text lines or musical staves.
_Avoid_: Cut line, gap, break point

**Overlap Band**:
A small strip of duplicated content retained on both sides of a split boundary when no clean **Whitespace Seam** exists, preventing characters or graphics from being clipped.
_Avoid_: Padding, bleed, duplicate margin

**Split Plan**:
The complete layout blueprint computed for a **Source Page**, specifying the target paper size, **Optimal Orientation**, **Split Axis**, **Whitespace Seam** positions, **Overlap Band** allowances, and **Uniform Scale**.
_Avoid_: Layout config, split result, settings

**Output Sheet**:
A final print-ready or exportable page composed to a target paper size, **Print Margin**, and **Uniform Scale**.
_Avoid_: Export page, canvas, slice

**Uniform Scale**:
The single magnification factor shared across every **Output Sheet** produced from the same **Source Page**, guaranteeing identical font and note sizes even when slice heights differ.
_Avoid_: Zoom level, fit ratio, page scale

**Optimal Orientation**:
The paper orientation (portrait or landscape) automatically chosen to maximize the **Uniform Scale** of split slices on the target paper size.
_Avoid_: Landscape mode, page rotation

**Print Margin**:
The physical safe whitespace reserved around all four edges of an **Output Sheet** to prevent home printers from clipping edge content.
_Avoid_: Padding, border, whitespace

**Enhancement Preset**:
A deterministic readability processing profile applied to a **Source Page**, consisting of Clear Color (background whitening with color preservation), Monochrome Ink Boost (high-contrast grayscale darkening for notation and fine print), or Keep Original.
_Avoid_: Filter, effect, style
