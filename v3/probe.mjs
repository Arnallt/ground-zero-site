// smoothness probe: wheel through the page like a mouse, record frame gaps and long tasks
import { chromium } from 'playwright-core';
const [w = 1440, h = 900] = process.argv.slice(2).map(Number);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
await p.goto('http://localhost:4600', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
await p.evaluate(() => {
  window.__f = []; window.__lt = [];
  let last = performance.now();
  (function t(now) { window.__f.push([now - last, scrollY]); last = now; requestAnimationFrame(t); })(last);
  new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration), scrollY]))).observe({ type: 'longtask', buffered: false });
});
await p.mouse.move(w / 2, h / 2);
for (let i = 0; i < 140; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(40); }
await p.waitForTimeout(800);
const r = await p.evaluate(() => ({ f: window.__f, lt: window.__lt }));
const d = r.f.slice(5).map(x => x[0]); d.sort((a, b) => a - b);
const pct = q => d[Math.floor(d.length * q)].toFixed(1);
console.log('frames', d.length, 'median', pct(.5), 'p95', pct(.95), 'p99', pct(.99), 'max', d[d.length - 1].toFixed(1), '>25ms:', d.filter(x => x > 25).length);
console.log('long tasks', r.lt.length, JSON.stringify(r.lt.slice(0, 20)));
await b.close();
