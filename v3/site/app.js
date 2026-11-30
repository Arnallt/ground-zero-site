// Ground Zero v3: the acrylic sculpture. One fixed WebGL scene behind the page.
// Scroll (scroll-craft's --sc-p on each act) drives the story time `s` from 0 to 4.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const backOut = (x) => { x = clamp01(x); const c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const lerp = (a, b, t) => a + (b - a) * t;

const EPISODES = [
  'Who would actually pay for this?', 'How do you make people care about what you’re building?',
  'Can posting on LinkedIn actually build a business?', 'How do you get people talking about your business?',
  'How do you get into rooms you’re not invited to?', 'Can you get customers by messaging strangers?',
  'What makes someone say yes?', 'How much should you charge?',
  'What should a founder actually spend their time on?', 'Can we get someone to pay for this?', 'Did we make it?',
];
const C = { orange: '#FF5A1F', black: '#120F0D', frost: '#DCE2DF', tar: '#1A0F0A', bone: '#F2EDE6' };

const canvas = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-gl');
}
if (renderer) start();

function start() {
  const mobile = () => innerWidth <= 860;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  if ('transmissionResolutionScale' in renderer) renderer.transmissionResolutionScale = mobile() ? 0.6 : 0.85;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.orange);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 1.25;
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(-3, 5, 4);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  scene.add(camera);

  // ---------- giant type behind the blocks (drawn to a canvas, refracted by the acrylic) ----------
  const TEXT_DIST = 16;
  const planes = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaTest: 0.5, toneMapped: false }));
    m.position.z = -TEXT_DIST;
    m.renderOrder = -1;
    m.visible = false;
    camera.add(m);
    return { m, key: '' };
  });
  let front = 0;

  // Every word is painted once and kept as its own texture, so changing episode never repaints or re-uploads mid-scroll.
  const cache = new Map();
  function texFor(want) {
    let t = cache.get(want.key);
    if (t) return t;
    const cv = document.createElement('canvas');
    paint(cv, want.lines, want.color, want.align, want.region);
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(want.key, t);
    return t;
  }
  function flushText() {
    cache.forEach((t) => t.dispose());
    cache.clear();
    planes.forEach((p) => (p.key = ''));
    const H = 2 * TEXT_DIST * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    planes.forEach((p) => p.m.scale.set(H * camera.aspect, H, 1));
  }
  function warmText() {
    // paint and upload the remaining words while the browser is idle
    const keys = [0.5, ...EPISODES.map((_, i) => 1.5 + i * 0.001), 2.5, 3.5].map((s, i) => textFor(s, Math.max(0, i - 1)));
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    const next = () => { const w = keys.shift(); if (!w) return; if (!cache.has(w.key)) renderer.initTexture(texFor(w)); idle(next); };
    idle(next);
  }

  function paint(cv, lines, color, align, region = [0, 1]) {
    const px = Math.min(2048, Math.round(vw * Math.min(devicePixelRatio, 2)));
    cv.width = px; cv.height = Math.round(px / camera.aspect);
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-2px';
    ctx.font = '860 100px Mona';
    if (!lines.length) return;
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const lh = 0.84;
    const rw = cv.width * (region[1] - region[0]), rx = cv.width * region[0];
    let size = (rw * 0.94) / widest * 100;
    size = Math.min(size, (cv.height * (align === 'top' ? 0.6 : 0.86)) / (lines.length * lh));
    ctx.font = `860 ${size}px Mona`;
    const block = lines.length * size * lh;
    const top = align === 'top' ? cv.height * 0.07 : align === 'bottom' ? cv.height * 0.93 - block : (cv.height - block) / 2;
    lines.forEach((l, i) => {
      const w = ctx.measureText(l).width;
      ctx.fillText(l, rx + (rw - w) / 2, top + size * 0.78 + i * size * lh);
    });
  }

  function textFor(s, ep) {
    if (s < 0.85) return { key: 'hero', lines: ['GROUND', 'ZERO'], color: C.tar, align: 'top' };
    if (s < 2.08) return { key: 'ep' + ep, lines: [String(ep + 1).padStart(2, '0')], color: C.orange, align: 'mid', region: mobile() ? [0.04, 0.96] : [0.4, 1] };
    if (s < 3.08) return { key: 'test', lines: ['TESTED'], color: '#C9D1CD', region: mobile() ? [0, 1] : [0.5, 1], align: mobile() ? 'bottom' : 'mid' };
    return { key: 'close', lines: [], color: C.orange };
  }

  // ---------- the blocks ----------
  const BW = 1.6, BH = 0.56, BD = 0.8;
  const body = new RoundedBoxGeometry(BW, BH, BD, 5, 0.07);
  const stud = new THREE.CylinderGeometry(0.2, 0.2, 0.13, 40);
  const acrylic = (opts) => new THREE.MeshPhysicalMaterial({
    color: '#ffffff', metalness: 0, roughness: 0.02, transmission: 1, thickness: 1.1, ior: 1.49, dispersion: 0.25,
    specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4, ...opts,
  });
  const clear = acrylic({ attenuationColor: new THREE.Color('#d2efe4'), attenuationDistance: 4 });
  const fluoro = acrylic({ color: '#ff8a55', attenuationColor: new THREE.Color('#ff3d00'), attenuationDistance: 0.75 });
  const frosted = acrylic({ roughness: 0.32, attenuationColor: new THREE.Color('#d8e6ef'), attenuationDistance: 3 });

  // brick bond: 2, 1, 2, 1, 2, 1, 2 = 11 blocks
  const ROWS = [[-0.8, 0.8], [0], [-0.8, 0.8], [0], [-0.8, 0.8], [0], [-0.8, 0.8]];
  const stackPose = [];
  ROWS.forEach((row, r) => row.forEach((x) => stackPose.push(new THREE.Vector3(x, r * BH - (ROWS.length * BH) / 2 + BH / 2, 0))));

  const sculpture = new THREE.Group();
  scene.add(sculpture);
  const heroPose = [
    { p: new THREE.Vector3(-3.1, -0.1, 1.2), r: new THREE.Euler(0.55, 0.7, 0.25) },
    { p: new THREE.Vector3(2.4, -0.95, 1.2), r: new THREE.Euler(-0.35, -1.0, -0.4) },
    { p: new THREE.Vector3(0.9, 0.55, 0.9), r: new THREE.Euler(0.25, 0.3, -0.15) },
  ];
  const blocks = stackPose.map((sp, i) => {
    const mat = i === 0 ? fluoro : i === stackPose.length - 1 ? frosted : clear;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(body, mat));
    [-0.4, 0.4].forEach((x) => { const s = new THREE.Mesh(stud, mat); s.position.set(x, BH / 2 + 0.065, 0); g.add(s); });
    sculpture.add(g);
    return { g, sp, hp: heroPose[i] };
  });

  // ---------- story time from the acts ----------
  const acts = [...document.querySelectorAll('[data-sc-act]')];
  const prog = (el) => parseFloat(el.style.getPropertyValue('--sc-p')) || 0;
  const epQ = document.querySelector('.ep-q'), epNo = document.querySelector('.ep-no b'), epSt = document.querySelector('.ep-st');
  const strike = document.getElementById('strike');

  // camera/composition keyframes along s
  const K = [
    { s: 0.0, dist: 1, sx: 0, my: 0, ms: 1, yaw: 0.15, bg: C.orange },
    { s: 0.55, dist: 1, sx: 0, my: 0, ms: 1, yaw: 0.15, bg: C.orange },
    { s: 1.1, dist: 1.25, sx: 0.35, my: 0.35, ms: 0.85, yaw: 0.5, bg: C.black },
    { s: 1.95, dist: 1.25, sx: 0.35, my: 0.35, ms: 0.85, yaw: -0.45, bg: C.black },
    { s: 2.25, dist: 1.25, sx: 1, my: -1.9, ms: 0.6, yaw: -0.7, bg: C.frost },
    { s: 2.95, dist: 1.25, sx: 1, my: -1.9, ms: 0.6, yaw: -1.0, bg: C.frost },
    { s: 3.2, dist: 1.2, sx: 0.9, my: 1.5, ms: 0.62, yaw: -2.75, bg: C.orange },
    { s: 4.0, dist: 1.2, sx: 0.9, my: 1.5, ms: 0.62, yaw: -3.05, bg: C.orange },
  ];
  const cA = new THREE.Color(), cB = new THREE.Color();
  function at(s) {
    let i = 0;
    while (i < K.length - 2 && s > K[i + 1].s) i++;
    const a = K[i], b = K[i + 1], t = smooth((s - a.s) / (b.s - a.s));
    const o = {};
    for (const k of ['dist', 'sx', 'my', 'ms', 'yaw']) o[k] = lerp(a[k], b[k], t);
    o.bg = cA.set(a.bg).lerp(cB.set(b.bg), t);
    return o;
  }

  // ---------- sizing ----------
    // Size from the canvas (100lvh), not innerHeight: a phone's address bar showing or
  // hiding then changes nothing, so there is no resize, repaint or jump mid-scroll.
  let vw = 0, vh = 0, baseDist = 10, dprCap = mobile() ? 1.5 : 1.75;
  function resize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!force && w === vw && Math.abs(h - vh) < 2) return;
    const widthChanged = w !== vw;
    vw = w; vh = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // fit the finished sculpture (about 3.4 wide, 4.4 tall) with room for copy
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitH = 5.4 / (2 * tanH);
    const fitW = (mobile() ? 4.4 : 7.5) / (2 * tanH * camera.aspect);
    baseDist = Math.max(fitH, fitW) * 0.8;
    flushText();
    if (widthChanged && started) warmText();
  }
  let started = false, rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 150); });
  resize(true);

  // ---------- pointer ----------
  let mx = 0, my = 0, smx = 0, smy = 0;
  if (fine && !reduce) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; });

  let lastEp = -1, fade = 1;
  const clock = new THREE.Clock();
  const MOB = new THREE.Vector3(0.42, 1.6, 1), ONE = new THREE.Vector3(1, 1, 1);
  const tmp = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eStack = new THREE.Euler();

  let sv = 0, lastHex = '', slow = 0, frames = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    // Scroll sets a target; the scene glides to it (critically damped), so wheel
    // notches and trackpad jitter never reach the blocks as steps.
    const target = acts.reduce((a, el) => a + prog(el), 0);
    sv = reduce ? target : lerp(sv, target, 1 - Math.exp(-dt * 7.5));
    if (Math.abs(target - sv) < 0.0004) sv = target;
    const s = sv, pb = clamp01(s - 1), pt = clamp01(s - 2);
    const k = at(s);

    scene.background.copy(k.bg);
    const hex = k.bg.getHexString();
    if (hex !== lastHex) { document.body.style.backgroundColor = '#' + hex; lastHex = hex; }

    // blocks: hero float, then drop into the stack one per episode
    const n = blocks.length;
    let ep = 0;
    blocks.forEach((b, i) => {
      const a = (i / n) * 0.86, t = reduce ? smooth((pb - a) / 0.1) : backOut((pb - a) / 0.1);
      if (pb >= a + 0.02) ep = i;
      const from = b.hp ? tmp.copy(b.hp.p).multiply(mobile() ? MOB : ONE) : tmp.set(b.sp.x, b.sp.y + 6.5, 0);
      const bob = b.hp && !reduce ? Math.sin(time * 0.8 + i * 2) * 0.08 : 0;
      b.g.position.set(lerp(from.x, b.sp.x, t), lerp(from.y + bob, b.sp.y, t), lerp(from.z, b.sp.z, t));
      if (b.hp) {
        eStack.set(b.hp.r.x + (reduce ? 0 : Math.sin(time * 0.35 + i) * 0.12), b.hp.r.y + (reduce ? 0 : time * 0.12), b.hp.r.z);
        q1.setFromEuler(eStack); q2.identity();
        b.g.quaternion.copy(q1).slerp(q2, t);
      } else {
        b.g.quaternion.setFromEuler(eStack.set(0, (1 - t) * 1.2, 0));
      }
      b.g.visible = !!b.hp || t > 0.001;
    });

    // composition
    smx = lerp(smx, mx, 1 - Math.pow(0.001, dt)); smy = lerp(smy, my, 1 - Math.pow(0.001, dt));
    if (mobile()) { sculpture.position.set(0, k.my, 0); sculpture.scale.setScalar(k.ms); }
    else { sculpture.position.set(k.sx * 2.1, 0, 0); sculpture.scale.setScalar(1); }
    sculpture.rotation.set(smy * 0.12, k.yaw + smx * 0.35 + (s > 3.2 && !reduce ? time * 0.05 : 0), 0);
    camera.position.set(0, 0, baseDist * k.dist);
    camera.lookAt(0, 0, 0);
    // the type always sits 6 units behind the sculpture, scaled to fill the frame at that depth
    const td = baseDist * k.dist + 6, th = 2 * td * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    planes.forEach((pl) => { pl.m.position.z = -td; pl.m.scale.set(th * camera.aspect, th, 1); });

    // episode ticker
    if (ep !== lastEp) {
      lastEp = ep;
      epNo.textContent = ep === n - 1 ? 'FINALE' : 'EP' + String(ep + 1).padStart(2, '0');
      epQ.textContent = EPISODES[ep];
      epSt.textContent = ep === 0 ? 'Out now' : 'Coming';
      epSt.classList.toggle('out', ep === 0);
    }

    // giant type, crossfaded between two planes
    const want = textFor(s, ep);
    const fr = planes[front], bk = planes[1 - front];
    if (fr.key !== want.key) {
      if (bk.key !== want.key) { bk.m.material.map = texFor(want); bk.m.material.needsUpdate = true; bk.key = want.key; }
      front = 1 - front; fade = 0;
    }
    fade = Math.min(1, fade + dt / (reduce ? 0.01 : 0.42));
    planes[front].m.visible = true;
    planes[1 - front].m.visible = false;
    planes[front].m.position.y = -(1 - backOut(fade)) * planes[front].m.scale.y * 0.06;

    // the revised advice gets struck
    strike.style.transform = `scaleX(${smooth((pt - 0.58) / 0.14)})`;

    renderer.render(scene, camera);

    // adaptive resolution: if a device can't hold ~45fps, drop pixel ratio a step (never below 1)
    frames++;
    if (dt > 0.022) slow++;
    if (frames === 90) {
      if (slow > 30 && dprCap > 1) { dprCap = Math.max(1, dprCap - 0.25); resize(true); }
      frames = slow = 0;
    }
    requestAnimationFrame(frame);
  }
  document.fonts.load('860 100px Mona').finally(() => { flushText(); started = true; requestAnimationFrame(frame); warmText(); });
}
