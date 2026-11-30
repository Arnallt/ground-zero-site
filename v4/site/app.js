// Ground Zero v4: the building, drawn in white line on cyanotype, one floor per episode.
// Only Episode 01's floor is real: concrete and red-oxide steel. Story time `s` (0 to 5)
// is the sum of each act's --sc-p (scroll-craft), damped so the scene glides.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import Lenis from './vendor/lenis.module.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const mobile = () => innerWidth <= 860;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const EPISODES = [
  'Who would actually pay for this?', 'How do you make people care about what you’re building?',
  'Can posting on LinkedIn actually build a business?', 'How do you get people talking about your business?',
  'How do you get into rooms you’re not invited to?', 'Can you get customers by messaging strangers?',
  'What makes someone say yes?', 'How much should you charge?',
  'What should a founder actually spend their time on?', 'Can we get someone to pay for this?', 'Did we make it?',
];
const COL = { blue: '#0D2F5C', line: '#EAF2FF', yellow: '#F2B705', oxide: '#8F3A1B' };

// ---------------- scrolling: inertial wheel, native touch, chapter rail ----------------
const acts = [...document.querySelectorAll('[data-sc-act]')];
const lenis = reduce ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: { duration: 1.8 }, autoRaf: false });
// where each chapter button lands inside its act (0 = start of the pin, 1 = end)
const LAND = [0, 0.04, 0.8, 0.86, 1];
const actY = (i, f) => { const a = acts[i]; return a.offsetTop + Math.max(0, a.offsetHeight - innerHeight) * f + 1; };
const railBtns = [...document.querySelectorAll('.rail button')];
railBtns.forEach((b) => b.addEventListener('click', () => {
  const y = actY(+b.dataset.go, LAND[+b.dataset.go]);
  if (lenis) lenis.scrollTo(y, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else scrollTo(0, y);
}));
const bar = document.querySelector('.rail .bar i');

// ---------------- textures as bitmaps ----------------
// Grain and stamp roughness are painted once into small canvases. SVG turbulence filters
// looked the same but Chrome re-rasterised them on the GPU mid-scroll (a ~190ms stall).
function bitmap(w, h, alpha, rgb) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), img = x.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const o = i * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = rgb; img.data[o + 3] = alpha(Math.random()); }
  x.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}
document.documentElement.style.setProperty('--grain', bitmap(220, 220, (r) => (r > 0.8 ? (r - 0.8) * 260 : 0), 255));
document.documentElement.style.setProperty('--rough', bitmap(120, 60, (r) => (r < 0.16 ? 0 : 255), 0));

// ---------------- DOM hooks ----------------
const prog = (el) => parseFloat(el.style.getPropertyValue('--sc-p')) || 0;
const epQ = document.querySelector('.ep-q'), epNo = document.querySelector('.ep-no b'), epSt = document.querySelector('.ep-st');
const rows = [...document.querySelectorAll('.report li[data-at]')];
const marksEl = document.querySelector('.marks');
const marks = EPISODES.map((_, i) => {
  const s = document.createElement('span');
  s.textContent = `+${((i + 1) * 3).toFixed(2)}  ${i === 10 ? 'ROOF' : 'EP' + String(i + 1).padStart(2, '0')}`;
  marksEl.appendChild(s);
  return s;
});

// ---------------- WebGL ----------------
const canvas = document.getElementById('scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.documentElement.classList.add('no-gl'); }

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
let tick = () => {};
if (renderer) build();

// One loop drives Lenis and the scene, so scroll and render never drift apart.
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now;
  if (lenis) lenis.raf(now);
  tick(dt, now / 1000);
  requestAnimationFrame(loop);
}
document.fonts.load('800 100px Stencil').finally(() => requestAnimationFrame(loop));

function build() {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  scene.background = new THREE.Color(COL.blue);
  scene.fog = new THREE.Fog(COL.blue, 34, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#0D2F5C', 1.1));
  const sun = new THREE.DirectionalLight('#ffd8a0', 2.6);
  sun.position.set(8, 12, 9);
  scene.add(sun);

  const lineMat = (o = {}) => new THREE.LineBasicMaterial({ color: COL.line, transparent: true, opacity: 0.92, fog: true, ...o });
  const segs = (pts) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); return g; };
  const rect = (y, x0, x1, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z0], [x1, y, z1], [x1, y, z1], [x0, y, z1], [x0, y, z1], [x0, y, z0]];

  // ground: survey grid, site boundary, footprint
  const g1 = new THREE.GridHelper(80, 40, COL.line, COL.line); g1.material.transparent = true; g1.material.opacity = 0.16; scene.add(g1);
  const g2 = new THREE.GridHelper(80, 160, COL.line, COL.line); g2.material.transparent = true; g2.material.opacity = 0.05; g2.position.y = -0.01; scene.add(g2);
  const site = new THREE.LineSegments(segs(rect(0.02, -8, 8, -6, 6)), new THREE.LineDashedMaterial({ color: COL.yellow, dashSize: 0.5, gapSize: 0.3, fog: true }));
  site.computeLineDistances(); scene.add(site);

  // ---- the building, as linework: one floor per episode ----
  const XS = [-3, 0, 3], ZS = [-2, 2], N = EPISODES.length;
  function floorPts(first) {
    const p = [];
    XS.forEach((x) => ZS.forEach((z) => p.push([x, 0, z], [x, 1, z])));
    p.push(...rect(1, -3, 3, -2, 2), ...rect(0.9, -3, 3, -2, 2));
    p.push([0, 1, -2], [0, 1, 2], [-3, 1, 0], [3, 1, 0]);
    p.push([-3, 0, 2], [0, 1, 2], [0, 0, 2], [-3, 1, 2]); // cross bracing, front left bay
    p.push([0, 0, -2], [3, 1, -2], [3, 0, -2], [0, 1, -2]); // back right bay
    if (first) p.push(...rect(0, -3, 3, -2, 2));
    return p;
  }
  const floors = [];
  for (let i = 0; i < N; i++) {
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), i);
    const mat = i === 0 ? lineMat({ clippingPlanes: [plane] })
      : new THREE.LineDashedMaterial({ color: COL.line, dashSize: 0.16, gapSize: 0.1, transparent: true, opacity: 0.8, fog: true, clippingPlanes: [plane] });
    const ls = new THREE.LineSegments(segs(floorPts(i === 0)), mat);
    if (i > 0) ls.computeLineDistances();
    ls.position.y = i;
    scene.add(ls);
    floors.push({ ls, plane, mat });
  }
  // the plotter head: a yellow rectangle that rides up the floor being drawn
  const head = new THREE.LineSegments(segs(rect(0, -3.3, 3.3, -2.3, 2.3)), lineMat({ color: COL.yellow, opacity: 1 }));
  scene.add(head);

  // ---- Episode 01, built: concrete and red-oxide steel ----
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d'); cx.fillStyle = '#b4afa5'; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const v = Math.random(); cx.fillStyle = v < 0.5 ? `rgba(60,58,54,${Math.random() * 0.35})` : `rgba(235,232,225,${Math.random() * 0.3})`; const r = Math.random() * 1.8; cx.fillRect(Math.random() * 256, Math.random() * 256, r, r); }
  const concreteTex = new THREE.CanvasTexture(cv); concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping; concreteTex.repeat.set(3, 2); concreteTex.colorSpace = THREE.SRGBColorSpace;
  const buildPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);
  const concrete = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.93, metalness: 0, clippingPlanes: [buildPlane] });
  const steel = new THREE.MeshStandardMaterial({ color: COL.oxide, roughness: 0.55, metalness: 0.35, clippingPlanes: [buildPlane] });
  const built = new THREE.Group(); scene.add(built);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); built.add(b); return b; };
  box(6.8, 0.28, 4.8, concrete, 0, -0.14, 0);
  box(6.4, 0.16, 4.4, concrete, 0, 0.98, 0);
  XS.forEach((x) => ZS.forEach((z) => box(0.2, 1, 0.2, steel, x, 0.5, z)));
  box(6.2, 0.2, 0.14, steel, 0, 0.82, -2); box(6.2, 0.2, 0.14, steel, 0, 0.82, 2);
  box(0.14, 0.2, 4.2, steel, -3, 0.82, 0); box(0.14, 0.2, 4.2, steel, 3, 0.82, 0); box(0.14, 0.2, 4.2, steel, 0, 0.82, 0);
  [[-1.5, 2, 0.32], [1.5, -2, -0.32]].forEach(([x, z, r]) => [r, -r].forEach((rz) => { const b = box(3.35, 0.06, 0.06, steel, x, 0.45, z); b.rotation.z = rz * 0.97; }));
  const scan = new THREE.LineSegments(segs(rect(0, -3.5, 3.5, -2.5, 2.5)), lineMat({ color: COL.yellow, opacity: 1 }));
  scene.add(scan);

  // ---- tower crane, in line ----
  const crane = new THREE.Group(); crane.position.set(7.5, 0, -3.5); scene.add(crane);
  const H = 15, w = 0.35, mp = [];
  [[-w, -w], [w, -w], [w, w], [-w, w]].forEach(([x, z]) => mp.push([x, 0, z], [x, H, z]));
  for (let y = 0; y < H; y += 0.7) { mp.push([-w, y, -w], [w, y + 0.7, -w], [w, y, w], [-w, y + 0.7, w], [-w, y, w], [-w, y + 0.7, -w], [w, y, -w], [w, y + 0.7, w]); }
  crane.add(new THREE.LineSegments(segs(mp), lineMat({ opacity: 0.75 })));
  const slew = new THREE.Group(); slew.position.y = H; crane.add(slew);
  const jp = [];
  const J0 = -4, J1 = 13;
  jp.push([J0, 0, -0.3], [J1, 0, -0.3], [J0, 0, 0.3], [J1, 0, 0.3], [J0, 0.9, 0], [J1 - 2, 0.9, 0]);
  for (let x = J0; x < J1 - 2; x += 0.9) jp.push([x, 0, -0.3], [x + 0.45, 0.9, 0], [x + 0.45, 0.9, 0], [x + 0.9, 0, 0.3]);
  jp.push([0, 0, 0], [0, 2.6, 0], [0, 2.6, 0], [J1, 0, 0], [0, 2.6, 0], [J0, 0, 0]);
  slew.add(new THREE.LineSegments(segs(jp), lineMat({ opacity: 0.8 })));
  slew.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.4, 1, 1)), lineMat({ color: COL.yellow })).translateX(J0 + 0.6).translateY(-0.5));
  const trolley = new THREE.Group(); slew.add(trolley);
  const hookLine = new THREE.Line(segs([[0, 0, 0], [0, -1, 0]]), lineMat({ opacity: 0.7 }));
  trolley.add(hookLine);
  const hookBlock = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.8, 0.4, 0.4)), lineMat({ color: COL.yellow }));
  trolley.add(hookBlock);

  // ---------------- camera keyframes along s ----------------
  // r radius, az azimuth, h height, ly look-at y, sh = shift the image right (fraction of width)
  const K = [
    { s: 0, r: 36, az: 0.95, h: 13, ly: 4.5, sh: 0.12 },
    { s: 0.55, r: 35, az: 0.88, h: 12.5, ly: 4.5, sh: 0.12 },
    { s: 1.1, r: 31, az: 0.55, h: 9, ly: 5.6, sh: 0.06 },
    { s: 1.95, r: 31, az: 0.2, h: 12, ly: 5.6, sh: 0.06 },
    { s: 2.15, r: 19, az: 0.42, h: 4.4, ly: 1.2, sh: 0.08 },
    { s: 2.95, r: 18, az: 0.66, h: 3.8, ly: 1.1, sh: 0.08 },
    { s: 3.15, r: 27, az: -0.32, h: 8, ly: 5, sh: 0.2 },
    { s: 3.95, r: 27, az: -0.52, h: 9, ly: 5, sh: 0.2 },
    { s: 4.15, r: 36, az: 0.95, h: 6, ly: 6, sh: 0.12 },
    { s: 5, r: 36, az: 1.1, h: 6.5, ly: 6, sh: 0.12 },
  ];
  function at(s) {
    let i = 0; while (i < K.length - 2 && s > K[i + 1].s) i++;
    const a = K[i], b = K[i + 1], t = smooth((s - a.s) / (b.s - a.s)), o = {};
    for (const k of ['r', 'az', 'h', 'ly', 'sh']) o[k] = lerp(a[k], b[k], t);
    return o;
  }

  let vw = 0, vh = 0, dprCap = mobile() ? 1.5 : 1.75;
  function resize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!force && w === vw && Math.abs(h - vh) < 2) return;
    vw = w; vh = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(resize, 150); });
  resize(true);

  // compile every shader now (lit concrete/steel, dashed lines, clipping) so nothing compiles mid-scroll
  const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  camera.position.set(20, 10, 20); camera.lookAt(0, 3, 0);
  if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {}); else renderer.compile(scene, camera);
  renderer.render(scene, camera);
  hidden.forEach((o) => (o.visible = false));

  let mx = 0, smx = 0;
  if (fine && !reduce) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; });

  let sv = 0, lastEp = -1, lastAct = -1, frames = 0, slow = 0;
  const v = new THREE.Vector3();
  tick = (dt, time) => {
    const target = acts.reduce((a, el) => a + prog(el), 0);
    sv = reduce ? target : lerp(sv, target, 1 - Math.exp(-dt * 9));
    if (Math.abs(target - sv) < 0.0004) sv = target;
    const s = sv, pd = clamp01(s - 1), pm = clamp01(s - 2), pi = clamp01(s - 3);

    // floors draw themselves upward, one per episode
    let ep = 0, drawing = -1;
    floors.forEach((f, i) => {
      const a = (i / N) * 0.86, t = smooth((pd - a) / 0.09);
      if (pd >= a + 0.01) ep = i;
      // always drawn, hidden by its clipping plane, so no first-draw upload mid-scroll
      f.plane.constant = t > 0.001 ? i + t * 1.001 : i - 0.05;
      if (t > 0.001 && t < 0.999) drawing = i + t;
      if (i === 0) f.mat.color.set(pm > 0.5 ? COL.yellow : COL.line);
    });
    head.visible = drawing >= 0; if (head.visible) head.position.y = drawing;

    // Episode 01 materialises, a scan line rising through it
    const mt = smooth((pm - 0.06) / 0.5);
    buildPlane.constant = -0.35 + mt * 1.45;
    scan.visible = mt > 0.001 && mt < 0.999; scan.position.y = buildPlane.constant;

    // crane slews with the story; the hook rides above the top of the drawing
    const top = Math.max(1, drawing >= 0 ? drawing : (pd > 0.9 ? N : ep + 1));
    slew.rotation.y = -0.9 + s * 0.42 + (reduce ? 0 : Math.sin(time * 0.3) * 0.02);
    trolley.position.x = lerp(4, 9.5, smooth(s / 2));
    const drop = Math.max(1.2, H - (top + 1.6));
    hookLine.scale.y = drop; hookBlock.position.y = -drop - 0.2;

    // camera
    const k = at(s);
    smx = lerp(smx, mx, 1 - Math.exp(-dt * 3));
    const m = mobile(), r = k.r * (m ? 1.55 : 1), az = k.az + smx * 0.06;
    camera.position.set(Math.sin(az) * r, k.h * (m ? 1.25 : 1), Math.cos(az) * r);
    camera.lookAt(0, k.ly, 0);
    const shift = m ? 0 : k.sh;
    camera.setViewOffset(vw, vh, -shift * vw, m ? -0.06 * vh : 0, vw, vh);

    // level markers follow their floors on screen
    const showMarks = s > 1.02 && s < 2.12;
    marks.forEach((el, i) => {
      const f = floors[i], on = showMarks && f.plane.constant >= i + 0.98;
      if (!on) { if (el.style.opacity !== '0.001') el.style.opacity = '0.001'; return; }
      v.set(3.4, i + 1, 2.1).project(camera);
      el.style.opacity = '1';
      el.style.transform = `translate3d(${(v.x * 0.5 + 0.5) * vw + 8}px, ${(-v.y * 0.5 + 0.5) * vh - 6}px, 0)`;
      el.classList.toggle('built', i === 0 && pm > 0.5);
    });

    // DOM: episode ticker, inspection stamps, chapter rail
    if (ep !== lastEp) {
      lastEp = ep;
      epNo.textContent = ep === N - 1 ? 'ROOF' : 'EP' + String(ep + 1).padStart(2, '0');
      epQ.textContent = EPISODES[ep];
      epSt.textContent = ep === 0 ? 'Built' : 'Drawn';
      epSt.classList.toggle('out', ep === 0);
    }
    rows.forEach((li) => li.classList.toggle('hit', pi >= +li.dataset.at));
    const act = Math.min(acts.length - 1, Math.floor(target + 0.02));
    if (act !== lastAct) { railBtns.forEach((b, i) => b.setAttribute('aria-current', String(i === act))); lastAct = act; }
    bar.style.transform = `scaleX(${(target / acts.length).toFixed(4)})`;

    renderer.render(scene, camera);

    frames++; if (dt > 0.022) slow++;
    if (frames === 90) { if (slow > 30 && dprCap > 1) { dprCap = Math.max(1, dprCap - 0.25); resize(true); } frames = slow = 0; }
  };
}
