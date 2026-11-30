# Ground Zero v6

An architect's folio on a painted walnut desk. As you scroll, a hand rules guide lines, letters headings, draws studies and elevations in sepia ink and red chalk, then turns its pencil round to erase each sheet before the next. The desk, hand and props are painted: brushwork in the shading, then an oil-paint (Kuwahara) pass, window light falling into a warm dark, a varnish tone and a canvas weave. The paper stays sharp so the copy reads.

- `site/index.html`: chrome (wordmark, Watch button, chapter tabs, closing button) and the full copy as real text for screen readers, search and the no-WebGL page.
- `site/app.js`: everything else.
  - `layout()` is the page script: every word, guide line, dimension, arc, erase is an op with a weight. Story time `P` is the sum of the weights, and scroll maps to `P`, so scrolling back un-writes.
  - `drawInk(P)` redraws the sheet's canvas at 30fps. Erasing uses destination-out at 98.5%, leaving a faint ghost.
  - The paper, its ink and paper-like props (the note, the phone screen) write alpha 0 into the frame; the post pass paints only where alpha is 1.
  - Shadows are the meshes flattened along the light, stencilled so overlaps darken once.
- Fonts: Bodoni Moda (display, black) and Cormorant Garamond (text and italic notes), self-hosted latin subsets. Vendor: three.js r187, Lenis 1.3.
- Edit the copy in `layout()` and the matching `sr-only` text in `index.html` together.

Run: any static server on `site/`, e.g. `node <scroll-craft>/scripts/serve.mjs --root site --port 4900`.
Checks (server running): `node shot.mjs 1440 900 lab/d 0 0.3 0.6 1`, `node probe.mjs 1440 900` (frame timing while wheel-scrolling), `node lab/rail.mjs` (chapter jumps and reduced motion).
