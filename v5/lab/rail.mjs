import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const rm of ['no-preference', 'reduce']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: rm });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:4800', { waitUntil: 'networkidle' }); await p.waitForTimeout(3500);
  const out = [];
  for (const i of [3, 1, 4, 0, 2]) { await p.click(`.chapters button[data-go="${i}"]`); await p.waitForTimeout(3500);
    out.push(await p.evaluate(i => ({ i, sv: +__gz.sv.toFixed(2), land: +__gz.land[i].toFixed(2), cur: [...document.querySelectorAll('.chapters button')].findIndex(b => b.hasAttribute('aria-current')), cta: document.getElementById('cta').classList.contains('on') }), i)); }
  await p.click('.bar .btn'); await p.waitForTimeout(3500);
  out.push(await p.evaluate(() => ({ watch: +__gz.sv.toFixed(2), total: +__gz.total.toFixed(2), cta: document.getElementById('cta').classList.contains('on') })));
  if (rm === 'reduce') await p.screenshot({ path: 'lab/rm.png' });
  console.log(rm, JSON.stringify(out), errs.join(' | ') || 'no errors');
}
await b.close();
