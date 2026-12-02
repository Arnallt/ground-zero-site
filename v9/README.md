# Ground Zero v9

v4 and v8 mixed. v8's blueprint reveal is the opening. The episodes are on one huge blueprint roll that unrolls as you scroll: EP01's sheet stands up as a real floor, the other ten rise as linework (v4), then they stack on EP01 as the tower. The follow-up is v4's stamped report over v8's load test.

- `film/sheets.mjs`: draws the eleven printed sheets (`film/sheets/`). `film/unroll.py`: shot F (the roll) and shot G (dawn, one floor real), built on `../v8/film`. `film/encode.sh`: same encode as v8. B is v8's RITON drop with the real logo (`unroll.py`); A and D are v8's films, unchanged.
- `site/`: the page. `LAST` and `START` in `app.js` must match `unroll.py`.

Render: `blender -b --python film/unroll.py -- F land 1920 80 out/F-land` (F and G, `land` 1920/80 and `port` 960/64), then `bash film/encode.sh out`. About 30 minutes on an RTX 4060 Laptop.
Run: `python -m http.server 5200` in `site/`. Checks: `node check.mjs`, `node probe.mjs 1440 900` (needs `npm i playwright-core`).
