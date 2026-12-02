"""v9's two new shots, F (the blueprint unrolls) and G (dawn, one floor real), built from v8's kit and rendered by v8's render.py.
blender -b --python unroll.py -- <F|G> <land|port> <width> <samples> <outdir> [all | 0,10,20 | 5-60]"""
import sys, os
ME = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/'); V8 = ME + '/../../v8/film'; sys.path.insert(0, V8)
import numpy as np, shots
from kit import *
from shots import FH, TX, TY, NF, ghost_floor, build_tower, studio_floor, sheet, concrete, ink_, tower_crane, city, starters

PW, PL, CX = 24., 19., 7.                                    # sheet width, length, and where its plan is centred along it (sheets.mjs)
LEAD, STEP, HOLD, MOVE = 14, 20, 14, 13                      # frames: before the roll goes, per sheet, extra on EP01, rolling within a step
def start(k): return LEAD + k * STEP + (HOLD if k else 0)
BACK = start(NF); END = BACK + 64                            # the drawn floors fly back and stack on EP01

def roll_paper(k):
    """Cyanotype with sheet k printed on its inner face, pale on the back."""
    m, n, l, b = new_mat(f'sheet{k}'); uv = n.new('ShaderNodeUVMap'); t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{ME}/sheets/{k:02d}.png'); t.image.colorspace_settings.name = 'Non-Color'; t.extension = 'CLIP'
    l.new(uv.outputs[0], t.inputs[0]); rgb = n.new('ShaderNodeSeparateColor'); l.new(t.outputs[0], rgb.inputs[0])
    def noise(s, d):
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = d; l.new(uv.outputs[0], x.inputs['Vector']); return x.outputs[0]
    def mix(f, a, c):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(f, x.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: l.new(v, x.inputs[i])
        return x.outputs[2]
    blue = mix(rng(n, l, noise(2.2, 8), .3, .75, 0, 1), (.011, .058, .185), (.028, .118, .315))
    face = mix(rgb.outputs[1], mix(rgb.outputs[0], blue, (.80, .87, .95)), (.95, .20, .02))
    back = mix(rng(n, l, noise(3., 7), .3, .7, 0, 1), (.52, .52, .50), (.68, .67, .63)); g = n.new('ShaderNodeNewGeometry')
    back = mix(scaled_f(n, l, rgb.outputs[0], .2), back, (.05, .16, .36))                      # the print shows through a little
    l.new(mix(g.outputs['Backfacing'], face, back), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .82
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .18; bp.inputs['Distance'].default_value = .04; l.new(noise(60., 5), bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m
def scaled_f(n, l, src, k):
    x = n.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = k; l.new(src, x.inputs[0]); return x.outputs[0]
def joints(m, step=12., w=.07):
    """Saw-cut joints across a floor slab."""
    n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], sp.inputs[0])
    def op(kind, a, c=None):
        x = n.new('ShaderNodeMath'); x.operation = kind
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    g = op('MAXIMUM', *[op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', op('FRACT', op('ADD', op('DIVIDE', sp.outputs[a], step), 100.3)), .5)), w / step) for a in (0, 1)])
    l.new(scaled(n, l, b.inputs['Base Color'].links[0].from_socket, op('SUBTRACT', 1, op('MULTIPLY', g, .7))), b.inputs['Base Color'])
class Roll:
    """A long sheet: flat up to X, an Archimedean spiral on a steel core beyond it."""
    def __init__(self, T=.022, r0=.45, ds=.1, rows=13):
        self.T, self.r0, self.L = T, r0, NF * PL + 4.; self.s = np.linspace(0, self.L, int(self.L / ds) + 1); self.y = np.linspace(-PW / 2, PW / 2, rows); ns = len(self.s)
        faces = [(i * rows + j, (i + 1) * rows + j, (i + 1) * rows + j + 1, i * rows + j + 1) for i in range(ns - 1) for j in range(rows - 1)]
        me = bpy.data.meshes.new('roll'); me.from_pydata([(0, 0, 0)] * (ns * rows), [], faces); u = me.uv_layers.new()
        pan = np.minimum(((self.s[:-1] + self.s[1:]) / 2 // PL).astype(int), NF - 1); uv = np.zeros((len(faces), 4, 2))
        for i in range(ns - 1):
            for j in range(rows - 1):
                for c, (a, d) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[i * (rows - 1) + j, c] = (self.y[j + d] / PW + .5, 1 - (self.s[i + a] - pan[i] * PL) / PL)
        u.data.foreach_set('uv', uv.ravel().astype(np.float32))
        for k in range(NF): me.materials.append(roll_paper(k))
        me.polygons.foreach_set('material_index', np.repeat(pan, rows - 1).astype(np.int32)); me.polygons.foreach_set('use_smooth', [True] * len(faces)); self.o = obj('roll', me)
        steel = tex_mat('core', 'metal_plate_02', 2., .3, 1.1, .02, (.3, .6), .7); bm = bmesh.new(); rod(bm, (0, -PW / 2 - 1.5, 0), (0, PW / 2 + 1.5, 0), r0 * .94, 40)
        for sg in (-1, 1): rod(bm, (0, sg * (PW / 2 + 1.1), 0), (0, sg * (PW / 2 + 1.5), 0), r0 * 1.25, 40, 1)
        self.core = obj('core', bm, [steel, paint('cap', (.80, .17, .015), .5)], bevel=.02)
    def at(self, X):
        s, y = self.s, self.y; u = np.maximum(0, s - X); R = math.sqrt(self.r0 ** 2 + max(0, self.L - X) * self.T / math.pi)
        rho = np.sqrt(np.maximum(self.r0 ** 2, R * R - u * self.T / math.pi)); phi = (R - rho) * math.tau / self.T
        x = np.where(u > 0, X + rho * np.sin(phi), s); z = np.where(u > 0, R - rho * np.cos(phi) + .02, .02)
        # flat paper is never quite flat: soft waves, edges lifting, fading to nothing at the roll
        near = np.clip((X - s) / 3., 0, 1)[:, None]; w = (.05 * (1 + np.sin(s * .9)[:, None] * np.cos(y * .45 + 1)[None]) + .22 * np.abs(y / PW * 2)[None] ** 9 * (1.2 + np.sin(s * .55)[:, None])) * near
        co = np.empty((len(s), len(y), 3)); co[..., 0] = x[:, None]; co[..., 1] = y[None]; co[..., 2] = z[:, None] + w
        self.o.data.vertices.foreach_set('co', co.ravel().astype(np.float32)); self.o.data.update(); self.core.location = (X, 0, R + .02); self.core.rotation_euler = (0, X / R, 0)
def group(make):
    """Run make() and hang everything it added on one empty, so it moves as a piece."""
    before = set(bpy.data.objects); make(); new = [o for o in bpy.data.objects if o not in before]; e = bpy.data.objects.new('g', None); bpy.context.scene.collection.objects.link(e)
    for o in new:
        if o.parent is None: o.parent = e
    return e
def wires(mat, k, r=.034):
    """A floor as linework: frame, columns, beams and bracing."""
    bm = bmesh.new(); X, Y = TX / 2, TY / 2
    for z in (0., FH - .35, FH):
        for a, b in shots.frame_rect(X, Y): rod(bm, (*a, z), (*b, z), r, 6)
    for x in (-X, 0, X):
        for y in (-Y, Y): rod(bm, (x, y, 0), (x, y, FH), r, 6)
    for a, b in (((0, -Y), (0, Y)), ((-X, 0), (X, 0)), ((-X / 2, -Y), (-X / 2, Y)), ((X / 2, -Y), (X / 2, Y))): rod(bm, (*a, FH), (*b, FH), r * .6, 5)
    e = -1 if k % 2 else 1
    for y, x0, x1 in ((-Y, 0 if e > 0 else -X, X if e > 0 else 0), (Y, -X if e > 0 else 0, 0 if e > 0 else X)): rod(bm, (x0, y, 0), (x1, y, FH), r * .6, 5); rod(bm, (x1, y, 0), (x0, y, FH), r * .6, 5)
    return obj('wire', bm, mat)
def sweep(t): return t * t * (3 - 2 * t)

def F(port):
    cam = Cam(); SEA = (.012, .046, .125); roll = Roll(); floor = tex_mat('slab', 'hangar_concrete_floor', 11., .2, 1.25, .05, (.3, .75)); tint(floor, (.74, .92, 1.16)); joints(floor)
    sheet(1500, None, haze(floor, 34, 165, SEA), -.02)
    def real():
        floors, *_ = build_tower(400, 2000, SEA)
        for o, *_ in floors[1:]:
            for c in [*o.children_recursive, o]: bpy.data.objects.remove(c)
        studio_floor(4.)
    ep1 = group(real); ep1.rotation_euler = (0, 0, math.radians(90))
    line = haze(glow('wire', (.86, .93, 1.), 1.7), 60, 420, SEA); W = [wires(line, k) for k in range(1, NF)]
    for o in W: o.rotation_euler = (0, 0, math.radians(90))
    red = paint('wt', (.30, .052, .026), .5, .3, .35); orange = paint('wo', (.80, .17, .015), .5); grey = concrete(3, .8); wt, chips = [], []
    for k in range(NF):
        for i, sg in enumerate((-1, 1)):
            bm = bmesh.new(); ibeam(bm, (-1.5, 0, .45), (1.5, 0, .45), .9, .85, .09)
            for e in (-1.5, 1.5): box(bm, (e, 0, .45), (.05, .88, .92), 1)
            o = obj('wt', bm, [red, orange], (k * PL + 1.9, sg * 11.1, 0), bevel=.012); h = start(k) + 13 + i * 2; wt.append((o, h))
            chips.append(Debris(12, [(k * PL + 1.9 + u, sg * 11.1 + v, .1) for u in (-1.5, 1.5) for v in (-.5, .5)], h, grey, (.02, .07), 2.4, 1.6, 40 + k * 2 + i))
    hits = [h for _, h in wt]
    world('kloofendal_48d_partly_cloudy_puresky', .34, 60, sky=SEA, horizon=[(.12, (.020, .075, .19)), (.6, (.005, .018, .055))])
    sun(62, 24, 5.2, (1., .83, .62), 1.2); d = 28.5 if port else 37.; shift = (0., -.02) if port else (-.15, 0.)
    def along(f):
        k = max([i for i in range(NF) if f >= start(i)], default=-1)
        return 0. if k < 0 else (k + sweep(span(f, start(k), start(k) + MOVE))) * PL
    # the camera backs away a little behind the roll, never quite stopping
    K = [(0, (-.5, 0., 1.6), d * .50, 104., 19. if port else 13., 30.), (LEAD, (1.5, 0., 1.4), d * .62, 103., 17., 30.), (start(0) + 18, (8.4, 0., 1.2), d * .96, 104., 34., 30.), (start(1) - 2, (8.2, 0., 1.6), d * .86, 101., 31., 30.)]
    for k in range(1, NF): K += [(start(k) + 11, (k * PL + 6.6, 0., 1.4), d, 100. - 18. * k / NF, 36. - (k % 2) * 4, 30.), (start(k) + 18, (k * PL + 8.6, 0., 1.4), d * .985, 99. - 18. * k / NF, 35. - (k % 2) * 4, 30.)]
    top = NF * FH * .5 + (2. if port else 1.2)
    K += [(BACK + 16, (NF * PL - 34., 0., 6.), d * 1.35, 84., 24., 28.), (BACK + 36, (70., 0., 16.), 66., 80., 14., 28.), (BACK + 56, (CX, 0., top), 66. if port else 86., 74., 8., 28.), (END, (CX, 0., top), 62. if port else 82., 70., 7., 28.)]
    def state(f):
        roll.at(along(f)); up = smooth(span(f, start(0) + 8, start(1) - 4)); ep1.location = (CX, 0, (FH + 1.6) * (up - 1) + .40 * up); hid = up <= 0
        for o in ep1.children_recursive: o.hide_render = hid
        for k, o in enumerate(W, 1):
            g = span(f, start(k) + 8, start(k) + 18); o.hide_render = g <= 0; o.scale.z = max(.002, 1 - (1 - g) ** 3)
            t = sweep(span(f, BACK + 2 + k * 2, BACK + 30 + k * 2)); o.location = (k * PL + CX + (CX - k * PL - CX) * t, 0, .08 + t * (k * FH + .32) + math.sin(t * math.pi) * (9 + k) )
        for o, h in wt: o.hide_render = f < h - 9; o.location.z = .06 + (9. * (1 - span(f, h - 9, h) ** 1.9) if f < h else .06 * math.exp(-(f - h) / 2.) * abs(math.sin((f - h) * 1.2)))
        for c in chips: c.at(f)
        cam.orbit(*flow(f, K), shift, thud(f, hits, .07, 2.2), f)
    return END, state

def G(port):
    """v8's dawn, but only Episode 01 is built; the rest of the tower is still linework."""
    built = {}; orig = shots.build_tower
    def tower(a, c, fog):
        r = orig(a, c, fog); built['f'] = r[0]; built['fog'] = fog; return r
    shots.build_tower = tower; end, state = shots.E(port); shots.build_tower = orig
    for o, *_ in built['f'][1:]:
        for c in [*o.children_recursive, o]: c.hide_render = True
    line = haze(glow('wire', (.80, .90, 1.), 1.5), 120, 620, built['fog'])
    for k in range(1, NF): wires(line, k, .032).location.z = k * FH
    return end, state

# RITON's logo, traced from the supplied file: 1600 x 350, y down. Each letter is a list of outlines (the O's second is its hole).
def rr(x0, y0, x1, y1, r, n=10):
    P = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)): P += [(cx + r * math.copysign(abs(math.cos(t)) ** .8, math.cos(t)), cy + r * math.copysign(abs(math.sin(t)) ** .8, math.sin(t))) for t in (math.radians(a + k * 90 / n) for k in range(n + 1))]
    return P
LOGO = [[[(2, 2), (268, 2), (335, 115), (267, 233), (334, 349), (201, 347), (135, 233), (203, 115), (69, 115)], [(69, 117), (135, 232), (3, 232)]], [[(425, 39), (494, 39), (494, 301), (425, 301)]],
        [[(551, 39), (855, 39), (855, 102), (738, 102), (738, 301), (669, 301), (669, 102), (552, 102)]], [rr(896, 39, 1230, 301, 72), rr(966, 100, 1161, 245, 26)],
        [[(1288, 39), (1377, 39), (1529, 219), (1529, 39), (1598, 39), (1598, 301), (1508, 301), (1358, 122), (1358, 301), (1288, 301)]]]
def riton(text, face, width, gap=0., depth=1., bevel=.05):
    """Stands in for kit.glyphs: same return, RITON's own letterforms."""
    k = width / 1598; out = []
    for polys in LOGO:
        x0 = min(x for p in polys for x, _ in p); x1 = max(x for p in polys for x, _ in p)
        def mesh(ext, bev):
            c = bpy.data.curves.new('r', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH' if ext else 'FRONT'; c.extrude = ext; c.bevel_depth = bev; c.offset = -bev
            for p in polys:
                sp = c.splines.new('POLY'); sp.points.add(len(p) - 1); sp.use_cyclic_u = True
                for q, (x, y) in zip(sp.points, p): q.co = ((x - x0) * k, (349 - y) * k, 0, 1)
            return to_mesh(c)
        out.append((mesh(depth / 2, bevel), mesh(0, 0), x0 * k, (x1 - x0) * k))
    return out, 347 * k
def B(port):
    """v8's drop, with RITON's real logo in its own teal."""
    shots.glyphs = riton; orig = shots.tint; shots.tint = lambda m, col: orig(m, (.002, .84, 1.75))
    END = [(92, (0., 0., .3), 18.5 if port else 16.4, 5., 64., 24. if port else 20.), (120, (0., .5 if port else .2, .5), 19. if port else 17., 9., 50., 24. if port else 20.)]   # stays high enough to read the logo
    shots.flow = lambda f, K: flow(f, K[:3] + END); r = shots.B8(port); shots.tint = orig; return r

if __name__ == '__main__':
    shots.F, shots.G, shots.B8, shots.B = F, G, shots.B, B
    src = V8 + '/render.py'; exec(compile(open(src, encoding='utf8').read(), src, 'exec'), {'__name__': '__main__', '__file__': src})
