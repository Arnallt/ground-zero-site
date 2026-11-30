# Ground Zero v3

One idea: the show's acrylic building blocks, rendered live in WebGL. Giant type sits behind them and is refracted through the acrylic. Scroll builds the Season 01 sculpture one block per episode (EP01 is the fluorescent orange block because it is out; the rest are clear; the finale is frosted).

- `site/index.html`: page copy and layout. Scroll timing comes from the scroll-craft engine (`scrollcraft.js`, unedited).
- `site/app.js`: the three.js scene. Story time `s` (0 to 4) is the sum of each act's `--sc-p`; the keyframes `K` set camera distance, sculpture position, rotation and ground colour per act.
- `site/vendor/`: three.js r187 (core, RoomEnvironment, RoundedBoxGeometry), served through an import map. No build step.
- Font: Mona Sans variable (width 75 to 125, weight 200 to 900).

Run: any static server on `site/`, e.g. `node <scroll-craft>/scripts/serve.mjs --root site --port 4600`.
Screenshots: `node shot.mjs 1440 900 lab/d 0 0.3 0.6 0.98` (needs the server running).
