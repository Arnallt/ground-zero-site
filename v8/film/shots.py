"""The five shots. Each builds its scene and returns (last frame, state(f)). Run through render.py."""
from kit import *

def concrete(size=5., val=1.05): return cast(tex_mat('concrete', 'concrete_wall_008', size, .22, val, .09))
def ink_(): return paint('ink', (.78, .86, .95), .9, 0, .12)
def sheet(size, hole, mat, z=0.):
    """The ground, with an optional hole in it, from 2D curve fill."""
    c = bpy.data.curves.new('g', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    for pts in [[(-size, -size), (size, -size), (size, size), (-size, size)]] + ([hole] if hole else []):
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, pts): p.co = (*q, 0, 1)
    return obj('ground', to_mesh(c), mat, (0, 0, z))
def walls(loop, z0, z1, mat):
    bm = bmesh.new(); lo = [bm.verts.new((*p, z0)) for p in loop]; hi = [bm.verts.new((*p, z1)) for p in loop]
    for i in range(len(loop)): j = (i + 1) % len(loop); bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return obj('shaft', bm, mat)
def city():
    """GROUND / ZERO as plan blocks, both rows 64 m wide. [(solid, flat, x, y, w, cap, height)] centred on the origin."""
    W, street, out = 64., 5., []
    a, ca = glyphs('GROUND', 'mona75', W, .035, 16, .09); b, cb = glyphs('ZERO', 'mona125', W, .035, 16, .09)
    tot = ca + cb + street; H = [9, 12.5, 7, 14, 10, 12, 8, 15, 10.5, 6.5]
    for i, (s, f, x, w) in enumerate(a + b): out.append((s, f, x - W / 2, tot / 2 - ca if i < 6 else -tot / 2, w, ca if i < 6 else cb, H[i]))
    return out
def starters(flat, h, mat):
    """Rebar left standing out of the top of a poured wall, set in from its edge."""
    bm, R = bmesh.new(), random.Random(len(flat.vertices)); acc = 0
    ins = bmesh.new(); ins.from_mesh(flat); bmesh.ops.remove_doubles(ins, verts=ins.verts, dist=1e-4)
    rim = [e for e in ins.edges if len(e.link_faces) == 1]; mid = {}
    for e in rim:
        a, b = e.verts; c = e.link_faces[0].calc_center_median(); d = (b.co - a.co); L = d.length
        if L < 1e-4: continue
        nrm = Vector((-d.y, d.x, 0)).normalized()
        if nrm.dot(c - a.co) < 0: nrm = -nrm
        t = .4 - acc
        while t < L:
            p = a.co + d * (t / L) + nrm * .42; z = h + .85 + R.uniform(-.12, .12); q = p + Vector((R.uniform(-.04, .04), R.uniform(-.04, .04), 0)); rod(bm, (p.x, p.y, h - .2), (q.x, q.y, z), .028, 5); t += .85
        acc = L - (t - .85)
    ins.free(); return obj('rebar', bm, mat)
def counter(letter):
    """Inner loop of an O, in world coordinates."""
    nx = {}; r = lambda p: (round(p[0], 3), round(p[1], 3))
    for a, b in edges_of(letter[1]): nx.setdefault(r(a), []).append(r(b)); nx.setdefault(r(b), []).append(r(a))
    loops, seen = [], set()
    for v in nx:
        if v in seen: continue
        loop, cur = [], v
        while cur is not None:
            seen.add(cur); loop.append(cur); cur = next((x for x in nx[cur] if x not in seen), None)
        loops.append(loop)
    ring = min(loops, key=lambda p: max(q[0] for q in p) - min(q[0] for q in p))
    return [(x + letter[2], y + letter[3]) for x, y in ring]
def tower_crane(h, jib, mat, az=0., loc=(0, 0, 0)):
    bm = bmesh.new()
    def lattice(p0, d, n, step, w, u, v, r=.085):
        p0, d, u, v = map(Vector, (p0, d, u, v)); c = [u * sx * w / 2 + v * sy * w / 2 for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for q in c: rod(bm, p0 + q, p0 + q + d * step * n, r, 6)
        for i in range(n):
            for k in range(4):
                a, b = c[k], c[(k + 1) % 4]; P = p0 + d * step * i; Q = P + d * step
                rod(bm, P + (a if i % 2 else b), Q + (b if i % 2 else a), r * .5, 5); rod(bm, Q + a, Q + b, r * .5, 5)
    n = int(h / 1.8); top = n * 1.8; lattice((0, 0, 0), (0, 0, 1), n, 1.8, 1.7, (1, 0, 0), (0, 1, 0))
    box(bm, (0, 0, top + .5), (2.6, 2.6, 1)); box(bm, (1.7, -1.3, top + 1.6), (1.6, 1.5, 2.1))
    lattice((1, 0, top + 1.6), (1, 0, 0), int(jib / 1.6), 1.6, 1.3, (0, 1, 0), (0, 0, 1), .07); lattice((-1, 0, top + 1.6), (-1, 0, 0), 9, 1.6, 1.3, (0, 1, 0), (0, 0, 1), .07)
    lattice((0, 0, top + 1), (0, 0, 1), 4, 1.7, 1.2, (1, 0, 0), (0, 1, 0), .07)
    for x in (jib * .62, jib * .3, -14): rod(bm, (0, 0, top + 8.2), (x, 0, top + 2.3), .05, 6)
    box(bm, (-13.5, 0, top + .2), (2.6, 1.5, 3.2)); box(bm, (-11.2, 0, top + .4), (1.6, 1.5, 2.6)); box(bm, (0, 0, .5), (4.4, 4.4, 1))
    o = obj('crane', bm, mat, loc); o.rotation_euler = (0, 0, math.radians(az)); return o

# ---------------------------------------------------------------- A: the drawing stands up
def A(port):
    cam = Cam(); conc = haze(concrete(), 120, 520); ink = haze(ink_(), 120, 420); L = city(); hole = counter(L[-1])
    sheet(1500, hole, paper((110, 420))); walls(hole, -60, 0, concrete(5, .7)); sheet(30, None, paper(None), -59.9); rust = haze(paint('rust', (.16, .06, .025), .8, .2), 120, 520)
    cx = (min(p[0] for p in hole) + max(p[0] for p in hole)) / 2; cy = (min(p[1] for p in hole) + max(p[1] for p in hole)) / 2
    obs, marks = [], bmesh.new()
    for s, f, x, y, w, cap, h in L:
        obs.append(obj('L', s, conc, (x, y, -9))); starters(f, 8.05, rust).parent = obs[-1]; outline(f, .13, ink).location = (x, y, 0)
    # drafting: baselines that overrun, dimension chains, grid bubbles, the datum
    x0, x1, ya, yb, ca, cb = -32, 32, L[0][3], L[6][3], L[0][5], L[6][5]; top = ya + ca; th = .045; mm = lambda v: f'{v * 1000:,.0f}'.replace(',', ' ')
    for y in (top, ya, yb + cb, yb): flatline(marks, [(x0 - 9, y), (x1 + 3.5, y)], th)
    for row, y, sg in ((L[:6], top, 1), (L[6:], yb, -1)):
        yd = y + 4.2 * sg; flatline(marks, [(x0 - 1, yd), (x1 + 1, yd)], th)
        for l in row:
            for t in (l[2], l[2] + l[4]): flatline(marks, [(t, y + sg), (t, y + 5 * sg)], th * .8); flatline(marks, [(t - .55, yd - .55), (t + .55, yd + .55)], th * 1.7)
            label(mm(l[4]), (l[2] + l[4] / 2, yd + .5, .03), 1.25, ink, align='CENTER')
    for y0, y1 in ((ya, top), (yb, yb + cb)):
        flatline(marks, [(x0 - 5.5, y0 - 1), (x0 - 5.5, y1 + 1)], th)
        for y in (y0, y1): flatline(marks, [(x0 - 6.05, y - .55), (x0 - 4.95, y + .55)], th * 1.7)
        label(mm(y1 - y0), (x0 - 6, (y0 + y1) / 2, .03), 1.25, ink, 90, 'CENTER')
    flatline(marks, [(cx, yb - 12.5), (cx, top + 12)], th * .8); flatline(marks, [(x0 - 12, cy), (x1 + 12, cy)], th * .8)
    for p in ((cx, yb - 14.2), (x1 + 13.7, cy)):
        flatline(marks, [(p[0] + 1.7 * math.cos(t / 40 * math.tau), p[1] + 1.7 * math.sin(t / 40 * math.tau)) for t in range(41)], th * 1.4)
        label('0', (p[0], p[1] - .65, .03), 1.9, ink, align='CENTER')
    obj('marks', marks, ink)
    world('kloofendal_48d_partly_cloudy_puresky', .42, 40, horizon=[(.10, (.016, .062, .17)), (.6, (.004, .015, .05))])
    sun(118, 24, 5.2, (1., .84, .64), .5)
    p0 = ((0., -33., 0.), 173., 0., 90., 85.) if port else ((-14.5, -1., 0.), 252., 0., 90., 85.)   # plan view; copy sits left (landscape) or below (portrait)
    K = [(0, *p0), (16, *p0), (62, (6., -2., 3.), 120. if port else 92., 22., 46., 40.),
         (100, (6., -4., 4.), 78. if port else 58., 52., 17., 30. if port else 28.),
         (128, (cx - 2, cy, 5.), 42., 30., 34., 26.), (150, (cx, cy, 2.), 24., 8., 78., 24.), (172, (cx, cy, -20.), 24., 0., 90., 22.)]
    def state(f):
        for i, (o, l) in enumerate(zip(obs, L)):
            a = 14 + (i % 6) * 4 + (i // 6) * 6; t = span(f, a, a + 46); o.location.z = -8.95 + smooth(t) ** 1.15 * l[6]; o.hide_render = o.children[0].hide_render = t <= 0
        cam.orbit(*flow(f, K))
    return 172, state

# ---------------------------------------------------------------- B: RITON lands at the bottom of the shaft
def B(port):
    cam = Cam(); hw, hh, r = (9., 16., 3.) if port else (17., 13.5, 3.); ring = []
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for k in range(9): a = math.radians(a0 + k * 11.25); ring.append((sx * (hw - r) + r * math.cos(a), sy * (hh - r) + r * math.sin(a)))
    walls(ring, 0, 46, concrete(4.2, .9)); sheet(60, None, paper(None, 1.))
    ink = ink_(); W = 12.4 if port else 21.; steel = tex_mat('steel', 'metal_plate_02', 3.2, .3, 1.35, .04, (.3, .6), .2); tint(steel, (2.3, .36, .12))
    g, cap = glyphs('RITON', 'mona100', W, .05, 1.1, .05); y0 = -cap / 2; marks = bmesh.new()
    for y in (y0, y0 + cap): flatline(marks, [(-W / 2 - 1.2, y), (W / 2 + 1.2, y)], .016)
    for s, f, x, gw in g:
        for t in (x - W / 2, x + gw - W / 2): flatline(marks, [(t, y0 - 1), (t, y0 + cap + 1)], .012)
        outline(f, .04, ink).location = (x - W / 2, y0, 0)
    obj('marks', marks, ink); ob = [obj('R', s, steel, (x - W / 2, y0, 40)) for s, f, x, gw in g]; hits = [26 + i * 8 for i in range(5)]
    chips = [Debris(26, [(x - W / 2 + gw * u, y0 + cap * v, .05) for u in (0, .5, 1) for v in (0, .5, 1)], h, steel, (.015, .06), 2.6, 2.8, 5 + i) for i, (h, (s, f, x, gw)) in enumerate(zip(hits, g))]
    world('kloofendal_48d_partly_cloudy_puresky', .30); spot((15, 5, 44), (-1, 0, 0), 190000, (1., .84, .62), 40, .5); area((0, 0, 45), (0, 0, 0), (24, 18), 2600, (.5, .72, 1.)); air((0, 0, 22), (60, 60, 43.9), .004)
    o3 = (0., 0., 0.)
    K = [(0, o3, 44., -10., 90., 24.), (30, o3, 24. if port else 20., -4., 90., 22.), (66, o3, 20. if port else 17.5, 0., 87., 24.),
         (92, (0., .2, .3), 19. if port else 14.6, 8., 50., 22.), (120, (0., -.3, .9), 18. if port else 15.6, 13., 24., 20.)]
    def state(f):
        for o, h in zip(ob, hits):
            t = (h - f) / 24.; o.location.z = .55 + (16.7 * t * t if t > 0 else .10 * math.exp(-(f - h) / 2.) * abs(math.sin((f - h) * 1.1)))
            o.rotation_euler = (clamp(t * .22, 0, .4), clamp(t * -.16, -.4, 0), 0); o.hide_render = o.location.z > 60
        for c in chips: c.at(f)
        cam.orbit(*flow(f, K), shake=thud(f, hits, .16, 2.6), f=f)
    return 120, state

# ---------------------------------------------------------------- C: a floor per episode
FH, TX, TY, NF = 3.8, 15., 10., 11
def netting(a, c):
    """Debris mesh: half-transparent woven sheet."""
    m, n, l, b = new_mat('net'); b.inputs['Base Color'].default_value = (.06, .16, .34, 1); b.inputs['Roughness'].default_value = .9
    t = n.new('ShaderNodeBsdfTransparent'); tr = n.new('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (.10, .24, .46, 1); m1 = n.new('ShaderNodeMixShader'); m1.inputs[0].default_value = .5; l.new(b.outputs[0], m1.inputs[1]); l.new(tr.outputs[0], m1.inputs[2])
    m2 = n.new('ShaderNodeMixShader'); m2.inputs[0].default_value = .42; l.new(t.outputs[0], m2.inputs[1]); l.new(m1.outputs[0], m2.inputs[2]); l.new(m2.outputs[0], out_of(n).inputs[0]); return haze(m, a, c)
def floor_mesh(red, conc, orange, dark, k, net):
    bm = bmesh.new(); X, Y = TX / 2, TY / 2; z = FH - .48
    for x in (-X + .3, 0, X - .3):
        for y in (-Y + .3, Y - .3):
            ibeam(bm, (x, y, 0), (x, y, FH - .5), .42, .38, .05); box(bm, (x, y, .03), (.62, .58, .06)); box(bm, (x, y, FH - .52), (.56, .5, .05))
            for sx in (-.24, .24):
                for sy in (-.22, .22): rod(bm, (x + sx, y + sy, .05), (x + sx, y + sy, .14), .035, 6, 1)
    for y in (-Y + .3, 0, Y - .3): ibeam(bm, (-X, y, z), (X, y, z), .5, .26, .04)
    for x in (-X + .3, -X / 2, 0, X / 2, X - .3): ibeam(bm, (x, -Y, z), (x, Y, z), .44, .24, .04)
    if k:
        e = -1 if k % 2 else 1
        for a, b in (((-X + .3, Y - .3), (0, Y - .3)), ((-X + .3 if e < 0 else 0, -Y + .3), (0 if e < 0 else X - .3, -Y + .3))):
            rod(bm, (*a, .25), (*b, FH - .8), .07, 10); rod(bm, (*b, .25), (*a, FH - .8), .07, 10)
    o1 = obj('steel', bm, [red, dark]); sl = bmesh.new(); box(sl, (0, 0, FH - .12), (TX + .5, TY + .5, .24)); o2 = obj('slab', sl, conc, bevel=.02); rl = bmesh.new()
    for i in range(9):
        for y in (-Y, Y): x = -X + i * TX / 8; rod(rl, (x, y, FH), (x, y, FH + 1.05), .028, 6)
    for i in range(7):
        for x in (-X, X): y = -Y + i * TY / 6; rod(rl, (x, y, FH), (x, y, FH + 1.05), .028, 6)
    for zz in (FH + .55, FH + 1.05):
        for a, b in frame_rect(X, Y): rod(rl, (*a, zz), (*b, zz), .026, 6)
    o3 = obj('rail', rl, orange); o2.parent = o3.parent = o1; R = random.Random(k * 7 + 1)
    # loads left on the deck, deck ribs under it, and netting over some bays
    ld = bmesh.new()
    if k:
        for i in range(R.randint(2, 4)):
            x, y = R.uniform(-5.5, 5.5), R.uniform(-2.6, 2.6)
            if R.random() < .5:
                for j in range(5): ibeam(ld, (x - 2, y + j * .32, .16 + (j % 2) * .02), (x + 2, y + j * .32, .16 + (j % 2) * .02), .26, .24, .03)
            else:
                for j in range(R.randint(1, 3)): box(ld, (x, y, .16 + j * .62), (1.15, 1., .5), 1)
        nt = bmesh.new()
        for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            if R.random() < .3:
                g = 14; V = [[nt.verts.new((sx * (X / 2) + (i / g - .5) * (X - .5), sy * (Y + .22 + .07 * math.sin(i * 1.3 + k)), .15 + j / 6 * (FH - .5))) for i in range(g + 1)] for j in range(7)]
                for j in range(6):
                    for i in range(g): nt.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
        obj('net', nt, net).parent = o1
    for i in range(30): box(ld, (-X + .25 + i * .5, 0, FH - .27), (.22, TY, .07), 1)
    obj('load', ld, [red, conc]).parent = o1
    return o1, o2, o3
def ghost_floor(mat, k):
    bm = bmesh.new(); X, Y = TX / 2, TY / 2
    for z in (0., FH):
        for a, b in frame_rect(X, Y): rod(bm, (*a, z), (*b, z), .02, 5)
    for x in (-X, 0, X):
        for y in (-Y, Y): rod(bm, (x, y, 0), (x, y, FH), .016, 5)
    return obj('ghost', bm, mat, (0, 0, k * FH))
def studio_floor(k):
    """Episode 01 is the only finished floor: glazed, lit, two chairs and a desk."""
    bm = bmesh.new(); X, Y = TX / 2 - .05, TY / 2 - .05; z1 = FH - .78
    for y in (-Y, Y):
        for i in range(11): box(bm, (-X + i * X / 5, y, z1 / 2), (.09, .12, z1))
        for z in (.06, z1 * .72, z1 - .04): box(bm, (0, y, z), (2 * X, .12, .09))
    for x in (-X, X):
        for i in range(7): box(bm, (x, -Y + i * Y / 3, z1 / 2), (.12, .09, z1))
        for z in (.06, z1 * .72, z1 - .04): box(bm, (x, 0, z), (.12, 2 * Y, .09))
    obj('mull', bm, paint('mull', (.02, .02, .022), .4, .6))
    g, n, l, b = new_mat('glass'); t = n.new('ShaderNodeBsdfTransparent'); gl = n.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .04; fr = n.new('ShaderNodeFresnel'); ms = n.new('ShaderNodeMixShader')
    t.inputs[0].default_value = (.93, .96, .95, 1); l.new(fr.outputs[0], ms.inputs[0]); l.new(t.outputs[0], ms.inputs[1]); l.new(gl.outputs[0], ms.inputs[2]); l.new(ms.outputs[0], out_of(n).inputs[0])
    bm = bmesh.new()
    for y in (-Y, Y): box(bm, (0, y, z1 / 2), (2 * X, .012, z1))
    for x in (-X, X): box(bm, (x, 0, z1 / 2), (.012, 2 * Y, z1))
    obj('glass', bm, g); bm = bmesh.new(); box(bm, (0, 0, .02), (2 * X, 2 * Y, .04)); obj('fl', bm, paint('oak', (.26, .16, .09), .5))
    bm = bmesh.new(); box(bm, (0, 2.1, z1 / 2), (9.4, .16, z1)); obj('back', bm, paint('back', (.05, .12, .28), .85))
    for x, r in ((-1.75, 90), (1.75, -90)): prop('SchoolChair_01', (x, -1.6, .04), r, 1.15)
    prop('metal_office_desk', (0, -1.6, .04), 0, .85); tube = glow('tube', (1, .72, .42), 9); bm = bmesh.new()
    for x in (-4.5, -1.5, 1.5, 4.5):
        for y in (-2.2, 1.4): area((x, y, z1 - .25), (x, y, 0), (1.2, .5), 46 * k, (1., .68, .36)); box(bm, (x, y, z1 - .2), (1.2, .12, .06))
    obj('tubes', bm, tube)
def build_tower(a=140, c=420):
    red = haze(paint('red', (.30, .052, .026), .55, .25, .35), a, c); conc = haze(tex_mat('slab', 'concrete_wall_008', 3., .2, .66, .03), a, c); orange = haze(paint('orange', (.80, .17, .015), .5), a, c); dark = paint('dark', (.06, .06, .06), .4, .9)
    pad = bmesh.new(); box(pad, (0, 0, -.35), (TX + 3, TY + 3, .7)); obj('pad', pad, conc, bevel=.03)
    net = netting(a, c)
    return [floor_mesh(red, conc, orange, dark, k, net) for k in range(NF)], conc, orange, dark
def C(port):
    cam = Cam(); floors, conc, orange, dark = build_tower(900, 2000); line = glow('wire', (.42, .70, 1.), .9); ghosts = [ghost_floor(line, k) for k in range(NF)]
    sheet(1500, None, paper((45, 190), fogcol=(.008, .030, .080)), -.3); studio_floor(1.6)
    hb = bmesh.new(); box(hb, (0, 0, 6.2), (.7, .5, 1.1)); box(hb, (0, 0, 5.4), (.3, .3, .7))          # hook block and slings
    cb = bmesh.new()
    for x in (-.11, .11): rod(cb, (x, 0, 0), (x, 0, 1), .04)
    cable = obj('cable', cb, dark)
    for x in (-TX / 2 + .4, TX / 2 - .4):
        for y in (-TY / 2 + .4, TY / 2 - .4): rod(hb, (0, 0, 5.1), (x, y, 0), .04)
    hook = obj('hook', hb, dark); tower_crane(64, 36, orange, -41.2, (-16, 14, -.3))
    night = (.008, .030, .080); world('qwantani_dusk_1_puresky', .15, 200, sky=night, horizon=[(.2, (.007, .026, .075)), (.6, (.0015, .006, .02))])
    for x, y, tx, ty, z, e in ((-38, -26, -2, -2, 14, 120000), (34, -36, 3, -2, 26, 90000), (30, 34, 2, 2, 20, 150000)): spot((x, y, .6), (tx, ty, z), e, (1., .74, .44), 56, .5)
    sun(-120, 34, .55, (.40, .62, 1.), 2.); air((0, 0, 40), (160, 160, 90), .0005, aniso=.6)
    LEAD, STEP, END = 14, 18, 44; hits = [LEAD + 8 + k * STEP for k in range(1, NF)]; total = LEAD + 8 + NF * STEP + END
    dust = [Debris(16, [(sx * TX / 2 * u, -TY / 2, k * FH + .1) for u in (.2, .6, 1) for sx in (-1, 1)], h, conc, (.02, .07), 2.2, 1.8, 30 + k, floor=max(0, k * FH - 6)) for k, h in zip(range(1, NF), hits)]
    shift = (0., -.10) if port else (-.20, 0.)
    def state(f):
        u = clamp((f - LEAD) / (NF * STEP)); lvl = u * NF
        for k, (o, slab, rail) in enumerate(floors):
            vis = k == 0 or f >= hits[k - 1] - 15
            o.hide_render = not vis
            for c in o.children: c.hide_render = not vis
            rail.hide_render = not vis or (k < NF - 1 and f >= hits[k])     # the next floor replaces the guard rail
            if k:
                h = hits[k - 1]; drop = (1 - span(f, h - 15, h) ** 1.9) * 15 if f < h else .05 * math.exp(-(f - h) / 2.2) * abs(math.sin((f - h) * 1.2)); o.location.z = k * FH + drop
            ghosts[k].hide_render = k == 0 or f >= hits[k - 1]
        cur = next((k for k in range(1, NF) if f < hits[k - 1] + 4), None)
        hook.location.z = floors[cur][0].location.z + FH + max(0, f - hits[cur - 1]) * .5 if cur else NF * FH + (f - hits[-1]) * .9
        cable.location = (0, 0, hook.location.z + 6.6); cable.scale.z = max(.1, 64.5 - hook.location.z - 6.6); hook.location.z = min(hook.location.z, 56)
        for d in dust: d.at(f)
        end = smooth(span(f, total - END - 4, total - 4)); base = smooth(span(f, 0, LEAD + 10)); m = 1.45 if port else 1
        z = 2.6 + lvl * FH * .93; dist = (27 + lvl * .9 + (1 - base) * 12) * m
        cam.orbit((0, 0, z + (NF * FH * .52 - z) * end), dist + (88 * (1.35 if port else 1) - dist) * end, -24 + lvl * 8.2 + 12 * end, 9 + 3 * math.sin(u * 3.1) + 2 * end, 30, shift, thud(f, hits, .075, 2.4), f)
    # left edge of each floor's slab on screen, for the level marks drawn in HTML
    state.anchors = lambda f: [min(cam.px((x * TX / 2, y * TY / 2, (k + 1) * FH)) for x in (-1, 1) for y in (-1, 1)) for k in range(NF)]
    return total, state

# ---------------------------------------------------------------- D: the load test
def D(port):
    cam = Cam(); steel = tex_mat('frame', 'metal_plate_02', 2.2, .4, 1.25, .012, (.3, .65), .7); dark = paint('dark', (.035, .037, .04), .42, .85); chrome = paint('chrome', (.75, .76, .78), .14, 1., .08)
    conc = tex_mat('cyl', 'rough_concrete', 3.6, .15, .6, .012); blue = paint('blue', (.025, .10, .28), .4); sheet(60, None, tex_mat('fl', 'hangar_concrete_floor', 5., .4, 1., .02, (.12, .55)))
    GAP, CH, CR = 4.2, 2., .5; XS = [-GAP, 0, GAP]; TOP = 1.08 + CH
    fr = bmesh.new(); box(fr, (0, 0, .5), (GAP * 3 + 1.2, 2., 1.)); box(fr, (0, 0, 6.3), (GAP * 3 + 1.2, 1.7, 1.3))
    for x in (-1.5, -.5, .5, 1.5): ibeam(fr, (x * GAP, 0, 1), (x * GAP, 0, 5.7), 1.0, .62, .10, (0, 1, 0))
    for i in range(13):
        for z in (.2, .8, 5.95, 6.65): x = -GAP * 1.5 + i * GAP / 4 + .2; y = -1.0 if z < 2 else -.85; rod(fr, (x, y - .05, z), (x, y + .1, z), .055, 6, 1)
    obj('frame', fr, [steel, dark], bevel=.015); jk, pl, hs = bmesh.new(), bmesh.new(), bmesh.new()
    for x in XS:
        rod(jk, (x, 0, 4.6), (x, 0, 5.7), .72, 40); rod(pl, (x, 0, 1), (x, 0, 1.08), .8, 48); P = [(x + .5, -.45, 5.4), (x + 1., -.95, 5.2), (x + 1.15, -1., 4.6), (x + 1.2, -.9, 5.6), (x + 1.2, -.86, 6.4)]
        for a, b in zip(P, P[1:]): rod(hs, a, b, .05, 10)
    obj('jack', jk, blue, bevel=.02); obj('plat', pl, chrome, bevel=.01); obj('hose', hs, dark); rams, whole = [], []
    for x in XS:
        bm = bmesh.new(); rod(bm, (0, 0, .25), (0, 0, 3.), .42, 40); rod(bm, (0, 0, 0), (0, 0, .25), .78, 48, 1); rams.append(obj('ram', bm, [chrome, steel], (x, 0, 3.6), bevel=.01))
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=CR, radius2=CR, depth=CH); whole.append(obj('cyl', bm, conc, (x, 0, 1.08 + CH / 2), bevel=.012))
    # the third cylinder is pre-broken into Voronoi rubble, denser along the shear band it fails on
    R = random.Random(4); pts, shards = [], []
    while len(pts) < 120:
        a, r, z = R.uniform(0, math.tau), CR * math.sqrt(R.random()), R.uniform(-CH / 2, CH / 2); p = Vector((r * math.cos(a), r * math.sin(a), z))
        if R.random() < .25 + .75 * math.exp(-((p.z - p.x * 1.6) / .45) ** 2) or r > CR * .75 and R.random() < .6: pts.append(p)
    for p in pts:
        q = bmesh.new(); bmesh.ops.create_cone(q, cap_ends=True, segments=40, radius1=CR, radius2=CR, depth=CH)
        for o_ in sorted(pts, key=lambda v: (v - p).length)[1:34]:
            g = bmesh.ops.bisect_plane(q, geom=q.verts[:] + q.edges[:] + q.faces[:], plane_co=(p + o_) / 2, plane_no=o_ - p, clear_outer=True); e = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
            if e: bmesh.ops.holes_fill(q, edges=e)
        if len(q.verts) < 4: q.free(); continue
        c = sum((v.co for v in q.verts), Vector()) / len(q.verts)
        for v in q.verts: v.co -= c
        out = Vector((c.x, c.y, 0)); n = out if out.length > .02 else Vector((R.uniform(-1, 1), R.uniform(-1, 1), 0)); size = max(v.co.length for v in q.verts)
        # cone left standing at top and bottom, everything outside it sloughs off
        core = out.length < .16 + .30 * abs(c.z / (CH / 2)) ** 1.5; go = .06 if core else R.uniform(.55, 1.)
        shards.append((obj('shard', q, conc, bevel=.006), c, n.normalized(), out.length / CR, go, Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))), size))
    CRACK = 150; rim = [(XS[2] + CR * math.cos(a * .7) * .9, CR * math.sin(a * .7) * .9, 1.4 + (a % 7) * .2) for a in range(20)]
    chips = Debris(220, rim, CRACK, conc, (.01, .07), 3.4, 2.4, 9), Debris(110, rim, CRACK + 1, conc, (.02, .07), .9, .5, 11, floor=1.06)
    world('empty_warehouse_01', .16, 60, sky=(.004, .006, .010)); area((-6, -7, 9), (0, 0, 2), (5, 5), 620, (.62, .76, 1.)); area((9, 6, 6), (0, 0, 3), (3, 6), 1500, (1., .62, .30)); area((-13, 3, 3), (0, 0, 2), (1.5, 6), 520, (.45, .66, 1.))
    for x in XS: spot((x - 1.2, -4.2, 6.2), (x, 0, 2), 620, (1., .9, .78), 40)
    air((0, 0, 5), (40, 24, 9.9), .0035)
    shift = (0., -.06) if port else (-.17, 0.); d = 13.5 if port else 8.6
    K = [(0, (XS[0], 0., 3.4), d + 5, -26., 14., 35.), (24, (XS[0], 0., 2.35), d, -20., 7., 35.), (62, (XS[0], 0., 2.2), d - .9, -10., 5., 35.), (88, (XS[1], 0., 2.4), d - .3, -8., 7., 35.),
         (118, (XS[1], 0., 2.4), d - .6, 2., 6., 35.), (140, (XS[2], 0., 2.2), d - .7, 12., 5., 35.), (176, (XS[2], 0., 2.0), d - 1.6, 24., 5., 35.)]
    def state(f):
        rams[0].location.z = key(f, [(14, 4.2), (34, TOP), (76, TOP - .006)]); rams[1].location.z = 4.1; t = max(0, f - CRACK); e = 1 - math.exp(-t / 5.); sq = .62 * (1 - math.exp(-t / 3.2)); br = f >= CRACK
        rams[2].location.z = TOP - .012 - sq if br else key(f, [(112, 4.1), (134, TOP), (CRACK - 1, TOP - .012)]); whole[2].hide_render = br
        for o, c, n, far, k, rv, size in shards:
            o.hide_render = not br; z = (c.z + CH / 2) * (1 - sq / CH) + 1.08; tt = t / 24.; loose = k > .3; d = k * far * (.1 + .95 * (1 - math.exp(-tt * 4))) * (1 - math.exp(-t / 2.)) * (.75 if loose else 1)
            drop = 4.9 * max(0, tt - .05 * (1 - far)) ** 2 * k * 1.4 if loose else 0; rest = 1.10 + size * .42
            if math.hypot(c.x + n.x * d, c.y + n.y * d) > .95: rest = 1. + size * .42
            o.location = (XS[2] + c.x + n.x * d, c.y + n.y * d, max(min(rest, z), z - drop)); o.rotation_euler = rv * (2.2 if loose else .12) * (1 - math.exp(-tt * 5)) * (far if loose else 1)
        for c in chips: c.at(f)
        cam.orbit(*flow(f, K), shift, thud(f, [34, 134], .03, 2.2) + thud(f, [CRACK], .12, 3.5), f)
    return 176, state

# ---------------------------------------------------------------- E: the site at dusk
def E(port):
    cam = Cam(); fog = (.215, .125, .095); floors, conc, orange, dark = build_tower(60, 620)
    for k, (o, slab, rail) in enumerate(floors): o.location.z = k * FH; rail.hide_render = k < NF - 1
    studio_floor(2.2); sheet(2500, None, paper((60, 520), fogcol=fog), -.3); cm = haze(concrete(5, .95), 60, 900); ink = haze(ink_(), 70, 520); rust = paint('rust', (.16, .06, .025), .8, .2)
    for s, f, x, y, w, cap, h in city(): starters(f, 8.05, rust).parent = obj('L', s, cm, (x - 6, y - 52, h - 8.95)); outline(f, .13, ink).location = (x - 6, y - 52, -.3)
    tower_crane(58, 36, orange, 200, (17, 10, -.3))
    for x, y, r in ((-10, -10, 0), (-6.5, -10.3, 4), (-3, -9.8, -3), (10.5, -8, 80)): prop('concrete_road_barrier_02', (x, y, -.3), r)
    world('qwantani_dusk_1_puresky', .30, 200, sky=fog, horizon=[(.05, (.17, .12, .135)), (.15, (.07, .098, .19)), (.36, (.018, .055, .15)), (.7, (.006, .02, .07))])
    sun(152, 7, 3.4, (1., .52, .26), 1.); area((-60, -90, 60), (0, 0, 15), (60, 60), 16000, (.5, .68, 1.))
    shift = (0., -.16) if port else (-.13, .05)
    K = [(0, (0., -4., 4.), 46. if port else 30., -14., 4., 30.), (46, (0., -10., 15.), 100. if port else 74., -20., 7., 30.), (100, (0., -24., 16.), 170. if port else 128., -27., 13., 30.)]
    return 100, lambda f: cam.orbit(*flow(f, K), shift)
