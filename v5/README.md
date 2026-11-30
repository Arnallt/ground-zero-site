# Ground Zero v5

An overhead desk. As you scroll, a cel-shaded hand writes, draws and erases the page, flipping its pencil to rub out each sheet before the next. The look borrows from comic print: two-tone shading, halftone dots in shadows, ink outlines, colour misregistration (stronger at the edges and when you scroll fast), and characters animated "on twos" (12 drawings a second) while the camera stays smooth.

- `site/index.html`: chrome (wordmark, Watch button, chapter tabs, closing button) and the full copy as real text for screen readers, search and the no-WebGL page.
- `site/app.js`: everything else.
  - `layout()` is the page script: every word, box, arrow and erase is an op with a weight. Story time `P` is the sum of the weights, and scroll position maps to `P`, so scrolling back un-writes.
  - `drawInk(P)` redraws the sheet's canvas. Erasing uses destination-out at 95.5%, which leaves a faint ghost like a real eraser.
  - `tipAt(P)` gives the pencil contact point. The hand is posed from it, with its arm swung towards a shoulder off the bottom-right edge.
  - Shadows are the same meshes flattened along the light and drawn as halftone dots.
- Fonts: Shantell Sans (variable, 300 to 800). Vendor: three.js r187, Lenis 1.3.
- Edit the copy in `layout()` and the matching `sr-only` text in `index.html` together.

Run: any static server on `site/`, e.g. `node <scroll-craft>/scripts/serve.mjs --root site --port 4800`.
Checks (server running): `node shot.mjs 1440 900 lab/d 0 0.3 0.6 1`, `node probe.mjs 1440 900` (frame timing while wheel-scrolling), `node lab/rail.mjs` (chapter jumps and reduced motion).
