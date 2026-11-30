# Ground Zero v4

The building, drawn in white line on cyanotype blueprint, one floor per Season 01 episode. Only Episode 01's floor is real (concrete and red-oxide steel); everything above it is still a drawing. The follow-up is an inspection report with stamped results.

- `site/index.html`: copy, layout, paper texture, inspection report. Acts are pinned by the scroll-craft engine (`scrollcraft.js`, unedited).
- `site/app.js`: Lenis smooth scrolling, the chapter rail, and the three.js scene. Story time `s` (0 to 5) is the sum of each act's `--sc-p`, damped; keyframes `K` set the camera per act.
- `site/vendor/`: three.js r187, RoomEnvironment, Lenis 1.3.29 (renamed `.js` so any static server sends the right MIME type). Import map, no build step.
- Fonts: Big Shoulders Stencil (display), Archivo (text), JetBrains Mono (drawing annotations).

Run: `node <scroll-craft>/scripts/serve.mjs --root site --port 4700`
Checks (server running): `node shot.mjs 1440 900 lab/d 0 0.3 0.6` · `node probe.mjs 1440 900` (frame timing while wheel-scrolling) · `node rail.mjs` (chapter jumps) · `node trace.mjs` (Chrome trace of any stall) · `node rm.mjs` (reduced motion).

Performance notes, learned the hard way:
- Elements that fade in mid-scroll start at opacity 0.001, not 0. Chrome skips painting opacity-0 layers and then paints them all at once on first show (a ~100-200ms GPU stall).
- No SVG turbulence filters for texture: the grain and stamp masks are small canvas bitmaps made at load.
- Every 3D object is in the scene from the first frame, hidden by clipping planes, and all shaders are compiled at load.
