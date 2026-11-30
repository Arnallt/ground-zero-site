// Ground Zero v8. Five pre-rendered shots; scroll moves through each one, then the next is lowered over it.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = !document.documentElement.classList.contains('js'), FPS = 24, DROP = .7;      // DROP: screens of scroll a shot takes to come down
const phoneQ = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)'); let phone = phoneQ.matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a));
const LAST = { A: 172, B: 120, C: 264, D: 176, E: 100 };                                 // last frame of each shot, as rendered

const shots = $$('.ch').map(el => ({
  el, id: el.id, key: el.dataset.shot, last: LAST[el.dataset.shot], stage: $('.stage', el), film: $('.film', el), copy: $('.copy', el), t: null, want: -1,
  beats: $$('.beat', el).map(b => { const w = s => (b.dataset[s] || (phone && s === 'out' && b.dataset.phoneOut) || '').split(' ').map(Number); return { b, i: b.dataset.in && !(phone && b.matches('.say, .end')) ? w('in') : null, o: b.dataset.out || (phone && b.dataset.phoneOut) ? w('out') : null, v: -1 }; }),
}));
const by = Object.fromEntries(shots.map(s => [s.id, s]));
const src = (s, ext) => `film/${s.key}-${phone ? 'port' : 'land'}${ext}`;

// ---- pictures first, film when it has arrived ----
shots.forEach((s, i) => {
  const im = new Image(); im.alt = ''; im.decoding = 'async'; if (!i) im.fetchPriority = 'high';
  im.src = src(s, RM && i ? '-end.webp' : '.webp'); s.film.append(im);
});
async function load(s) {
  const r = await fetch(src(s, '.mp4')); if (!r.ok) throw r.status;
  const v = document.createElement('video'); Object.assign(v, { muted: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', '');
  v.src = URL.createObjectURL(await r.blob());                                            // a blob seeks anywhere, with no range requests
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.load(); });
  await v.play().then(() => v.pause(), () => {});                                         // iOS paints no frames until a first play
  s.film.append(v); s.v = v;
  v.addEventListener('seeked', () => { v.classList.add('on'); s.busy = false; seek(s); if (s.key === 'C') levels(s); });
  seek(s);
}
function seek(s) {
  if (!s.v || s.busy) return;
  const f = Math.round(s.want); if (f < 0 || f === s.at) return;
  s.at = f; s.busy = true; s.v.currentTime = (f + .5) / FPS;
}
if (!RM) (async () => {
  const first = shots.findLast(s => s.el.offsetTop <= scrollY + 4) || shots[0];          // reload mid-page: that chapter comes first
  for (const s of new Set([first, ...shots])) await load(s).catch(() => {});             // a film that fails to load leaves its still
})();

// ---- season: level marks follow the tower, one question at a time ----
const rows = $$('#season li'), HIT = k => 22 + k * 18;                                    // frame floor k lands on (film/shots.py, shot C)
let anchors = null;
if (!RM) {
  if (!phone) fetch('film/anchors.json').then(r => r.json()).then(a => { anchors = a; }).catch(() => {});
  rows.forEach((li, k) => { const d = document.createElement('i'); d.className = 'lv'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<span>${$('b', li).textContent}</span>`; by.season.film.append(d); li.lv = d; });
}
function levels(s) {
  if (!anchors || phone) return;
  const f = s.at, W = s.film.clientWidth, H = s.film.clientHeight, k = Math.max(W / 16, H / 9), w = k * 16, h = k * 9, ox = (W - w) * .62, oy = (H - h) / 2;
  rows.forEach((li, n) => {
    const [x, y] = anchors[f][n], px = ox + x * w, py = oy + y * h, on = n === 0 || f >= HIT(n);
    li.lv.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; li.lv.style.opacity = on && px > W * .36 + 100 && py > 96 && py < H - 30 ? 1 : 0;
  });
}
function season(p) {
  const f = p * LAST.C, cur = rows.findLastIndex((_, k) => f >= (k ? HIT(k) - 5 : phone ? 14 : 0));
  rows.forEach((li, k) => {
    const on = k === cur ? 1 : 0; if (li.on === on) return; li.on = on;
    // the number drops and stops dead, like the floor
    li.animate(on ? [{ opacity: 0, transform: 'translateY(-34px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: li.seen ? 1 : 0 }, { opacity: 0 }], { duration: on ? 170 : 90, easing: on ? 'cubic-bezier(.5,0,.9,.6)' : 'linear', fill: 'both' }); li.seen = 1;
  });
}

// ---- level mark ----
const level = $('.level'), num = $('.level span'); let shownLevel = '';
function datum(id, p) {
  const m = id === 'top' ? -60 * span(p, .86, 1) : id === 'company' ? -60 : id === 'season' ? 3.8 * (1 + rows.findLastIndex((_, k) => p * LAST.C >= (k ? HIT(k) : -1))) : id === 'watch' ? 41.8 * span(p, 0, .5) : 0;
  const s = Math.abs(m) < .005 ? '±0.00' : (m > 0 ? '+' : '−') + Math.abs(m).toFixed(2); if (s !== shownLevel) num.textContent = shownLevel = s;
}

// ---- scroll ----
let vh = innerHeight, last = 0, running = false, current = null; const strike = $('.strike i'), bar = $('.bar'), tabs = $$('.nav button');
function measure() { vh = shots[0].stage.offsetHeight; shots.forEach((s, i) => { s.start = s.el.offsetTop; s.len = s.el.offsetHeight - (i === shots.length - 1 ? vh : DROP * vh); }); }
function draw(s, i) {
  // t < 0: coming down; 0..1: film
  const t = s.t, d = i ? clamp(1 + t * s.len / (DROP * vh)) : 1, fall = d ** 2.4, next = shots[i + 1];
  const covered = next && next.t >= 0;                                                   // fully under the next shot: park it off screen
  s.fall = d <= 0 ? -1 : fall;
  const y = covered || d <= 0 ? -112 : (fall - 1) * 104;
  if (y !== s.y) s.stage.style.transform = (s.y = y) ? `translateY(${y.toFixed(2)}%)` : 'none';
  const p = clamp(t); s.want = p * s.last; seek(s);
  for (const x of s.beats) {
    const v = (x.i ? span(p, ...x.i) : 1) * (x.o ? 1 - span(p, ...x.o) : 1); if (v === x.v) continue; x.v = v;
    x.b.style.opacity = Math.max(.001, v); if (x.i) x.b.style.translate = `0 ${((1 - span(p, ...x.i)) * 26).toFixed(1)}px`;
    x.b.style.pointerEvents = v < .5 ? 'none' : '';
  }
  if (s.id === 'season') season(d < .6 ? 0 : p);
  if (s.id === 'followup') strike.style.transform = `scaleX(${span(p, .85, .88)})`;
}
function frame(now) {
  const k = 1 - Math.exp(-Math.min(50, now - last) / 75); last = now; let busy = false;
  shots.forEach(s => {
    const target = clamp((scrollY - s.start) / s.len, -1, 1.6);
    if (s.t === null || Math.abs(target - s.t) * s.len > vh * 1.3) s.t = target; else s.t += (target - s.t) * k;
    if (Math.abs(target - s.t) < .0002) s.t = target; else busy = true;
  });
  shots.forEach(draw);
  const past = k => shots.findLast(s => s.fall > k) || shots[0], at = past(.5), low = past(phone ? .72 : .97);   // what is behind the bar, the middle, the level mark
  bar.classList.toggle('pale', past(.07).id === 'season'); level.classList.toggle('pale', low.id === 'season'); datum(low.id, clamp(low.t));
  setTab(at.id);
  if (busy) requestAnimationFrame(frame); else running = false;
}
function setTab(id) { if (id === current) return; current = id; tabs.forEach(b => b.dataset.go === id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); }
const wake = () => { if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(frame); } };
if (RM) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setTab(e.target.id); bar.classList.toggle('pale', e.target.id === 'season'); } }), { rootMargin: '-45% 0px -50%' }); shots.forEach(s => io.observe(s.el));
} else {
  measure(); wake(); addEventListener('scroll', wake, { passive: true });
  let sw = innerWidth; addEventListener('resize', () => { if (phoneQ.matches !== phone) return location.reload(); if (phone && innerWidth === sw) return; sw = innerWidth; measure(); wake(); });
}

// ---- jumps land on each chapter's finished picture ----
const LAND = { top: 0, company: .96, season: .06, followup: .34, watch: .9 };
const jump = id => scrollTo({ top: RM ? by[id].el.offsetTop : by[id].start + LAND[id] * by[id].len, behavior: 'auto' });
tabs.forEach(b => b.addEventListener('click', () => jump(b.dataset.go)));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', a.hash); jump(a.hash.slice(1)); }));
if (!RM) $('#watch .btn').addEventListener('focus', () => { if (by.watch.t < .4) jump('watch'); });
if (by[location.hash.slice(1)]) addEventListener('load', () => setTimeout(() => jump(location.hash.slice(1)), 60));
