"""blender -b --python render.py -- <A..E> <land|port> <width> <samples> <outdir> [all | 0,10,20 | 5-60]"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import shots
name, ori, w, spp, out, sel = (sys.argv[sys.argv.index('--') + 1:] + ['all'])[:6]
port, w = ori == 'port', int(w)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='cycles')
setup(w, round(w * (16 / 9 if port else 9 / 16) / 2) * 2, int(spp))
n, state = getattr(shots, name)(port)
F = range(n + 1) if sel == 'all' else range(int(sel.split('-')[0]), int(sel.split('-')[1]) + 1) if '-' in sel else [int(x) for x in sel.split(',')]
os.makedirs(out, exist_ok=True); s = bpy.context.scene; anchors = []
for f in F:
    p = f'{out}/{f:04d}.jpg'; state(f); bpy.context.view_layer.update()
    if hasattr(state, 'anchors'): anchors.append(state.anchors(f))
    if sel == 'all' and os.path.exists(p): continue          # resumes an interrupted render
    t = time.time(); s.render.filepath = p; bpy.ops.render.render(write_still=True); print('FRAME', name, ori, f, n, f'{time.time() - t:.1f}s', flush=True)
if anchors and sel == 'all': json.dump(anchors, open(f'{out}/anchors.json', 'w'), separators=(',', ':'))
