// intro frames, chapter jumps, reduced motion, overflow at several sizes. Needs the server on :5000.
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const open = async (w, h, o = {}) => { const p = await b.newPage({ viewport: { width: w, height: h }, ...o }); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); await p.goto('http://localhost:5000', { waitUntil: 'load' }); return p; };
let p = await open(1440, 900);
for (const t of [350, 700, 1100]) { await p.waitForTimeout(250); await p.evaluate(t => document.getAnimations().filter(a => a.effect.getTiming().duration === 1300).forEach(a => { a.pause(); a.currentTime = t; }), t); await p.screenshot({ path: `lab/intro-${t}.png` }); }
for (const rm of ['no-preference', 'reduce']) {
  p = await open(1440, 900, { reducedMotion: rm }); await p.waitForTimeout(800);
  for (const id of ['watch', 'company', 'followup', 'season', 'top']) {
    await p.click(`.nav [data-go="${id}"]`); await p.waitForTimeout(700);
    assert.equal(await p.evaluate(() => document.querySelector('.nav [aria-current]').dataset.go), id);
    await p.screenshot({ path: `lab/${rm === 'reduce' ? 'rm' : 'land'}-${id}.png` });
  }
  assert.deepEqual(p.errs, []);
}
for (const [w, h] of [[320, 568], [375, 667], [430, 932], [820, 1180], [1024, 768], [1280, 640], [1920, 1080], [2560, 1200]]) {
  p = await open(w, h); await p.waitForTimeout(2200);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${w}`);
  for (const id of ['top', 'company', 'season', 'followup', 'watch']) { await p.evaluate(id => document.querySelector(`.nav [data-go="${id}"]`).click(), id); await p.waitForTimeout(800); await p.screenshot({ path: `lab/z-${w}-${id}.png` }); }
  await p.close();
}
p = await b.newPage({ viewport: { width: 1440, height: 900 } }); let bytes = 0, req = 0;
p.on('response', async r => { req++; try { bytes += (await r.body()).length; } catch {} });
await p.goto('http://localhost:5000', { waitUntil: 'networkidle' });
console.log('requests', req, 'KB', Math.round(bytes / 1024), 'LCP ms', await p.evaluate(() => new Promise(r => new PerformanceObserver(l => r(Math.round(l.getEntries().at(-1).startTime))).observe({ type: 'largest-contentful-paint', buffered: true }))));
console.log('ok'); await b.close();
