import { chromium } from 'playwright-core';
import fs from 'fs';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:4700', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
await p.mouse.move(700, 450);
await b.startTracing(p, { path: 'lab/trace.json', categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'gpu', 'cc', 'viz', 'blink'] });
for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(40); }
await p.waitForTimeout(500);
await b.stopTracing();
const ev = JSON.parse(fs.readFileSync('lab/trace.json')).traceEvents.filter(e => e.dur > 60000);
const agg = {}; ev.forEach(e => { const k = e.name + ' [' + (e.cat||'') + ']'; agg[k] = Math.max(agg[k] || 0, Math.round(e.dur / 1000)); });
console.log(Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x[1] + 'ms ' + x[0]).join('\n'));
await b.close();
