// Ground Zero v6: an architect's folio on a painted desk. Scroll moves a hand that rules, letters and erases the sheet.
// Story time P (in "units") comes from scroll; every op on the sheet owns a slice of P, so scrolling back un-writes.
import * as THREE from 'three';
import Lenis from './vendor/lenis.module.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('gl');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { /* no WebGL */ }
if (!renderer || !renderer.capabilities.isWebGL2) {
  document.documentElement.classList.add('no-gl');
  document.getElementById('cta').classList.add('on');
} else {
  await Promise.all(['900 40px "Bodoni Moda"', '700 40px "Bodoni Moda"', '500 40px "Cormorant Garamond"', '600 40px "Cormorant Garamond"', '700 40px "Cormorant Garamond"', 'italic 600 40px "Cormorant Garamond"'].map(f => document.fonts.load(f)));
  start();
}

function start() {
  THREE.ColorManagement.enabled = false;          // every colour here is a raw sRGB pigment
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  // ---------- palette: walnut, vellum, iron-gall ink, red chalk, brass ----------
  const C = {
    desk: '#2B1A0F', paper: '#E6D8BC', ink: [46, 31, 22], chalk: [158, 62, 40], umber: new THREE.Color('#1C110A'),
  };
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- shared shading ----------
  const U = { uL: { value: new THREE.Vector3() }, uTime: { value: 0 } };
  const LIGHT = new THREE.Vector3(-0.55, 1, -0.4).normalize();   // towards the window: top-left of the desk
  const PAINT_V = `varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){ vec4 p = vec4(position,1.); vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
  vec4 mv = modelViewMatrix * p; vV = -mv.xyz; vN = normalize(normalMatrix * n); vUv = uv; gl_Position = projectionMatrix * mv; }`;
  // Chiaroscuro: a long soft terminator into warm umber shade, a small varnish highlight, warm bounce from the vellum.
  const PAINT_F = `uniform vec3 uC, uS, uL; uniform float uG, uA; uniform sampler2D uMap; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 base = uC;
#ifdef MAP
  vec4 tx = texture2D(uMap, vUv); base = mix(base, tx.rgb, tx.a);
#endif
  vec3 V = normalize(vV); float w = dot(n, uL) * .5 + .5;
  // laid-in brushwork: long strokes nudge the light, then values settle into a painter's few steps
  vec2 sp = mat2(.8, -.6, .6, .8) * gl_FragCoord.xy;
  w += (vn(sp * vec2(.03, .22)) - .5) * .2 + (vn(sp * vec2(.09, .6)) - .5) * .08;
  float b = clamp(w, 0., 1.) * 5.; w = (floor(b) + smoothstep(.3, .7, fract(b))) / 5.;
  vec3 col = mix(base * uS, base * 1.04, smoothstep(.12, .92, w));
  col += pow(max(dot(n, normalize(uL + V)), 0.), 36.) * uG;
  col += base * pow(1. - max(dot(n, V), 0.), 3.) * .16;
  gl_FragColor = vec4(col, uA); }`;
  function paint(hex, o = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(hex) }, uS: { value: new THREE.Color(o.shade || '#5E4638') }, uG: { value: o.gloss ?? .08 }, uA: { value: o.sharp ? 0 : 1 },
        uL: U.uL, uMap: { value: o.map || null } },
      defines: o.map ? { MAP: '' } : {}, vertexShader: PAINT_V, fragmentShader: PAINT_F, side: o.side || THREE.FrontSide,
    });
  }
  // the paper and its ink write alpha 0 into the frame: the post pass paints everything else and leaves the sheet sharp
  const sharp = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor };
  const keepA = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  // one stencil pass per frame: overlapping shadow parts darken once, like a single cast shadow
  const shadowMat = new THREE.MeshBasicMaterial({ color: C.umber, opacity: .34, depthWrite: false, ...keepA,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const inked = (geo, mat) => { const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); return g; };
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

  // ---------- scene ----------
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.desk);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 500);
  const TAU = Math.PI * 2;

  // walnut desk: long warped grain, tiled seamlessly (every wave fits the tile)
  {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    g.fillStyle = C.desk; g.fillRect(0, 0, N, N);
    const r = rng(5);
    for (let i = 0; i < 900; i++) {
      const y0 = r() * N, k1 = 1 + (r() * 2 | 0), k2 = 3 + (r() * 4 | 0), a1 = 3 + r() * 9, a2 = 1 + r() * 3, p1 = r() * TAU, p2 = r() * TAU, lt = r() < .5;
      g.strokeStyle = lt ? `rgba(122,80,44,${.08 + r() * .2})` : `rgba(14,7,3,${.1 + r() * .25})`; g.lineWidth = .8 + r() * (lt ? 3 : 5);
      for (const off of [-N, 0, N]) { g.beginPath();
        for (let x = 0; x <= N; x += 8) { const y = y0 + off + Math.sin(x / N * TAU * k1 + p1) * a1 + Math.sin(x / N * TAU * k2 + p2) * a2; x ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke(); }
    }
    for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '160,110,60'},${r() * .06})`; g.fillRect(r() * N, r() * N, 1 + r() * 2, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(400 / 70, 400 / 70); t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ map: t }));
    desk.rotation.x = -Math.PI / 2; desk.position.y = -0.06; scene.add(desk);
  }

  // ---------- paper + ink (rebuilt when the screen flips orientation) ----------
  let PW, PH, CW, CH, portrait, paperGroup, inkTex;
  const inkCv = document.createElement('canvas'); const ix = inkCv.getContext('2d');
  // pigment as a pattern: ink pools evenly, chalk catches on the tooth of the paper
  const grain = (rgb, lo) => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const d = g.createImageData(128, 128); const r = rng(rgb[0]);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = rgb[0]; d.data[i + 1] = rgb[1]; d.data[i + 2] = rgb[2]; d.data[i + 3] = 255 * (lo + (1 - lo) * r() ** .6); }
    g.putImageData(d, 0, 0); return ix.createPattern(c, 'repeat');
  };
  let PAT;
  // aged laid paper: chain and laid lines, fibres, foxing, a tide-mark, edges browned by handling
  function vellum(w, h, seed, tone, frame) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), r = rng(seed);
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    const e = g.createRadialGradient(w * .45, h * .42, Math.min(w, h) * .2, w / 2, h / 2, Math.hypot(w, h) * .56);
    e.addColorStop(0, 'rgba(255,248,230,.18)'); e.addColorStop(.7, 'rgba(150,100,50,0)'); e.addColorStop(1, 'rgba(120,72,30,.34)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(110,80,40,.035)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    g.fillStyle = 'rgba(110,80,40,.05)'; for (let x = r() * 60; x < w; x += w / 15) g.fillRect(x, 0, 2, h);
    g.lineWidth = 1; for (let i = 0; i < w * 2.4; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 3 + r() * 10; g.strokeStyle = `rgba(110,80,44,${.03 + r() * .05})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 90; i++) { const edge = r() < .7, x = edge ? (r() < .5 ? r() * w * .12 : w - r() * w * .12) : r() * w, y = r() * h, rad = 1 + r() * r() * 9;
      const f = g.createRadialGradient(x, y, 0, x, y, rad); f.addColorStop(0, `rgba(140,84,36,${.12 + r() * .2})`); f.addColorStop(1, 'rgba(140,84,36,0)'); g.fillStyle = f; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    { const x = w * (.72 + r() * .1), y = h * (.12 + r() * .1), rad = w * .07; const f = g.createRadialGradient(x, y, rad * .2, x, y, rad); f.addColorStop(0, 'rgba(130,82,36,0)'); f.addColorStop(.85, 'rgba(130,82,36,.05)'); f.addColorStop(1, 'rgba(130,82,36,0)'); g.fillStyle = f; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    if (frame) {   // a printed sheet border, as on a drawing-office sheet
      const m = w * .022; g.strokeStyle = 'rgba(70,46,28,.34)'; g.lineWidth = w * .0016; g.strokeRect(m, m, w - 2 * m, h - 2 * m);
      g.lineWidth = w * .0006; g.strokeRect(m * 1.35, m * 1.35, w - 2.7 * m, h - 2.7 * m);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
  }
  function softShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.filter = 'blur(14px)'; g.fillStyle = '#000'; g.fillRect(40, 40, 176, 176);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
  }

  function buildPaper() {
    if (paperGroup) { scene.remove(paperGroup); paperGroup.traverse(o => { o.geometry?.dispose(); if (o.material?.map) o.material.map.dispose(); }); }
    paperGroup = new THREE.Group();
    const flatPlane = (w, h, mat, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; paperGroup.add(m); return m; };
    const shTex = softShadow(), shade = (w, h, y, x, z, ry, op) => { const m = flatPlane(w * 1.45, h * 1.45, new THREE.MeshBasicMaterial({ map: shTex, color: C.umber, opacity: op, depthWrite: false, ...keepA }), y);
      m.material.alphaMap = shTex; m.material.map = null; m.position.x = x; m.position.z = z; m.rotation.z = ry; m.renderOrder = 1; return m; };
    // an older sheet underneath, slightly askew: a folio, not a single page
    const ux = portrait ? 1.2 : -1.6, uz = portrait ? -1.4 : 1, ur = portrait ? .045 : -.035;
    const under = flatPlane(PW, PH, new THREE.MeshBasicMaterial({ map: vellum(1024, Math.round(1024 * PH / PW), 3, '#D8C6A2', false) }), -0.035);
    under.position.set(ux, -0.035, uz); under.rotation.z = ur;
    shade(PW, PH, -0.05, ux + .9, uz + 1.1, ur, .55);
    shade(PW, PH, -0.02, .7, .9, 0, .5);
    const top = flatPlane(PW, PH, new THREE.MeshBasicMaterial({ map: vellum(2048, Math.round(2048 * PH / PW), 9, C.paper, true), ...sharp }), 0);
    top.renderOrder = 1.5;
    inkCv.width = CW; inkCv.height = CH; PAT = { g: grain(C.ink, .72), r: grain(C.chalk, .3) };
    inkTex = new THREE.CanvasTexture(inkCv); inkTex.colorSpace = THREE.NoColorSpace; inkTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const inkMesh = flatPlane(PW, PH, new THREE.MeshBasicMaterial({ map: inkTex, depthWrite: false, ...keepA }), 0.015);
    inkMesh.renderOrder = 2;
    scene.add(paperGroup);
  }
  const c2w = (x, y, h = 0.02, v = new THREE.Vector3()) => v.set((x / CW - .5) * PW, h, (y / CH - .5) * PH);

  // ---------- the page script: what the hand writes, draws and erases ----------
  let SEG, TOTAL, INTRO, PAGE_START, LAND, REST, OFF;
  function layout() {
    const R = rng(11), ops = [];
    const u = portrait ? CW / 100 * 1.6 : CW / 100;
    const mx = portrait ? CW * .085 : CW * .075, fw = CW - 2 * mx;
    // Bodoni Moda black for display, Cormorant Garamond for the hand's prose, its italic in red chalk for notes
    const F = (w, s, red) => red ? `italic 600 ${s * 1.16}px "Cormorant Garamond"` : w >= 700 ? `${w >= 800 ? 900 : 700} ${s}px "Bodoni Moda"` : `${w >= 600 ? 700 : w >= 500 ? 600 : 500} ${s * 1.14}px "Cormorant Garamond"`;
    let page = 0, box = null;
    const grow = (a, b, c, d) => { box = box ? [Math.min(box[0], a), Math.min(box[1], b), Math.max(box[2], c), Math.max(box[3], d)] : [a, b, c, d]; };
    const measure = (s, w, size, red) => { ix.font = F(w, size, red); return ix.measureText(s).width; };
    function text(str, x, y, size, o = {}) {
      const weight = o.weight || 500, tw = measure(str, weight, size, o.red);
      // an architect rules faint guide lines before lettering a heading
      if (weight >= 700 && size >= u * 4 && !o.red) for (const gy of [y, y - size * .69]) path([[x - u * 2.2, gy + (R() - .5) * u * .2], [x + tw + u * (3 + R() * 3), gy]], u * .1, { alpha: .3, fast: 1, intro: o.intro });
      const op = { k: 'text', str, x, y, size, weight, font: F(weight, size, o.red), col: o.red ? 'r' : 'g', rot: o.rot ?? (R() - .5) * .008, tw, w: .3 + str.length * .045, page, intro: o.intro };
      op.a = [x, y - size * .3]; op.b = [x + tw, y - size * .3];
      ops.push(op); grow(x - size * .15, y - size * 1.05, x + tw + size * .15, y + size * .4); return op;
    }
    function wrap(str, weight, size, maxW, red) {
      const out = []; let line = '';
      for (const wd of str.split(' ')) { const t = line ? line + ' ' + wd : wd; if (line && measure(t, weight, size, red) > maxW) { out.push(line); line = wd; } else line = t; }
      if (line) out.push(line); return out;
    }
    function para(str, x, y, size, maxW, o = {}) {
      const lh = size * (o.lh || 1.3), L = wrap(str, o.weight || 500, size, maxW, o.red);
      const lines = L.map((l, i) => text(l, x, y + i * lh, size, o));
      return { y: y + (L.length - 1) * lh, lines, w: Math.max(...lines.map(l => l.tw)) };
    }
    const fit = (str, weight, size, maxW) => Math.min(size, size * maxW / measure(str, weight, size));
    function path(pts, width, o = {}) {
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const len = cum.at(-1), op = { k: o.erase ? 'erase' : 'path', pts, cum, len, width, col: o.red ? 'r' : 'g', page, a: pts[0], b: pts.at(-1), wipe: o.wipe, alpha: o.alpha ?? 1,
        w: o.erase ? .35 + len / CW * .55 : (.18 + len / CW * 1.3) * (o.fast ? .45 : 1), intro: o.intro };
      ops.push(op);
      if (!o.erase) for (const p of pts) grow(p[0] - width, p[1] - width, p[0] + width, p[1] + width);
      return op;
    }
    // hand-drawn primitives: slight wobble, overshooting corners
    function wob(a, b, amp, n = 8) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ph = R() * 6.28, pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n, o = Math.sin(t * Math.PI) * Math.sin(t * 3.1 + ph) * amp; pts.push([a[0] + dx * t + nx * o, a[1] + dy * t + ny * o]); }
      return pts;
    }
    function rect(x, y, w, h, width, o = {}) {
      const j = () => (R() - .5) * width * 1.6, ov = width * 1.4;
      const p = [[x - ov, y + j()], [x + w + j(), y + j()], [x + w + j(), y + h + j()], [x + j(), y + h + j()], [x + j(), y - ov]];
      let pts = []; for (let i = 0; i < 4; i++) pts = pts.concat(wob(p[i], p[i + 1], width * .5, 4).slice(i ? 1 : 0));
      return path(pts, width, o);
    }
    function ellipse(cx, cy, rx, ry, width, o = {}) {
      const pts = [], a0 = -2.4 + R() * .3, turns = 1.1, n = 48;
      for (let i = 0; i <= n; i++) { const a = a0 + i / n * turns * 6.283, k = 1 + (i / n) * .07 + Math.sin(a * 2 + 1) * .02; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
      return path(pts, width, o);
    }
    function arrow(a, b, bend, width, o = {}) {
      const mxp = (a[0] + b[0]) / 2, myp = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      const cx = mxp - dy / L * bend * L, cy = myp + dx / L * bend * L, pts = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * cx + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]]); }
      path(pts, width, o);
      const e = pts.at(-1), q = pts.at(-4), ang = Math.atan2(e[1] - q[1], e[0] - q[0]), hl = width * 7;
      path([[e[0] - Math.cos(ang - .5) * hl, e[1] - Math.sin(ang - .5) * hl], e, [e[0] - Math.cos(ang + .5) * hl, e[1] - Math.sin(ang + .5) * hl]], width, o);
    }
    // a ruled double underline, drawn against a straightedge
    const rule = (x0, x1, y, width, o = {}) => { path([[x0 - width, y], [x1 + width * 4, y + width * .3]], width, o); path([[x0 + width * 2, y + width * 2.6], [lerp(x0, x1, .72), y + width * 2.8]], width * .55, o); };
    const arc = (cx, cy, r, a0, a1, width, o = {}) => { const pts = [], n = Math.max(8, Math.ceil(Math.abs(a1 - a0) * 18)); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return path(pts, width, o); };
    const line = (a, b, width, o = {}) => path([a, b], width, { fast: 1, ...o });
    // a dimension line: extension lines, the run, and architect's slashes at each end
    function dim(x0, x1, y, ext, width, o = {}) {
      const s = u * 1.1, oo = { alpha: .7, ...o };
      line([x0, y - s], [x0, y + ext], width * .7, oo); line([x1, y - s], [x1, y + ext], width * .7, oo);
      line([x0 - s * 1.4, y], [x1 + s * 1.4, y], width, oo);
      line([x0 - s * .7, y + s * .7], [x0 + s * .7, y - s * .7], width * 1.6, oo); line([x1 - s * .7, y + s * .7], [x1 + s * .7, y - s * .7], width * 1.6, oo);
    }
    const tick = (x, y, s, width, o) => path([[x - s * .5, y - s * .05], [x - s * .12, y + s * .38], [x + s * .62, y - s * .62]], width, o);
    function hatch(x, y, w, h, width, o) {
      const pts = [], n = Math.ceil((w + h) / (width * 3.2));
      for (let i = 0; i <= n; i++) { const d = i / n * (w + h), a = [x + Math.max(0, d - h), y + h - Math.max(0, h - d)], b = [x + Math.min(w, d), y + h - Math.min(h, d)];
        if (i % 2) pts.push(a, b); else pts.push(b, a); }
      return path(pts, width, o);
    }
    function erase(x0, y0, x1, y1, ew, wipe) {
      const pts = [], rows = Math.max(1, Math.ceil((y1 - y0) / (ew * .72))), n = Math.max(3, Math.round((x1 - x0) / (ew * 1.1)));
      for (let r = 0; r <= rows; r++) {
        const y = lerp(y0, y1, r / rows), l2r = r % 2 === 0;
        for (let i = 0; i <= n; i++) { const f = l2r ? i / n : 1 - i / n; pts.push([lerp(x0, x1, f), y + (i % 2 ? -1 : 1) * ew * .32 + (R() - .5) * ew * .2]); }
      }
      const op = path(pts, ew, { erase: true, wipe }); op.box = [x0 - ew * .5, y0 - ew * .5, x1 - x0 + ew, y1 - y0 + ew]; return op;
    }
    const hold = w => ops.push({ k: 'hold', w, page });
    function pageEnd(h) {
      hold(h);
      const p = u * 2.5; erase(Math.max(u, box[0] - p), Math.max(u, box[1] - p), Math.min(CW - u, box[2] + p), Math.min(CH - u, box[3] + p), u * (portrait ? 6.5 : 5.2), true);
      box = null; page++;
    }

    // Page 0, title. The first three ops play on load.
    {
      let y = portrait ? CH * .17 : CH * .34, last;
      if (portrait) { const s = fit('GROUND', 800, u * 16, fw); text('GROUND', mx, y, s, { weight: 800, intro: 1 }); y += s * .9; last = text('ZERO', mx, y, s, { weight: 800, intro: 1 }); y += s * .14; rule(mx, mx + last.tw, y, u * .5, { red: 1, intro: 1 }); }
      else { const s = fit('GROUND ZERO', 800, u * 13.5, fw * .95); last = text('GROUND ZERO', mx, y, s, { weight: 800, intro: 1 }); y += s * .16; rule(mx, mx + last.tw, y, u * .45, { red: 1, intro: 1 }); }
      y += u * 8.5;
      y = para('Business under construction.', mx, y, u * 5, fw, { weight: 650, intro: 1 }).y + u * 8.5;
      const pa = para('A show. Experts help build a real company on camera. Weeks later, we check whether they were right.', mx, y, u * 3.1, portrait ? fw : fw * .6, { weight: 450 });
      // a proportion study, after the Vitruvian figure: circle, square, axes and the module ticks
      const R0 = portrait ? fw * .3 : CH * .17, cx = portrait ? CW * .58 : mx + fw * .83, cy = portrait ? Math.max(pa.y + u * 8 + R0, CH * .74) : CH * .72, sq = R0 * 1.72;
      const fo = { alpha: .62 };
      line([cx, cy - R0 - u * 4], [cx, cy + R0 + u * 3], u * .1, { alpha: .3 }); line([cx - R0 - u * 4, cy], [cx + R0 + u * 4, cy], u * .1, { alpha: .3 });
      ellipse(cx, cy, R0, R0, u * .22, fo);
      rect(cx - sq / 2, cy + R0 - sq, sq, sq, u * .2, fo);
      line([cx - sq / 2, cy + R0 - sq], [cx + sq / 2, cy + R0], u * .1, { alpha: .35 }); line([cx + sq / 2, cy + R0 - sq], [cx - sq / 2, cy + R0], u * .1, { alpha: .35 });
      for (let i = 1; i < 8; i++) line([cx - sq / 2 - u * 1.2, cy + R0 - sq * i / 8], [cx - sq / 2, cy + R0 - sq * i / 8], u * .12, { alpha: .55 });
      arc(cx, cy + R0, sq * .62, -Math.PI * .86, -Math.PI * .14, u * .14, { red: 1, alpha: .7 });
      text('fig. 1', cx + R0 * .72, cy + R0 + u * 4.2, u * 2.2, { red: 1, rot: 0 });
      pageEnd(1.4);
    }
    // Page 1, the company.
    {
      let y = portrait ? CH * .12 : CH * .2;
      y = para('One real company.', mx, y, u * 6.2, fw, { weight: 750 }).y + (portrait ? u * 16 : u * 15);
      const rs = u * 13, r = text('RITON', mx + u * 3, y, rs, { weight: 800 });
      rect(mx + u * .6, y - rs * .9, r.tw + u * 5, rs * 1.14, u * .75);
      dim(mx + u * .6, mx + r.tw + u * 5.6, y + rs * .24 + u * 3.6, u * 2.6, u * .16);
      if (!portrait) {
        const nx = mx + r.tw + u * 18, n = para('the company. zero customers, so far.', nx, y - rs * .45, u * 3.1, fw - (nx - mx), { red: 1, weight: 550 });
        arrow([nx - u * 1.5, y - rs * .55], [mx + r.tw + u * 7, y - rs * .42], .18, u * .55, { red: 1 });
        y += u * 15;
      } else {
        const ny = y + rs * .25 + u * 9, n = para('the company. zero customers, so far.', mx + u * 13, ny, u * 3.1, fw - u * 13, { red: 1, weight: 550 });
        arrow([mx + u * 11, ny - u * 2], [mx + u * 6, y + rs * .3], -.25, u * .55, { red: 1 });
        y = n.y + u * 14;
      }
      y = para('Eleven episodes. One goal:', mx, y, u * 4, fw, { weight: 500 }).y + u * 7.5;
      const g = para('its first paying customer.', mx, y, u * 5.4, fw, { weight: 750 });
      const top = g.lines[0].y - u * 5.4 * .75, bot = g.y + u * 5.4 * .25;
      ellipse(mx + g.w / 2, (top + bot) / 2, g.w / 2 + u * 3.5, (bot - top) / 2 + u * 3, u * .6, { red: 1 });
      pageEnd(1.6);
    }
    // Page 2, the season as a tower: one floor per episode.
    {
      const tx = portrait ? mx : mx + fw * .42, tw = portrait ? fw : fw * .58;
      let y = portrait ? CH * .1 : CH * .2;
      y = para('Season 01', tx, y, u * 7, tw, { weight: 800 }).y + u * 6;
      y = para('One company. Eleven episodes. Every episode adds a floor.', tx, y, u * 3, tw * .95, { weight: 450 }).y + u * 9;
      const ep = text('EP01', tx, y, u * 3.6, { weight: 800 }), on = text('OUT NOW', tx + ep.tw + u * 3.4, y, u * 2.6, { weight: 700, red: 1 });
      rect(on.x - u * 1.2, y - u * 2.6, on.tw + u * 2.4, u * 3.5, u * .45, { red: 1 });
      y += u * 7.5;
      const q = para('Who would actually pay for this?', tx, y, u * 4.8, tw, { weight: 750 });
      const fx = portrait ? mx + u * 2 : mx + fw * .03, fwid = portrait ? fw * .5 : fw * .27;
      // an elevation: one floor per episode, a pediment, ground line, construction lines and a compass sweep
      const top0 = portrait ? q.y + u * 8 : CH * .08, bot = portrait ? CH * .95 : CH * .9, fh = (bot - top0) / 12, top = top0 + fh;
      line([fx, top0 - u * 2], [fx, bot + u * 3.5], u * .1, { alpha: .3 }); line([fx + fwid, top0 - u * 2], [fx + fwid, bot + u * 3.5], u * .1, { alpha: .3 });
      line([fx + fwid / 2, top0 - u * 3], [fx + fwid / 2, bot + u * 4], u * .1, { alpha: .35, red: 1 });
      for (let i = 0; i < 11; i++) {
        const fy = bot - (i + 1) * fh; rect(fx, fy, fwid, fh, u * .26);
        text(i === 10 ? 'FINALE' : `EP${String(i + 1).padStart(2, '0')}`, fx + u * 1.4, fy + fh * .7, Math.min(fh * .42, u * 2.1), { weight: 700, rot: 0 });
      }
      path([[fx - u * 1.4, top + u * .2], [fx + fwid / 2, top0 + u * .6], [fx + fwid + u * 1.4, top + u * .2]], u * .34);
      line([fx - u * 5, bot + u * .25], [fx + fwid + u * 7, bot], u * .6);
      hatch(fx - u * 4, bot + u * .7, fwid + u * 10, u * 1.8, u * .14, { alpha: .55 });
      hatch(fx + fwid * .42, bot - fh + u * .6, fwid * .55, fh - u * 1.2, u * .32, { red: 1 });
      arc(fx, bot, bot - top0, -Math.PI / 2, -Math.PI / 2 + (portrait ? .42 : .5), u * .12, { alpha: .4 });
      arrow(portrait ? [fx + fwid + u * 12, q.y + u * 4] : [tx - u * 2.5, q.lines[0].y - u * 1.2], [fx + fwid + u * 2, bot - fh * .5], portrait ? -.2 : .2, u * .55, { red: 1 });
      pageEnd(1.8);
    }
    // Page 3, the follow-up: tick, question mark, and one piece of advice erased and rewritten.
    {
      let y = portrait ? CH * .1 : CH * .17;
      y = para('The follow-up.', mx, y, u * 6.2, fw, { weight: 800 }).y + u * 5.6;
      y = para('Weeks later: did EP01’s advice work?', mx, y, u * 3.2, fw, { weight: 450 }).y + u * 8;
      const x0 = mx + u * 6.5, isz = u * 3.3, itw = portrait ? fw - u * 6.5 : fw * .6, gap = portrait ? u * 12.5 : u * 8;
      const items = ['Interview people who already pay to solve it.', 'Ask about the last time it happened, never the future.', 'Twenty conversations before any copy.'];
      const rows = items.map((s, i) => { const r = para(s, x0, y, isz, itw, { weight: 550, rot: i === 2 ? 0 : undefined }); const row = { y0: y, y1: r.y }; y = r.y + gap; return row; });
      const nx = portrait ? x0 : mx + fw * .7, ny = r => portrait ? r.y1 + u * 5.2 : r.y0, nsz = u * 2.9, nw = portrait ? fw - u * 6.5 : fw * .3;
      tick(mx + u * 2.4, rows[0].y0 - isz * .4, u * 3, u * .6, { red: 1 });
      para('worked. we held 14.', nx, ny(rows[0]), nsz, nw, { red: 1, weight: 600 });
      text('?', mx + u * 1.5, rows[1].y0 + isz * .05, isz * 1.3, { red: 1, weight: 800 });
      para('not tested yet.', nx, ny(rows[1]), nsz, nw, { red: 1, weight: 600 });
      const ww = measure('Twenty', 550, isz);
      erase(x0 - u * .5, rows[2].y0 - isz * .85, x0 + ww + u * .3, rows[2].y0 + isz * .2, u * 1.9, false);
      text('Twelve', x0, rows[2].y0, isz, { weight: 550, rot: 0 });
      para('revised: the patterns repeated after twelve.', nx, ny(rows[2]), nsz, nw, { red: 1, weight: 600 });
      text('EP01 results shown are sample content.', mx, portrait ? CH * .96 : CH * .93, u * (portrait ? 1.7 : 1.9), { weight: 400 });
      pageEnd(2);
    }
    // Page 4, the close. Leaves the bottom of the sheet clear for the real button.
    {
      let y = portrait ? CH * .17 : CH * .28;
      const big = fit('Episode 01', 800, u * 10.5, fw * .96);
      y = para('Episode 01', mx, y, big, fw, { weight: 800 }).y + big * .92;
      const o = text('is out.', mx, y, big, { weight: 800 });
      rule(mx, mx + o.tw, y + big * .16, u * .45, { red: 1 });
      y += big * .16 + u * 8.5;
      const f = para('Follow RITON from zero to its first paying customer.', mx, y, u * 3.3, portrait ? fw : fw * .55, { weight: 500 });
      const ax = portrait ? CW * .5 : mx + fw * .7, ay = portrait ? f.y + u * 8 : CH * .42;
      text('watch it here', ax - (portrait ? u * 10 : 0), ay, u * 3, { red: 1, weight: 650 });
      arrow([ax + u * (portrait ? 2 : 6), ay + u * 2.5], [CW * .5, CH * (portrait ? .9 : .83)], portrait ? -.25 : -.3, u * .6, { red: 1 });
      hold(3.2);
    }

    // sequence: insert pen-up travel between ops, track pencil/eraser end
    REST = portrait ? [CW * .96, CH * 1.05] : [CW * 1.03, CH * .97];
    OFF = [CW * 1.6, CH * 1.5];
    const segs = []; let pos = OFF, mode = 0;
    const move = (a, b, m0, m1, page) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) / CW; return { k: 'move', a, b, m0, m1, page, w: .1 + d * .8 + (m0 !== m1 ? .3 : 0), lift: 1 + d * 6 }; };
    for (const op of ops) {
      if (op.k === 'hold') { segs.push(move(pos, REST, mode, mode, op.page)); op.at = REST; op.mode = mode; segs.push(op); pos = REST; continue; }
      const m = op.k === 'erase' ? 1 : 0, mv = move(pos, op.a, mode, m, op.page); mv.intro = op.intro; segs.push(mv);
      op.mode = m; segs.push(op); pos = op.b; mode = m;
    }
    let t = 0; for (const s of segs) { s.t0 = t; t += s.w; s.t1 = t; }
    SEG = segs; TOTAL = t;
    INTRO = Math.max(...segs.filter(s => s.intro).map(s => s.t1));
    PAGE_START = []; LAND = [];
    for (const s of segs) if (PAGE_START[s.page] === undefined) PAGE_START[s.page] = s.t0;
    PAGE_START.push(TOTAL);
    for (let p = 0; p < 5; p++) { const first = segs.find(s => s.page === p && s.k !== 'move'); LAND[p] = p === 0 ? INTRO : first.t1 + .05; }
    // eraser crumbs, seeded per erase op so scrolling back un-sheds them
    const cr = rng(21);
    for (const s of segs) if (s.k === 'erase') {
      s.crumbs = []; const n = s.wipe ? 26 : 10;
      for (let i = 0; i < n; i++) { const f = (i + cr()) / n, L = f * s.len; let j = 1; while (j < s.cum.length - 1 && s.cum[j] < L) j++;
        const p0 = s.pts[j - 1], p1 = s.pts[j], g = (L - s.cum[j - 1]) / ((s.cum[j] - s.cum[j - 1]) || 1);
        s.crumbs.push({ f, x: lerp(p0[0], p1[0], g) + (cr() - .5) * s.width * 1.6, y: lerp(p0[1], p1[1], g) + (cr() - .2) * s.width * 1.2, r: cr() * 6.28, s: .6 + cr() * .8, c: cr() }); }
    }
  }

  // ---------- drawing the ink at story time P ----------
  function pointAt(s, t) {
    const L = s.len * t; let j = 1; while (j < s.cum.length - 1 && s.cum[j] < L) j++;
    const p0 = s.pts[j - 1], p1 = s.pts[j], g = clamp((L - s.cum[j - 1]) / ((s.cum[j] - s.cum[j - 1]) || 1), 0, 1);
    return [lerp(p0[0], p1[0], g), lerp(p0[1], p1[1], g)];
  }
  function strokeTo(s, t) {
    const L = s.len * t; ix.beginPath(); ix.moveTo(s.pts[0][0], s.pts[0][1]);
    for (let i = 1; i < s.pts.length; i++) {
      if (s.cum[i] <= L) ix.lineTo(s.pts[i][0], s.pts[i][1]);
      else { const g = (L - s.cum[i - 1]) / ((s.cum[i] - s.cum[i - 1]) || 1); ix.lineTo(lerp(s.pts[i - 1][0], s.pts[i][0], g), lerp(s.pts[i - 1][1], s.pts[i][1], g)); break; }
    }
    ix.stroke();
  }
  let inkAt = -1;
  function drawInk(P) {
    if (Math.abs(P - inkAt) < 1e-4) return; inkAt = P;
    ix.setTransform(1, 0, 0, 1, 0, 0); ix.clearRect(0, 0, CW, CH);
    // Start after the second-to-last finished wipe: only one page of ghosting can still show.
    let start = 0, wipes = 0;
    for (let i = SEG.length - 1; i >= 0; i--) { const s = SEG[i]; if (s.k === 'erase' && s.wipe && s.t1 <= P && ++wipes === 2) { start = i + 1; break; } }
    ix.lineCap = ix.lineJoin = 'round';
    for (let i = start; i < SEG.length; i++) {
      const s = SEG[i]; if (s.t0 >= P) break; const t = Math.min(1, (P - s.t0) / s.w);
      if (s.k === 'text') {
        ix.save(); ix.translate(s.x, s.y); ix.rotate(s.rot); ix.font = s.font; ix.fillStyle = PAT[s.col];
        if (t < 1) { ix.beginPath(); ix.rect(-s.size * .3, -s.size * 1.3, (s.tw + s.size * .3) * t + s.size * .05, s.size * 1.9); ix.clip(); }
        ix.fillText(s.str, 0, 0); ix.restore();
      } else if (s.k === 'path') { ix.globalAlpha = s.alpha; ix.strokeStyle = PAT[s.col]; ix.lineWidth = s.width; strokeTo(s, t); ix.globalAlpha = 1; }
      else if (s.k === 'erase') {   // leaves a faint ghost, like a real eraser
        // rows already passed clear as one even rectangle; the live scrub is clipped below them, so nothing erases twice
        const b = s.box, done = t >= 1 ? b[3] : clamp(pointAt(s, t)[1] - s.width * .5 - b[1], 0, b[3]);
        ix.globalCompositeOperation = 'destination-out'; ix.strokeStyle = ix.fillStyle = 'rgba(0,0,0,.985)'; ix.lineWidth = s.width;
        if (done > 0) ix.fillRect(b[0], b[1], b[2], done);
        if (t < 1) { ix.save(); ix.beginPath(); ix.rect(b[0] - s.width, b[1] + done, b[2] + 2 * s.width, CH); ix.clip(); strokeTo(s, t); ix.restore(); }
        ix.globalCompositeOperation = 'source-over';
      }
    }
    inkTex.needsUpdate = true;
  }
  // where the pencil touches at P: [x, y] in sheet pixels, lift in cm, flip 0 = lead, 1 = eraser
  function tipAt(P) {
    let i = 0; while (i < SEG.length - 1 && SEG[i].t1 < P) i++;
    const s = SEG[i], t = clamp((P - s.t0) / s.w, 0, 1);
    if (s.k === 'move') { const e = smooth(0, 1, t); return { x: lerp(s.a[0], s.b[0], e), y: lerp(s.a[1], s.b[1], e), lift: Math.sin(Math.PI * t) * s.lift, flip: lerp(s.m0, s.m1, smooth(.15, .85, t)), busy: 0 }; }
    if (s.k === 'hold') return { x: s.at[0], y: s.at[1], lift: 1.6 + Math.sin(t * Math.PI * 2) * .25, flip: s.mode, busy: 0 };
    if (s.k === 'text') { const n = s.str.length; return { x: s.x + s.tw * t, y: s.y - s.size * .32 + Math.sin(t * n * Math.PI * 2) * s.size * .2, lift: 0, flip: 0, busy: 1 }; }
    const p = pointAt(s, t); return { x: p[0], y: p[1], lift: 0, flip: s.mode, busy: 1 };
  }

  // ---------- the hand (right hand, palm down; local +Z = fingers, +X = thumb side) ----------
  const hand = new THREE.Group(), handBody = new THREE.Group(); hand.add(handBody); scene.add(hand);
  const skin = paint('#D9A47E', { shade: '#7A4434', gloss: .06 });   // warm flesh, shade into red-brown as in a sanguine study
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  function bone(a, b, r, mat = skin) {
    const g = inked(new THREE.CapsuleGeometry(r, a.distanceTo(b), 6, 16), mat);
    g.position.copy(a).add(b).multiplyScalar(.5); g.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize()); handBody.add(g);
  }
  {
    const palm = inked(new THREE.SphereGeometry(1, 32, 20), skin); palm.scale.set(3.6, 1.5, 4.2); handBody.add(palm);
    const F = [ // knuckle, mid, tip, radius
      [v(2.3, .4, 3.4), v(2.6, -.6, 6), v(2.3, -1.9, 7.4), .88],       // index, over the pencil
      [v(.7, .5, 3.8), v(.6, -1, 5.8), v(1.3, -2.4, 6), .88],          // middle, under it
      [v(-.9, .4, 3.5), v(-1, -1, 5.2), v(-.5, -2.1, 4.6), .83],       // ring, curled
      [v(-2.4, .2, 2.8), v(-2.7, -.9, 4.2), v(-2.2, -1.8, 3.8), .7],   // little finger
      [v(3, -.4, -.6), v(4.3, -.9, 2.6), v(3.2, -1.7, 5.4), 1.05],     // thumb
    ];
    for (const [a, b, c, r] of F) { bone(a, b, r); bone(b, c, r * .88); }
    bone(v(0, -.1, -2.4), v(0, .2, -9.5), 2.35);   // forearm
    const linen = paint('#D6CBB4', { shade: '#5E4C3C', gloss: .03 });   // a shirt sleeve, rolled
    const sl = inked(new THREE.CylinderGeometry(3.35, 3.8, 52, 28, 1, true), linen);
    sl.position.set(0, 1.4, -34); sl.rotation.x = Math.PI / 2 + .06; handBody.add(sl);
    const roll = inked(new THREE.TorusGeometry(3.3, .95, 14, 32), linen); roll.position.set(0, .4, -8.6); roll.scale.set(1, 1, 1.25); handBody.add(roll);
  }
  // pencil: built tip-down along +Y from 0 to L; the drafting pencil of a drawing office, lacquered green with a brass ferrule
  const L = 16.3;
  function pencil(body = '#24382C') {
    const g = new THREE.Group();
    const part = (geo, mat, y) => { const m = inked(geo, mat); m.position.y = y; g.add(m); return m; };
    const lead = new THREE.ConeGeometry(.14, .6, 12); lead.rotateX(Math.PI); part(lead, paint('#2A2624', { gloss: .3 }), .3);
    part(new THREE.CylinderGeometry(.42, .14, 1.7, 12), paint('#D2A97C', { shade: '#6E4C34' }), 1.45);
    part(new THREE.CylinderGeometry(.42, .42, 12, 6), paint(body, { shade: '#2E2A24', gloss: .35 }), 8.3);
    part(new THREE.CylinderGeometry(.45, .45, 1, 20), paint('#B48A4E', { shade: '#4A3420', gloss: .6 }), 14.8);
    part(new THREE.CylinderGeometry(.41, .41, 1.2, 20), paint('#B98A7C', { shade: '#5E3E36' }), 15.9);
    return g;
  }
  const Gh = v(2.3, -2.3, 6.2), AX = v(3, .6, 2).sub(Gh).normalize(), TIP = Gh.clone().addScaledVector(AX, -3.2);
  const holder = new THREE.Group(); holder.position.copy(TIP); holder.quaternion.setFromUnitVectors(Y, AX); handBody.add(holder);
  const pen = pencil(); holder.add(pen);
  const setFlip = (obj, f) => { const th = Math.PI * f; obj.rotation.x = th; obj.position.set(0, L / 2 - L / 2 * Math.cos(th), -L / 2 * Math.sin(th)); };

  // planar shadows: the same meshes squashed onto the desk along the light, one even umber glaze
  const SH = new THREE.Matrix4();
  { const l = LIGHT.clone().negate(), h = .03; SH.set(1, -l.x / l.y, 0, l.x * h / l.y, 0, 0, 0, h, 0, -l.z / l.y, 1, l.z * h / l.y, 0, 0, 0, 1); }
  function shadowOf(src) {
    const root = new THREE.Group(); root.matrixAutoUpdate = false; const c = src.clone(true);
    c.traverse(o => { if (o.isMesh) { o.material = shadowMat; o.renderOrder = 3; } }); root.add(c); scene.add(root); return { root, c };
  }
  const handShadow = shadowOf(handBody); handShadow.c.position.set(0, 0, 0);
  const shadowPen = handShadow.c.children[handBody.children.indexOf(holder)].children[0];

  // ---------- props: inkwell and quill, notes, a boxwood scale rule, dividers, the phone with the episode ----------
  const props = new THREE.Group(); scene.add(props);
  const label = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const brass = paint('#B48A4E', { shade: '#3E2A16', gloss: .7 });
  const well = new THREE.Group(); props.add(well);
  {
    const glass = paint('#231A14', { shade: '#0E0907', gloss: 1.1 });
    const part = (geo, mat, y) => { const m = inked(geo, mat); m.position.y = y; well.add(m); return m; };
    part(new THREE.CylinderGeometry(3.3, 3.6, 4.4, 40), glass, 2.2);
    part(new THREE.CylinderGeometry(1.4, 3.3, 1.3, 40), glass, 5.05);
    part(new THREE.CylinderGeometry(1.25, 1.3, 1, 28), brass, 6.2);
    const surf = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshBasicMaterial({ color: '#0B0705' })); surf.rotation.x = -Math.PI / 2; surf.position.y = 6.72; well.add(surf);
    // a quill resting in the well, leaning away from the sheet
    const quill = new THREE.Group(); quill.position.set(0, 4.5, 0); quill.rotation.set(-.55, 0, -.5); well.add(quill);
    const shaft = inked(new THREE.CylinderGeometry(.09, .14, 22, 10), paint('#E8DCC4', { shade: '#7A6A54' })); shaft.position.y = 9; quill.add(shaft);
    const vane = inked(new THREE.SphereGeometry(1, 24, 12), paint('#EFE6D4', { shade: '#6E6252', gloss: .02 })); vane.scale.set(1.5, 7.5, .1); vane.position.set(.6, 13, 0); quill.add(vane);
  }
  const notes = [['#E3D3B1', 'EP02', 'make people care']].map(([col, a, b], i) => {
    const tex = label(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h);
      const e = g.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w * .75); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(110,70,30,.3)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2E1F16'; g.font = '900 56px "Bodoni Moda"'; g.fillText(a, 24, 104); g.font = 'italic 600 38px "Cormorant Garamond"'; g.fillStyle = '#9E3E28'; g.fillText(b, 24, 168); });
    const m = inked(new THREE.BoxGeometry(7.6, .04, 7.6), paint(col, { map: tex, shade: '#7A6448', gloss: 0, sharp: 1 })); props.add(m); return m;
  });
  const ruler = inked(new THREE.BoxGeometry(30, .3, 3.4), paint('#C9A46A', { shade: '#5E4426', gloss: .25, map: label(1024, 116, (g, w, h) => {
    g.fillStyle = '#C9A46A'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(90,60,30,.12)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.fillStyle = '#2E1F16';
    for (let i = 0; i <= 300; i++) { const x = 8 + i * (w - 16) / 300, l = i % 10 ? (i % 5 ? 16 : 26) : 40; g.fillRect(x, 0, 1.5, l); if (i % 10 === 0 && i < 300) { g.font = '600 24px "Cormorant Garamond"'; g.fillText(i / 10, x + 4, 70); } }
  }) }));
  props.add(ruler);
  // brass dividers, legs a little open, lying flat
  const dividers = new THREE.Group(); props.add(dividers);
  {
    const steel = paint('#8C8A84', { shade: '#2E2C2A', gloss: .8 });
    for (const a of [-.07, .07]) { const leg = new THREE.Group(); leg.rotation.y = a; leg.position.y = .35; dividers.add(leg);
      const m = inked(new THREE.CylinderGeometry(.26, .32, 9, 10), brass); m.rotation.z = -Math.PI / 2; m.position.x = 5; leg.add(m);
      const p = inked(new THREE.ConeGeometry(.24, 3.2, 10), steel); p.rotation.z = -Math.PI / 2; p.position.x = 11.1; leg.add(p); }
    const hinge = inked(new THREE.CylinderGeometry(.75, .75, .8, 24), brass); hinge.position.y = .4; dividers.add(hinge);
  }
  const phone = new THREE.Group(); props.add(phone);
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uLabel: { value: label(512, 1024, (g, w, h) => {
      g.fillStyle = '#EFE4CC'; g.font = '900 150px "Bodoni Moda"'; g.fillText('EP01', 40, 196);
      g.font = 'italic 600 60px "Cormorant Garamond"'; ['Who would', 'actually pay', 'for this?'].forEach((l, i) => g.fillText(l, 46, 296 + i * 66));
      g.beginPath(); g.arc(w / 2, 760, 88, 0, 6.283); g.lineWidth = 5; g.strokeStyle = '#EFE4CC'; g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 26, 716); g.lineTo(w / 2 + 44, 760); g.lineTo(w / 2 - 26, 804); g.closePath(); g.fillStyle = '#EFE4CC'; g.fill();
    }) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    // a slow mesh gradient (after ruucm/shadergradient) in earth pigments: burnt sienna, ochre, verdigris
    fragmentShader: `uniform float uTime; uniform sampler2D uLabel; varying vec2 vUv;
vec3 hash3(vec2 p){ vec3 q = vec3(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3)), dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  float a = hash3(i).x, b = hash3(i+vec2(1,0)).x, c = hash3(i+vec2(0,1)).x, d = hash3(i+vec2(1,1)).x; return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
void main(){ vec2 p = vUv * vec2(1.2, 2.4); float t = uTime * .1;
  float n = noise(p * 1.4 + vec2(t, -t * .7)); float m = noise(p * 2.2 + n * 1.6 - t);
  vec3 col = mix(vec3(.45,.17,.09), vec3(.78,.55,.24), smoothstep(.25,.8,n)); col = mix(col, vec3(.12,.3,.29), smoothstep(.5,.9,m));
  col *= .62 + .38 * vUv.y;
  vec4 L = texture2D(uLabel, vUv); col = mix(col, L.rgb, L.a); gl_FragColor = vec4(col, 0.); }`,
  });
  {
    phone.add(inked(new THREE.BoxGeometry(7.6, .8, 15.4), paint('#1C1714', { shade: '#0A0807', gloss: .9 }))); phone.children[0].position.y = .4;
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 14.4), screenMat); sc.rotation.x = -Math.PI / 2; sc.position.y = .81; phone.add(sc);
  }
  let propShadow = null;
  function placeProps() {
    const P2 = (o, x, z, ry) => { o.position.set(x, 0, z); o.rotation.set(0, ry, 0); };
    if (!portrait) {
      P2(well, PW / 2 + 3.4, -PH / 2 + 3.2, 0); P2(notes[0], -PW / 2 - 2.4, -PH / 2 + 8.4, .16);
      P2(ruler, -6, PH / 2 + 2.6, -.035); P2(phone, -PW / 2 - 1.6, PH * .22, .18);
      P2(dividers, PW / 2 + 1.6, 1.5, -1.75);
    } else {
      P2(well, PW / 2 - 1.5, -PH / 2 - 6.2, 0); P2(phone, -PW * .22, -PH / 2 - 4.6, Math.PI / 2 + .1);
      P2(notes[0], PW / 2 - 2.5, PH / 2 + 3.4, -.18); P2(ruler, -PW * .3, PH / 2 + 2.3, .04);
      P2(dividers, -PW / 2 + 1, PH / 2 + 5.8, -.12);
    }
    props.updateMatrixWorld(true);
    if (propShadow) { scene.remove(propShadow.root); }
    propShadow = shadowOf(props); propShadow.c.position.set(0, 0, 0); propShadow.c.rotation.set(0, 0, 0);
    propShadow.root.matrix.copy(SH); propShadow.root.matrixWorldNeedsUpdate = true;
    // the phone's screen and the ink surface should not shade themselves
    propShadow.c.traverse(o => { if (o.isMesh && (o.geometry.type === 'PlaneGeometry' || o.geometry.type === 'CircleGeometry')) o.visible = false; });
  }

  // eraser crumbs
  const CRUMBS = 26;
  const crumbs = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.13, .34, 2, 6), paint('#A8908A', { shade: '#4E3E3A' }), CRUMBS);
  crumbs.frustumCulled = false; scene.add(crumbs);
  const dummy = new THREE.Object3D();
  function placeCrumbs(P) {
    let e = null; for (const s of SEG) { if (s.t0 > P) break; if (s.k === 'erase') e = s; }
    let n = 0;
    if (e) {
      const t = clamp((P - e.t0) / e.w, 0, 1), fade = 1 - smooth(0, 1.4, P - e.t1);
      for (const c of e.crumbs) { if (c.f > t || fade <= 0 || n >= CRUMBS) continue;
        c2w(c.x, c.y, .12, dummy.position); dummy.rotation.set(Math.PI / 2, 0, c.r); dummy.scale.setScalar(c.s * fade); dummy.updateMatrix(); crumbs.setMatrixAt(n++, dummy.matrix); }
    }
    crumbs.count = n; crumbs.instanceMatrix.needsUpdate = true;
  }

  // ---------- post: an oil-paint pass (Kuwahara) on everything but the sheet, then lamp light, varnish and canvas ----------
  let rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4, stencilBuffer: true });
  const post = new THREE.ShaderMaterial({
    uniforms: { tD: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uK: { value: 2 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D tD; uniform vec2 uRes; uniform float uK; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){ vec4 c0 = texture2D(tD, vUv); vec3 col = c0.rgb;
  if (c0.a > .01) {
    // a brush that wobbles: the sampling grid is turned by low-frequency noise, so strokes run in patches
    float a = vn(gl_FragCoord.xy / 90.) * 3.1416; mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec3 m0 = vec3(0.), m1 = m0, m2 = m0, m3 = m0, s0 = m0, s1 = m0, s2 = m0, s3 = m0;
    for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
      vec2 o = rot * vec2(float(i), float(j) * .55) * uK; vec3 c = texture2D(tD, vUv + o / uRes).rgb, c2 = c * c;
      if (i <= 0 && j <= 0) { m0 += c; s0 += c2; } if (i >= 0 && j <= 0) { m1 += c; s1 += c2; }
      if (i <= 0 && j >= 0) { m2 += c; s2 += c2; } if (i >= 0 && j >= 0) { m3 += c; s3 += c2; }
    }
    m0 /= 16.; m1 /= 16.; m2 /= 16.; m3 /= 16.;
    vec3 v0 = s0 / 16. - m0 * m0, v1 = s1 / 16. - m1 * m1, v2 = s2 / 16. - m2 * m2, v3 = s3 / 16. - m3 * m3;
    float e0 = v0.r + v0.g + v0.b, e1 = v1.r + v1.g + v1.b, e2 = v2.r + v2.g + v2.b, e3 = v3.r + v3.g + v3.b;
    vec3 k = m0; float e = e0; if (e1 < e) { k = m1; e = e1; } if (e2 < e) { k = m2; e = e2; } if (e3 < e) { k = m3; }
    col = mix(col, k, c0.a);
  }
  // window light from the top-left, falling into a warm dark: the chiaroscuro of the room
  vec2 q = (vUv - vec2(.3, .78)) * vec2(uRes.x / uRes.y, 1.);
  col *= mix(.42, 1.05, exp(-dot(q, q) * 1.05));
  // varnish: a warm, slightly yellowed film; shadows lifted toward umber, never black
  float l = dot(col, vec3(.299, .587, .114)); col = mix(vec3(l), col, .86) * vec3(1.03, .99, .89);
  col = mix(vec3(.05, .03, .02), vec3(1.), col);
  // canvas weave and pigment tooth, fixed to the picture plane like a real canvas
  vec2 g = gl_FragCoord.xy / max(uK * .9, 1.);
  float wv = sin(g.x * 2.1) * sin(g.y * 2.1);
  col *= 1. + wv * .022 + (vn(gl_FragCoord.xy * .7) - .5) * .05;
  vec2 cc = vUv - .5; col *= 1. - dot(cc, cc) * .55;
  gl_FragColor = vec4(col, 1.); }`,
    depthTest: false, depthWrite: false,
  });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, post); m.frustumCulled = false; postScene.add(m); }

  // ---------- sizing ----------
  const main = document.querySelector('main'), sections = [...main.querySelectorAll('section')];
  let vw = 0, vh = 0, dpr = Math.min(devicePixelRatio, 2), baseD = 60, unitPx = 200;
  function setup(keepFrac) {
    const frac = keepFrac ?? null;
    portrait = innerWidth / innerHeight < .85;
    if (portrait) { PW = 22; PH = 34; } else { PW = 42; PH = 29.7; }
    CW = portrait ? Math.min(1400, Math.ceil(innerWidth * dpr * 1.15 / 64) * 64) : Math.min(2048, Math.max(1280, Math.ceil(innerWidth * dpr / 128) * 128));
    CH = Math.round(CW * PH / PW);
    buildPaper(); layout(); placeProps(); inkAt = -1;
    unitPx = innerHeight * (portrait ? .2 : .17);
    sections.forEach((s, p) => { s.style.height = ((PAGE_START[p + 1] - Math.max(PAGE_START[p], p === 0 ? INTRO : 0)) * unitPx + (p === 4 ? innerHeight : 0)) + 'px'; });
    if (frac != null) scrollTo(0, (lerp(INTRO, TOTAL, frac) - INTRO) * unitPx);
  }
  function resize() {
    const w = innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === vw && Math.abs(h - vh) < 2) return;
    const flipped = vw && (w / h < .85) !== portrait;
    vw = w; vh = h;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    rt.setSize(Math.round(w * dpr), Math.round(h * dpr)); post.uniforms.uRes.value.set(w * dpr, h * dpr);
    post.uniforms.uK.value = 2.8 * dpr;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const tn = Math.tan(THREE.MathUtils.degToRad(15)), m = portrait ? 1.08 : 1.14;
    baseD = Math.max(PH * m / (2 * tn), PW * m / (2 * tn * camera.aspect));
    if (flipped) { setup(clamp((sv - INTRO) / (TOTAL - INTRO), 0, 1)); resize.again = true; }
  }

  // ---------- scroll ----------
  const lenis = RM ? null : new Lenis({ autoRaf: false, smoothWheel: true, lerp: .09, wheelMultiplier: .9 });
  const scrollP = () => INTRO + (lenis ? lenis.scroll : scrollY) / unitPx;
  const goTo = P => { const y = Math.max(0, (P - INTRO) * unitPx); lenis ? lenis.scrollTo(y, { duration: 1.8, easing: t => 1 - Math.pow(1 - t, 4) }) : scrollTo(0, y); };
  const tabs = [...document.querySelectorAll('.chapters button')], fills = tabs.map(t => t.querySelector('.fill'));
  tabs.forEach((b, i) => b.addEventListener('click', () => goTo(LAND[i])));
  document.querySelectorAll('a[href="#watch"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); goTo(TOTAL); }));
  document.querySelector('a[href="#top"]').addEventListener('click', e => { e.preventDefault(); goTo(INTRO); });
  const hint = document.querySelector('.hint'), cta = document.getElementById('cta');
  let mxp = 0, myp = 0;
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => { mxp = e.clientX / innerWidth * 2 - 1; myp = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // camera per page: zoom, offset (fraction of sheet), tilt, roll. Small dutch angles, a push in for the close.
  const KEYS = [
    { z: 1, ox: 0, oz: .01, tilt: .2, roll: -.008 },
    { z: 1.03, ox: .015, oz: 0, tilt: .26, roll: .01 },
    { z: 1, ox: -.01, oz: 0, tilt: .22, roll: -.006 },
    { z: 1.02, ox: .01, oz: .01, tilt: .18, roll: .008 },
    { z: 1.02, ox: 0, oz: .02, tilt: .28, roll: -.01 },
  ];
  const cam = { z: 1, ox: 0, oz: 0, tilt: .2, roll: 0 };
  function camKey(P) {
    let p = 0; while (p < 4 && P >= PAGE_START[p + 1]) p++;
    const a = KEYS[p], b = KEYS[Math.min(4, p + 1)], span = PAGE_START[p + 1] - PAGE_START[p];
    const f = smooth(.82, 1, (P - PAGE_START[p]) / span);
    for (const k in cam) cam[k] = lerp(a[k], b[k], f);
    return { p, f: (P - PAGE_START[p]) / span };
  }

  // ---------- loop ----------
  setup(); resize();
  let sv = 0, introT = RM ? 1e9 : 0, last = performance.now(), acc = 1, slow = 0, slowT = 0;
  const tipW = new THREE.Vector3(), follow = new THREE.Vector3(), tgt = new THREE.Vector3(), S = new THREE.Vector3();
  const qYaw = new THREE.Quaternion(), qRoll = new THREE.Quaternion().setFromAxisAngle(Z, .2), tmp = new THREE.Vector3();
  const HS = () => portrait ? .82 : 1.05;   // hand scale against the sheet

  function poseHand(P) {
    const tp = tipAt(P);
    c2w(tp.x, tp.y, .02 + tp.lift, tipW);
    S.set(PW * (portrait ? .75 : .85), 0, PH * (portrait ? .95 : 1.15));   // the shoulder, off the bottom-right edge
    const yaw = Math.atan2(tipW.x - S.x, tipW.z - S.z);
    qYaw.setFromAxisAngle(Y, yaw); hand.quaternion.copy(qYaw).multiply(qRoll);
    hand.scale.setScalar(HS());
    tmp.copy(TIP).multiplyScalar(HS()).applyQuaternion(hand.quaternion);
    hand.position.copy(tipW).sub(tmp);
    setFlip(pen, tp.flip);
    hand.updateMatrixWorld(true);
    if (shadowPen) setFlip(shadowPen, tp.flip);
    handShadow.root.matrix.multiplyMatrices(SH, hand.matrixWorld); handShadow.root.matrixWorldNeedsUpdate = true;
    return tp;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    lenis?.raf(now);
    resize(); if (resize.again) { resize.again = false; vw = 0; resize(); }
    introT += dt * INTRO / 2.8;
    const target = clamp(introT < INTRO ? Math.min(introT, scrollP()) : scrollP(), 0, TOTAL);
    sv = RM ? target : sv + (target - sv) * (1 - Math.exp(-dt * 6));
    U.uTime.value = now / 1000;

    // the hand moves every frame; the ink sheet re-uploads at 30fps, which the eye reads as continuous
    poseHand(sv); placeCrumbs(sv);
    acc += dt;
    if (acc >= 1 / 30 || RM) { acc = RM ? 0 : acc % (1 / 30); drawInk(sv); }

    // camera
    const { p, f } = camKey(sv);
    follow.lerp(tipW, 1 - Math.exp(-dt * 2));
    const D = baseD / cam.z;
    tgt.set(cam.ox * PW + follow.x * .05 + mxp * .5, 0, cam.oz * PH + follow.z * .04 + myp * .35);
    camera.position.set(tgt.x, D * Math.cos(cam.tilt), tgt.z + D * Math.sin(cam.tilt));
    camera.up.set(Math.sin(cam.roll), 0, -Math.cos(cam.roll)); camera.lookAt(tgt);
    camera.updateMatrixWorld();
    U.uL.value.copy(LIGHT).transformDirection(camera.matrixWorldInverse);

    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(postScene, postCam);

    // DOM
    tabs.forEach((b, i) => { if (i === p) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); fills[i].style.transform = `scaleX(${i < p ? 1 : i === p ? clamp(f, 0, 1) : 0})`; });
    hint.style.opacity = (lenis ? lenis.scroll : scrollY) > 40 ? 0 : 1;
    cta.classList.toggle('on', sv > LAND[4] + 2);

    // drop resolution if frames run long for a second
    slowT += dt; if (dt > .022) slow++;
    if (slowT > 1) { if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr - .25); vw = 0; } slow = 0; slowT = 0; }
  }
  window.__gz = { ink: inkCv, get sv() { return sv; }, get total() { return TOTAL; }, get land() { return LAND; }, get pages() { return PAGE_START; }, get intro() { return INTRO; }, unitPx: () => unitPx };
  // compile every shader before the first scroll
  renderer.compile(scene, camera); renderer.compile(postScene, postCam);
  requestAnimationFrame(frame);
}
