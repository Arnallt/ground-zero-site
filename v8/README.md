# Ground Zero v8

One construction site, told as five path-traced shots that scroll moves through. A blueprint stands up as concrete, RITON lands at the bottom of the shaft, a crane drops in a floor per episode, the advice goes under a press, and the site is seen at dawn. Each shot is lowered over the last like a slab.

- `film/`: the Blender 5.2 scenes. `kit.py` (materials, steel sections, camera), `shots.py` (the five shots), `render.py` (one shot, resumable), `encode.sh` (grade, short-GOP H.264 for scrubbing, stills). Each frame is a pure function of its number; there are no keyframes or simulations.
- `site/index.html`: copy and styles. `site/app.js`: scroll to film frame, beats, level marks. No libraries, no WebGL, no build step.
- Last frame numbers (`LAST`) and floor landing frames (`HIT`) in `app.js` must match `shots.py`.
- Phones and portrait tablets get a 4:5 film with the copy in a title block. Reduced motion and no-script get stills or plain text.

Render: `blender -b --python film/render.py -- A land 1920 80 out/A-land` for A to E, `land` (1920) and `port` (960, 64 samples), then `bash film/encode.sh out`. About two hours on an RTX 4060 Laptop.
Run: `python -m http.server 5100` in `site/`. Checks: `node check.mjs`, `node probe.mjs 1440 900`.
Textures, models and lighting: Poly Haven (CC0). Font: Mona Sans (OFL).
