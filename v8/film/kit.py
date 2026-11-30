"""Shared pieces for the Ground Zero film: materials, steel sections, camera, render loop."""
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/'); TEX = HERE + '/tex/'
FOG = (.010, .042, .125)

def clamp(x, a=0., b=1.): return max(a, min(b, x))
def span(f, a, b): return clamp((f - a) / (b - a))
def smooth(t): return t * t * t * (t * (6 * t - 15) + 10)
def key(f, keys, ease=smooth):
    """Eased stepping between keys: [(frame, value), ...]"""
    if f <= keys[0][0]: return keys[0][1]
    for a, b in zip(keys, keys[1:]):
        if f <= b[0]: return a[1] + (b[1] - a[1]) * ease((f - a[0]) / (b[0] - a[0]))
    return keys[-1][1]
def flow(f, keys):
    """Catmull-Rom through [(frame, tuple-or-number, ...)], so a camera passes its keys without stopping."""
    if f <= keys[0][0]: return keys[0][1:]
    if f >= keys[-1][0]: return keys[-1][1:]
    i = max(k for k in range(len(keys)) if keys[k][0] <= f)
    K = [keys[max(0, i - 1)], keys[i], keys[i + 1], keys[min(len(keys) - 1, i + 2)]]
    d = K[2][0] - K[1][0]; t = (f - K[1][0]) / d
    def mix(p0, p1, p2, p3):
        m1 = (p2 - p0) / (K[2][0] - K[0][0]) * d if K[0] is not K[1] else 0
        m2 = (p3 - p1) / (K[3][0] - K[1][0]) * d if K[3] is not K[2] else 0
        t2, t3 = t * t, t * t * t
        return (2*t3 - 3*t2 + 1) * p1 + (t3 - 2*t2 + t) * m1 + (3*t2 - 2*t3) * p2 + (t3 - t2) * m2
    return tuple(tuple(mix(*c) for c in zip(*v)) if isinstance(v[0], tuple) else mix(*v) for v in zip(*(k[1:] for k in K)))

# ---------------------------------------------------------------- materials
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    return m, n, m.node_tree.links, b
def out_of(n): return next(x for x in n if x.type == 'OUTPUT_MATERIAL')
def img(n, tex, kind, vec, l, data):
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}{tex}_{kind}.jpg', check_existing=True)
    if data: t.image.colorspace_settings.name = 'Non-Color'
    t.projection = 'BOX'; t.projection_blend = .15; l.new(vec, t.inputs['Vector']); return t
def rng(n, l, src, a, b, c, d):
    m = n.new('ShaderNodeMapRange')
    for i, v in enumerate((a, b, c, d), 1): m.inputs[i].default_value = v
    l.new(src, m.inputs[0]); return m.outputs[0]
def scaled(n, l, col, k):
    m = n.new('ShaderNodeVectorMath'); m.operation = 'SCALE'
    if isinstance(col, tuple): m.inputs[0].default_value = col
    else: l.new(col, m.inputs[0])
    l.new(k, m.inputs['Scale']); return m.outputs[0]
def tex_mat(name, tex, size=4., sat=1., val=1., bump=.04, rough=(.55, .95), metal=0.):
    m, n, l, b = new_mat(name)
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / size,) * 3
    l.new(tc.outputs['Object'], mp.inputs['Vector']); v = mp.outputs['Vector']
    d, r, h = img(n, tex, 'Diffuse', v, l, 0), img(n, tex, 'Rough', v, l, 1), img(n, tex, 'Displacement', v, l, 1)
    hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val
    l.new(d.outputs['Color'], hs.inputs['Color'])
    # large soft stains so a 30 m wall never reads as a repeated tile
    ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = .16; ns.inputs['Detail'].default_value = 7
    l.new(tc.outputs['Object'], ns.inputs['Vector'])
    l.new(scaled(n, l, hs.outputs['Color'], rng(n, l, ns.outputs[0], .3, .7, .84, 1.08)), b.inputs['Base Color'])
    l.new(rng(n, l, r.outputs['Color'], 0, 1, *rough), b.inputs['Roughness'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = bump
    l.new(h.outputs['Color'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Metallic'].default_value = metal
    return m
def cast(m, lift=1.5, joint=3.):
    """Pour joints and water streaks over a concrete texture, so a wall shows how it was made."""
    n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], sp.inputs[0])
    def op(kind, *a):
        x = n.new('ShaderNodeMath'); x.operation = kind
        for i, v in enumerate(a):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    groove = lambda src, step, w: op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', op('FRACT', op('ADD', op('DIVIDE', src, step), 100.37)), .5)), w / step)
    geo = n.new('ShaderNodeNewGeometry'); nz = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['True Normal'], nz.inputs[0]); side = op('LESS_THAN', op('ABSOLUTE', nz.outputs[2]), .5)
    g = op('MULTIPLY', side, op('MAXIMUM', groove(sp.outputs[2], lift, .018), op('MAXIMUM', op('MULTIPLY', groove(sp.outputs[0], joint, .016), op('GREATER_THAN', op('ABSOLUTE', nz.outputs[1]), .6)), op('MULTIPLY', groove(sp.outputs[1], joint, .016), op('GREATER_THAN', op('ABSOLUTE', nz.outputs[0]), .6)))))
    mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 1.1, .035); l.new(tc.outputs['Object'], mp.inputs[0]); ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 1.6; ns.inputs['Detail'].default_value = 8; l.new(mp.outputs[0], ns.inputs['Vector'])
    streak = op('ADD', op('MULTIPLY', rng(n, l, ns.outputs[0], .42, .68, 1.06, .62), side), op('SUBTRACT', 1, side))
    src = b.inputs['Base Color'].links[0].from_socket
    l.new(scaled(n, l, scaled(n, l, src, streak), op('SUBTRACT', 1, op('MULTIPLY', g, .62))), b.inputs['Base Color'])
    bp = b.inputs['Normal'].links[0].from_node; h = bp.inputs['Height'].links[0].from_socket
    l.new(op('SUBTRACT', h, op('MULTIPLY', g, .9)), bp.inputs['Height']); return m
def air(c, size, density, col=(.75, .85, 1), aniso=.45):
    """A box of haze, so beams of light show."""
    m = bpy.data.materials.new('air'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    v = n.new('ShaderNodeVolumeScatter'); v.inputs['Color'].default_value = (*col, 1); v.inputs['Density'].default_value = density; v.inputs['Anisotropy'].default_value = aniso
    l.new(v.outputs[0], n.new('ShaderNodeOutputMaterial').inputs['Volume']); bm = bmesh.new(); box(bm, c, size); return obj('air', bm, m)
def paint(name, col, rough=.5, metal=0., wear=.25):
    m, n, l, b = new_mat(name)
    tc = n.new('ShaderNodeTexCoord'); ns = n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 2.2; ns.inputs['Detail'].default_value = 9; ns.inputs['Roughness'].default_value = .65
    l.new(tc.outputs['Object'], ns.inputs['Vector'])
    l.new(scaled(n, l, col, rng(n, l, ns.outputs[0], .3, .7, 1 - wear, 1 + wear * .4)), b.inputs['Base Color'])
    l.new(rng(n, l, ns.outputs[0], .3, .7, rough + .16, rough - .1), b.inputs['Roughness']); b.inputs['Metallic'].default_value = metal
    return m
def tint(m, col):
    n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); t = n.new('ShaderNodeVectorMath'); t.operation = 'MULTIPLY'; t.inputs[1].default_value = col
    l.new(b.inputs['Base Color'].links[0].from_socket, t.inputs[0]); l.new(t.outputs[0], b.inputs['Base Color'])
def glow(name, col, k):
    m, n, l, b = new_mat(name); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = k
    l.new(e.outputs[0], out_of(n).inputs[0]); return m
def paper(fog=(90, 420), grid=2., fogcol=FOG):
    """The ground of the whole film: a sheet of cyanotype with a ruled grid, fading into blue haze."""
    m, n, l, b = new_mat('paper')
    tc = n.new('ShaderNodeTexCoord'); P = tc.outputs['Object']
    def op(kind, a, c=None):
        x = n.new('ShaderNodeMath'); x.operation = kind
        for i, v in enumerate((a, c)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    sp = n.new('ShaderNodeSeparateXYZ'); l.new(P, sp.inputs[0])
    def lines(step, w):
        return op('MAXIMUM', *[op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', op('FRACT', op('ADD', op('DIVIDE', sp.outputs[ax], step), 100.5)), .5)), w / step / 2) for ax in (0, 1)])
    g = op('MAXIMUM', op('MULTIPLY', lines(grid, .014 * grid), .10), op('MULTIPLY', lines(grid * 5, .0225 * grid), .26))
    def noise(s, d):
        x = n.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = d; l.new(P, x.inputs['Vector']); return x.outputs[0]
    ns, fb = noise(.18 / grid, 8), noise(18 / grid, 5)
    cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position, e[1].position = .3, .75
    e[0].color, e[1].color = (.011, .058, .185, 1), (.028, .118, .315, 1)
    l.new(op('ADD', op('MULTIPLY', ns, .75), op('MULTIPLY', fb, .25)), cr.inputs[0])
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; l.new(g, mx.inputs[0]); l.new(cr.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.72, .82, .92, 1)
    l.new(mx.outputs[2], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .8
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .05; l.new(fb, bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return haze(m, *fog, fogcol) if fog else m
def haze(m, a, c, col=FOG):
    """Fade a finished material into the air with distance."""
    n, l = m.node_tree.nodes, m.node_tree.links; o = out_of(n); src = o.inputs[0].links[0].from_socket
    cd = n.new('ShaderNodeCameraData'); t = rng(n, l, cd.outputs['View Distance'], a, c, 0, 1)
    e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); ms = n.new('ShaderNodeMixShader')
    l.new(t, ms.inputs[0]); l.new(src, ms.inputs[1]); l.new(e.outputs[0], ms.inputs[2]); l.new(ms.outputs[0], o.inputs[0]); return m

# ---------------------------------------------------------------- geometry
def obj(name, me, mat=None, loc=(0, 0, 0), bevel=0.):
    if isinstance(me, bmesh.types.BMesh):
        bm = me; me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.location = loc
    for m in (mat if isinstance(mat, (list, tuple)) else [mat] if mat else []): me.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
def _mi(r, mi):
    if mi:
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi
def box(bm, c, s, mi=0, rot=None):
    M = Matrix.Translation(c) @ (rot.to_4x4() if rot else Matrix()) @ Matrix.Diagonal((*s, 1))
    _mi(bmesh.ops.create_cube(bm, size=1, matrix=M), mi)
def rod(bm, a, b, r, seg=8, mi=0):
    a, b = Vector(a), Vector(b); d = b - a
    M = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    _mi(bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length, matrix=M), mi)
def ibeam(bm, a, b, h=.4, w=.3, t=.04, up=(0, 0, 1), mi=0):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; x = d.normalized(); u = Vector(up)
    if abs(x.dot(u)) > .9: u = Vector((1, 0, 0))
    y = u.cross(x).normalized(); z = x.cross(y); R = Matrix((x, y, z)).transposed(); c = (a + b) / 2
    box(bm, c, (L, t * .7, h - t * 1.9), mi, R)
    for s in (1, -1): box(bm, c + z * s * (h - t) / 2, (L, w, t), mi, R)
def frame_rect(X, Y): return ((-X, -Y), (X, -Y)), ((X, -Y), (X, Y)), ((X, Y), (-X, Y)), ((-X, Y), (-X, -Y))
def font(name): return bpy.data.fonts.load(f'{TEX}{name}.ttf', check_existing=True)
def to_mesh(data):
    o = bpy.data.objects.new('t', data); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return me
def glyphs(text, face, width, gap=0., depth=1., bevel=.05):
    """Text as separate letter meshes on one baseline from x=0. Returns [(solid, flat, x, w)], cap height."""
    def mesh(ch, size, ext=0, bev=0):
        c = bpy.data.curves.new('t', 'FONT'); c.body = ch; c.font = font(face); c.size = size; c.extrude = ext; c.bevel_depth = bev; c.offset = -bev
        c.resolution_u = 10; c.fill_mode = 'BOTH' if ext else 'FRONT'; return to_mesh(c)
    def bounds(me): xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; return min(xs), max(xs), min(ys), max(ys)
    E = bounds(mesh('E', 1)); W = [bounds(mesh(c, 1)) for c in text]
    s = width / (sum(b[1] - b[0] for b in W) + gap * (len(text) - 1)); out, x = [], 0
    for ch, b in zip(text, W):
        solid, flat = mesh(ch, s, depth / 2, bevel), mesh(ch, s)
        for me in (solid, flat):
            for v in me.vertices: v.co.x -= b[0] * s
        out.append((solid, flat, x, (b[1] - b[0]) * s)); x += (b[1] - b[0] + gap) * s
    return out, (E[3] - E[2]) * s
def edges_of(flat):
    """Boundary segments of a flat glyph mesh."""
    bm = bmesh.new(); bm.from_mesh(flat); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    segs = [tuple((v.co.x, v.co.y) for v in e.verts) for e in bm.edges if len(e.link_faces) == 1]; bm.free(); return segs
def outline(flat, r, mat, z=.02):
    out = bmesh.new()
    for a, b in edges_of(flat): flatline(out, (a, b), r, z)
    return obj('line', out, mat)
def flatline(bm, pts, r, z=.02):
    for a, b in zip(pts, pts[1:]):
        a, b = Vector((*a, z)), Vector((*b, z)); d = (b - a).normalized(); s = Vector((-d.y, d.x, 0)) * r; a, b = a - d * r * .6, b + d * r * .6
        bm.faces.new([bm.verts.new(p) for p in (a - s, b - s, b + s, a + s)])
def label(text, loc, size, mat, rot=0, align='LEFT'):
    c = bpy.data.curves.new('l', 'FONT'); c.body = text; c.font = font('mono'); c.size = size; c.align_x = align
    c.materials.append(mat); o = bpy.data.objects.new('l', c); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (0, 0, math.radians(rot)); return o
def prop(name, loc, rot=0, scale=1.):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{HERE}/mod/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    for o in new:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = (0, 0, math.radians(rot)); e.scale = (scale,) * 3; return e
class Debris:
    """Chips thrown out by an impact; position is a pure function of the frame."""
    def __init__(self, n, spots, f0, mat, size=(.03, .12), speed=3., up=3.5, seed=1, floor=0.):
        R = random.Random(seed); self.f0, self.floor, self.p = f0, floor, []
        for i in range(n):
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
            for v in bm.verts: v.co *= R.uniform(.55, 1.1)
            s = R.uniform(*size) * R.uniform(.5, 1); o = obj('chip', bm, mat); o.scale = (s, s * R.uniform(.5, 1), s * R.uniform(.4, .9))
            a = R.uniform(0, math.tau); v = speed * R.uniform(.25, 1)
            self.p.append((o, Vector(R.choice(spots)), Vector((math.cos(a) * v, math.sin(a) * v, up * R.uniform(.2, 1))), R.uniform(-9, 9)))
    def at(self, f, fps=24.):
        t = (f - self.f0) / fps
        for o, p, v, w in self.p:
            o.hide_render = t < 0
            if t < 0: continue
            T = (v.z + math.sqrt(v.z ** 2 + 19.6 * max(0, p.z - self.floor))) / 9.8; tt = min(t, T); go = tt + .12 * (1 - math.exp(-3 * max(0, t - T)))
            o.location = (p.x + v.x * go, p.y + v.y * go, max(self.floor + .02, p.z + v.z * tt - 4.9 * tt * tt)); o.rotation_euler = (w * go, w * .7 * go, w)

# ---------------------------------------------------------------- world, light, camera, render
def world(hdr, k=1., rot=0., sky=FOG, horizon=()):
    """The HDRI lights the scene, but the camera sees drafting-paper blue."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; n.clear()
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.radians(rot)); e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(TEX + hdr + '.hdr')
    l.new(tc.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], e.inputs[0])
    b1 = n.new('ShaderNodeBackground'); l.new(e.outputs[0], b1.inputs[0]); b1.inputs[1].default_value = k
    b2 = n.new('ShaderNodeBackground'); b2.inputs[0].default_value = (*sky, 1)
    if horizon:
        sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sp.inputs[0]); mr = n.new('ShaderNodeValToRGB'); l.new(sp.outputs[2], mr.inputs[0])
        cr = mr.color_ramp; cr.elements[0].position, cr.elements[0].color = 0, (*sky, 1); cr.elements[1].position, cr.elements[1].color = horizon[-1][0], (*horizon[-1][1], 1)
        for p, c in horizon[:-1]: x = cr.elements.new(p); x.color = (*c, 1)
        l.new(mr.outputs[0], b2.inputs[0])
    lp = n.new('ShaderNodeLightPath'); mx = n.new('ShaderNodeMixShader'); l.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); l.new(b1.outputs[0], mx.inputs[1]); l.new(b2.outputs[0], mx.inputs[2])
    o = n.new('ShaderNodeOutputWorld'); l.new(mx.outputs[0], o.inputs[0])
def lamp(kind, k, col):
    d = bpy.data.lights.new('l', kind); d.energy = k; d.color = col; o = bpy.data.objects.new('l', d); bpy.context.scene.collection.objects.link(o); return o, d
def sun(az, el, k, col=(1, .86, .68), soft=.6):
    o, d = lamp('SUN', k, col); d.angle = math.radians(soft); o.rotation_euler = (math.radians(90 - el), 0, math.radians(az)); return o
def area(loc, target, size, k, col=(1, 1, 1)):
    o, d = lamp('AREA', k, col); d.shape = 'RECTANGLE'; d.size, d.size_y = size
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def spot(loc, target, k, col, angle, soft=.3):
    o, d = lamp('SPOT', k, col); d.spot_size = math.radians(angle); d.spot_blend = .5; d.shadow_soft_size = soft
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
class Cam:
    def __init__(self):
        d = bpy.data.cameras.new('c'); self.o = bpy.data.objects.new('c', d); bpy.context.scene.collection.objects.link(self.o); bpy.context.scene.camera = self.o
        d.sensor_fit = 'HORIZONTAL'; d.sensor_width = 36; d.clip_start = .05; d.clip_end = 5000; self.d = d
    def orbit(self, target, dist, az, el, lens, shift=(0., 0.), shake=0., f=0):
        a, e = math.radians(az), math.radians(el)
        self.o.location = Vector(target) + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist
        self.o.rotation_euler = (math.radians(90) - e, 0, a); self.d.lens = lens; self.d.shift_x, self.d.shift_y = shift
        if shake: self.o.location += self.o.rotation_euler.to_matrix() @ Vector((math.sin(f * 2.4) * .5, math.sin(f * 3.1 + 1), 0)) * shake
    def px(self, p):
        c = world_to_camera_view(bpy.context.scene, self.o, Vector(p)); return [round(c.x, 4), round(1 - c.y, 4)]
def thud(f, hits, amp, decay):
    return sum(amp * math.exp(-(f - h) / decay) for h in hits if 0 <= f - h < decay * 5)
def setup(w, h, samples):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    c.device = 'GPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPTIX'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transparent_max_bounces = 8; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.seed = 7
    s.render.use_persistent_data = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 97
