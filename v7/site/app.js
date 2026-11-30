// Ground Zero v7. Each chapter is a pinned sheet; scroll scrubs paused Web Animations (transform, opacity, clip-path only).
// Time t is in screens: 0 = sheet's top edge enters the viewport, 1 = sheet is pinned.
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const OUT = 'cubic-bezier(.23,1,.32,1)', INOUT = 'cubic-bezier(.65,0,.35,1)';
const phone = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)').matches;

// ---- tower: eleven scissor-cut bands of one picture, bottom floor first ----
const tower = $('.tower'), whole = $('img', tower), N = 11, floors = [];
const cutLine = k => Array.from({ length: 9 }, (_, i) => {           // shared by the floors above and below, so they close up exactly
  const x = i / 8, y = k === 0 ? 0 : k === N ? 1 : k / N + .022 * (1 - (2 * x - 1) ** 2) - .012 + Math.sin(k * 7.3 + i * 2.1) * .004;
  return [x * 100, y * 100];
});
for (let k = N - 1; k >= 0; k--) {
  const im = whole.cloneNode(), pt = d => ([x, y]) => `${x.toFixed(2)}% ${(y + d).toFixed(2)}%`;
  im.style.clipPath = `polygon(${[...cutLine(k).map(pt(0)), ...cutLine(k + 1).reverse().map(pt(k === N - 1 ? 0 : .5))].join()})`;
  floors.push(im);
}
tower.replaceChildren(...floors);

// ---- scrubbed animations ----
const chapters = $$('.ch').map(el => ({ el, id: el.id, top: 0, t: -1, shown: null, anims: [] }));
const ch = Object.fromEntries(chapters.map(c => [c.id, c]));
const scrub = (c, el, a, b, frames, easing = OUT) => {
  const an = el.animate(frames, { duration: 1000, fill: 'both', easing });
  an.pause(); ch[c].anims.push({ an, a, b, t: -1 });
};
if (!RM) {
  const T = (v, o) => ({ transform: v, ...o });
  // title leaves
  scrub('top', $('#top .mega'), 1, 2, [T('none'), T('translateY(-9vh)')], 'linear');
  scrub('top', $('#top .cut img'), 1, 2, [T('none'), T('translateX(7%)')], 'linear');
  // company
  scrub('company', $('#company .mega'), .25, 1.1, [T('translateX(22vw)'), T('none')]);
  scrub('company', $('#company .cut'), .35, 1.15, [T('translateY(62%) rotate(3deg)'), T('none')]);
  scrub('company', $('#company .goal'), .6, 1.15, [T('translateY(60px)', { opacity: .001 }), T('none', { opacity: 1 })]);
  $$('#company .u i').forEach((i, n) => scrub('company', i, 1.2 + n * .24, 1.44 + n * .24, [T('scaleX(0)'), T('none')], INOUT));
  // season: floor and row land together
  const rows = $$('#season li');
  floors.forEach((f, k) => {
    const a = .55 + k * .205;
    scrub('season', f, a, a + .34, [T(`translate(${k % 2 ? 5 : -5}vw, -46vh) rotate(${k % 2 ? 9 : -9}deg)`, { opacity: .001 }), T('translateY(-6vh)', { opacity: 1, offset: .5 }), T('none', { opacity: 1 })]);
    scrub('season', rows[k], a + .12, a + .3, [{ opacity: .3 }, { opacity: 1 }], 'linear');
  });
  // follow-up: the list climbs past the pointing finger
  scrub('followup', $('#followup .cut'), .3, 1.1, [T('translateX(45%)'), T('none')]);
  $$('#followup li').forEach((li, k) => {
    const a = 1.15 + k * .62;
    scrub('followup', $('.ver', li), a, a + .2, [T('translateX(28px)', { opacity: .001 }), T('none', { opacity: 1 })]);
    scrub('followup', li, a - .35, a - .05, [{ opacity: k ? .25 : 1 }, { opacity: 1 }], 'linear');
  });
  scrub('followup', $('.strike i'), 2.3, 2.5, [T('scaleX(0)'), T('none')], INOUT);
  if (!phone) {
    const y = k => T(`translateY(calc(var(--step) * ${-k}))`);
    scrub('followup', $('#followup ul'), 1.4, 2.4, [{ ...y(0), easing: INOUT }, { ...y(1), offset: .4, easing: INOUT }, { ...y(1), offset: .6, easing: INOUT }, y(2)], 'linear');
  }
  // watch
  scrub('watch', $('#watch .mega'), .4, 1.05, [T('translateY(40%)'), T('none')]);
  scrub('watch', $('#watch .cut'), .4, 1.1, [T('translateY(70%) rotate(-5deg)'), T('none')]);
  scrub('watch', $('#watch .go .btn'), .95, 1.15, [T('translateY(24px)', { opacity: .001 }), T('none', { opacity: 1 })]);
}

// ---- opening: he reaches in, sets the quill down, rules the line ----
const first = $('#top .cut img');
if (!RM && scrollY < 40) {
  const line = $('#top .rule'), L = line.getBoundingClientRect().width, opt = { duration: 1300, fill: 'backwards' };
  const go = () => {
    $('#top .cut').animate([{ transform: 'translateX(55vw)', easing: OUT }, { transform: `translateX(${-L}px)`, offset: .46, easing: INOUT }, { transform: 'none' }], opt);
    line.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 100% 0 0)', offset: .46, easing: INOUT }, { clipPath: 'inset(0 0% 0 0)' }], opt);
  };
  first.decode().then(go, () => {});           // a failed image just leaves the finished page
}

// ---- scroll ----
let vh = innerHeight, sw = -1;
const bar = $('.bar'), tabs = $$('.nav button');
const measure = () => { vh = $('.stage').offsetHeight; chapters.forEach(c => c.top = c.el.offsetTop); };
const draw = (c, t) => c.anims.forEach(x => {
  const v = Math.min(1, Math.max(0, (t - x.a) / (x.b - x.a)));
  if (v !== x.t) x.an.currentTime = 1000 * (x.t = v);
});
let last = 0, running = false, current = null;
function frame(now) {
  const k = 1 - Math.exp(-Math.min(50, now - last) / 60); last = now;
  let busy = false;
  for (const c of chapters) {
    const target = Math.min(5, Math.max(0, (scrollY - c.top) / vh + 1));
    if (c.shown === null || Math.abs(target - c.shown) > 1.2) c.shown = target;      // chapter jumps land at once
    else c.shown += (target - c.shown) * k;
    if (Math.abs(target - c.shown) < .0004) c.shown = target; else busy = true;
    draw(c, c.shown);
  }
  const at = chapters.findLast(c => c.top - scrollY < vh * .5) || chapters[0];
  const under = chapters.findLast(c => c.top - scrollY < 36) || chapters[0];
  bar.classList.toggle('dark', under.id === 'followup');
  if (at !== current) { current = at; tabs.forEach(b => b.dataset.go === at.id ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); }
  if (busy) requestAnimationFrame(frame); else running = false;
}
const wake = () => { if (!running) { running = true; last = performance.now() - 16; requestAnimationFrame(frame); } };
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', () => { if (innerWidth === sw && phone) return; sw = innerWidth; measure(); wake(); });
measure(); wake();
// decode the other pictures while idle, so no sheet stalls on first paint
addEventListener('load', () => $$('.ch img').forEach(i => i.decode().catch(() => {})));

// ---- jumps: chapters land on their finished state ----
const LAND = { top: 0, company: .75, season: 1.98, followup: 1.6, watch: .2 };
const jump = id => scrollTo({ top: ch[id].top + (RM ? 0 : LAND[id] * vh), behavior: 'auto' });
tabs.forEach(b => b.addEventListener('click', () => jump(b.dataset.go)));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', a.hash); jump(a.hash.slice(1)); }));
if (ch[location.hash.slice(1)]) addEventListener('load', () => jump(location.hash.slice(1)));
