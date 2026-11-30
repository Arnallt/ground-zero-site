# Ground Zero v7

Cutouts from real paintings on flat colour. Each chapter is a pinned sheet and the next one slides over it: Caravaggio's Saint Jerome rules the line under the title, Massys' moneylenders sit in front of RITON, Bruegel's Tower of Babel gains a floor per episode, Doubting Thomas points at each result, and Leonardo's Saint John points at the Watch button.

- `site/index.html`: copy, layout, styles. `site/app.js`: scroll scrubbing (paused Web Animations, transform/opacity/clip-path only). No libraries, no WebGL, no build step.
- Scroll timing lives in the `scrub(chapter, element, from, to, keyframes)` calls, in screens: 0 = the sheet starts entering, 1 = pinned. Chapter lengths are `--scrub` in the CSS; `LAND` sets where chapter jumps stop.
- `site/img/`: cutouts, full and half size. Public-domain scans from Wikimedia Commons.
- `tools/segment.py` (SAM masks) then `tools/cut.py <src> <out>` (hand-corrected scissor edges, WebP). Needs ultralytics, opencv and pillow, plus the source scans.
- The quill tip sits at 34.9% down Jerome's picture and the finger at 53.2% down Thomas'; if you re-crop either, update `.651` and `.468` in the CSS.
- Font: Mona Sans variable.

Run: `python -m http.server 5000` in `site/`.
Checks (server running): `node check.mjs`, `node probe.mjs 1440 900` (frame timing while wheel-scrolling), `node shot.mjs 1440 900 lab/d 0 0.5 1`.
