// chapter jumps, reduced motion, overflow, off-screen copy, and that scrubbing really shows different film frames. Needs the server on :5100.
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const U = 'http://localhost:5100/', IDS = ['top', 'company', 'season', 'followup', 'watch'];
const open = async (w, h, o = {}) => { const p = await b.newPage({ viewport: { width: w, height: h }, ...o }); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); p.on('response', r => r.status() >= 400 && p.errs.push(r.url())); await p.goto(U); return p; };
const films = p => p.waitForFunction(() => document.querySelectorAll('.film video').length === 5, null, { timeout: 60000 });
const go = async (p, id) => { await p.evaluate(id => document.querySelector(`.nav [data-go="${id}"]`).click(), id); await p.waitForTimeout(1100); };
for (const reducedMotion of ['no-preference', 'reduce']) {
  const p = await open(1440, 900, { reducedMotion }), rm = reducedMotion === 'reduce'; if (!rm) await films(p); else assert.equal(await p.locator('video').count(), 0);
  for (const id of [...IDS].reverse()) { await go(p, id); assert.equal(await p.evaluate(() => document.querySelector('.nav [aria-current]').dataset.go), id); await p.screenshot({ path: `lab/${rm ? 'rm' : 'land'}-${id}.png` }); }
  if (!rm) {
    const seen = new Set(), H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let i = 0; i <= 60; i++) { await p.evaluate(y => scrollTo(0, y), H * i / 60); await p.waitForTimeout(140); seen.add(await p.evaluate(() => [...document.querySelectorAll('video')].map(v => Math.round(v.currentTime * 24)).join())); }
    console.log('distinct film states over 61 scroll stops:', seen.size); assert(seen.size > 45);
  } else await p.screenshot({ path: 'lab/rm-full.png', fullPage: true });
  assert.deepEqual(p.errs, []); await p.close();
}
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [820, 1180], [1024, 768], [1280, 640], [1920, 1080], [2560, 1200]]) {
  const p = await open(w, h); await films(p);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${w}`);
  for (const id of IDS) {
    for (const at of id === 'season' ? [.06, .35, 1] : id === 'followup' ? [.34, .62, 1] : [id === 'top' ? 0 : 1]) {
      await p.evaluate(([id, at]) => { const e = document.getElementById(id), vh = document.querySelector('.stage').offsetHeight; scrollTo(0, e.offsetTop + at * (e.offsetHeight - (id === 'watch' ? 1 : .7) * vh)); }, [id, at]); await p.waitForTimeout(1300);
      const bad = await p.evaluate(id => [...document.querySelectorAll(`#${id} .copy :is(h2,p,li,a,small)`)].filter(e => !e.closest('.sr') && e.checkVisibility() && (() => { let o = 1; for (let n = e; n; n = n.parentElement) o *= getComputedStyle(n).opacity; return o > .5; })()).map(e => [e.textContent.trim().slice(0, 30), (({ left, right, top, bottom, width }) => ({ left, right, top, bottom, width, wide: e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' }))(e.getBoundingClientRect())]).filter(([, r]) => r.width && (r.left < 0 || r.wide || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)).map(([t, r]) => t + ' ' + Math.round(r.top) + '-' + Math.round(r.bottom)), id);
      if (bad.length) console.log('OFF SCREEN', w, h, id, at, bad);
      await p.screenshot({ path: `lab/z-${w}-${id}-${at}.png` });
    }
  }
  assert.deepEqual(p.errs, []); await p.close();
}
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); let bytes = 0; p.on('response', async r => { try { bytes += (await r.body()).length; } catch {} });
await p.goto(U, { waitUntil: 'load' }); const first = bytes; await films(p);
console.log('KB at load', Math.round(first / 1024), 'KB with all films', Math.round(bytes / 1024), 'LCP ms', await p.evaluate(() => new Promise(r => new PerformanceObserver(l => r(Math.round(l.getEntries().at(-1).startTime))).observe({ type: 'largest-contentful-paint', buffered: true }))));
console.log('ok'); await b.close();
