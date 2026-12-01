// Ground Zero v9. Five pre-rendered shots; scroll moves through each one, then the next is lowered over it.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = !document.documentElement.classList.contains('js'), FPS = 24, DROP = .7;      // DROP: screens of scroll a shot takes to come down
const phoneQ = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)'); let phone = phoneQ.matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a));
const LAST = { A: 172, B: 120, F: 312, D: 176, G: 100 };                                 // last frame of each shot, as rendered

const shots = $$('.ch').map(el => ({
  el, id: el.id, key: el.dataset.shot, last: LAST[el.dataset.shot], stage: $('.stage', el), film: $('.film', el), copy: $('.copy', el), t: null, want: -1,
  beats: $$('.beat', el).map(b => { const w = s => ((phone && s === 'out' && b.dataset.phoneOut) || b.dataset[s] || '').split(' ').map(Number); return { b, i: b.dataset.in && !(phone && b.matches('.say, .end')) ? w('in') : null, o: b.dataset.out || (phone && b.dataset.phoneOut) ? w('out') : null, v: -1 }; }),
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
  v.addEventListener('seeked', () => { v.classList.add('on'); s.busy = false; seek(s); });
  seek(s); setTimeout(() => { if (!s.busy) { s.at = -1; seek(s); } }, 500);              // a seek made as the film arrives can leave its first frame on screen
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

// ---- episodes: the register follows the roll, and each line unrolls to its own sheet ----
const rows = $$('#season li'), START = k => 14 + k * 20 + (k ? 14 : 0);                   // frame sheet k starts to unroll on (film/unroll.py)
function season(p) {
  const f = p * LAST.F, cur = phone && f < 18 || f > START(11) + 14 ? -1 : Math.max(0, rows.findLastIndex((_, k) => f >= START(k) + 5));
  rows.forEach((li, k) => { const on = k === cur; if (li.on === on) return; li.on = on; li.classList.toggle('on', on); on ? $('button', li).setAttribute('aria-current', 'step') : $('button', li).removeAttribute('aria-current'); if (on && phone && !RM) li.animate([{ opacity: 0, transform: 'translateY(-34px)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.5,0,.9,.6)' }); });
}
rows.forEach((li, k) => {
  const b = $('button', li); if (RM) { b.disabled = true; return; }
  b.addEventListener('click', () => scrollTo({ top: by.season.start + (START(k) + (k ? 19 : 32)) / LAST.F * by.season.len, behavior: 'auto' }));
  b.addEventListener('focus', () => { if (current !== 'season' || by.season.t > .85) jump('season'); });
});

// ---- follow-up: stamps come down with the press ----
const checks = $$('.report li');
{ const c = document.createElement('canvas'); c.width = 120; c.height = 60; const x = c.getContext('2d'), d = x.createImageData(120, 60); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.random() < .14 ? 0 : 255; x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--rough', `url(${c.toDataURL()})`); }

// ---- level mark ----
const level = $('.level'), num = $('.level span'); let shownLevel = '';
function datum(id, p) {
  const m = id === 'top' ? -60 * span(p, .86, 1) : id === 'company' ? -60 : id === 'season' ? 41.8 * span(p, .84, .97) : id === 'watch' ? 41.8 * span(p, 0, .5) : 0;
  const s = Math.abs(m) < .005 ? '±0.00' : (m > 0 ? '+' : '−') + Math.abs(m).toFixed(2); if (s !== shownLevel) num.textContent = shownLevel = s;
}

// ---- scroll ----
let vh = innerHeight, last = 0, running = false, current = null; const tabs = $$('.nav button');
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
  if (s.id === 'season') season(p);
  if (s.id === 'followup') checks.forEach(li => li.classList.toggle('hit', p >= +li.dataset.at));
}
function frame(now) {
  const k = 1 - Math.exp(-Math.min(50, now - last) / 75); last = now; let busy = false;
  shots.forEach(s => {
    const target = clamp((scrollY - s.start) / s.len, -1, 1.6);
    if (s.t === null || Math.abs(target - s.t) * s.len > vh * 1.3) s.t = target; else s.t += (target - s.t) * k;
    if (Math.abs(target - s.t) < .0002) s.t = target; else busy = true;
  });
  shots.forEach(draw);
  const past = k => shots.findLast(s => s.fall > k) || shots[0], at = past(.5), low = past(phone ? .72 : .97);   // what is behind the middle, the level mark
  datum(low.id, clamp(low.t));
  setTab(at.id);
  if (busy) requestAnimationFrame(frame); else running = false;
}
function setTab(id) { if (id === current) return; current = id; tabs.forEach(b => b.dataset.go === id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); }
const wake = () => { if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(frame); } };
if (RM) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { setTab(e.target.id); } }), { rootMargin: '-45% 0px -50%' }); shots.forEach(s => io.observe(s.el));
} else {
  measure(); wake(); addEventListener('scroll', wake, { passive: true });
  let sw = innerWidth; addEventListener('resize', () => { if (phoneQ.matches !== phone) return location.reload(); if (phone && innerWidth === sw) return; sw = innerWidth; measure(); wake(); });
}

// ---- jumps land on each chapter's finished picture ----
const LAND = { top: 0, company: .96, season: .15, followup: .34, watch: .9 };
const jump = id => scrollTo({ top: RM ? by[id].el.offsetTop : by[id].start + LAND[id] * by[id].len, behavior: 'auto' });
tabs.forEach(b => b.addEventListener('click', () => jump(b.dataset.go)));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', a.hash); jump(a.hash.slice(1)); }));
if (!RM) $('#watch .btn').addEventListener('focus', () => { if (by.watch.t < .4) jump('watch'); });
if (by[location.hash.slice(1)]) addEventListener('load', () => setTimeout(() => jump(location.hash.slice(1)), 60));
