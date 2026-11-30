// quick look: screenshot at given scroll fractions, with GPU enabled
import { chromium } from 'playwright-core';
const [w, h, out, ...fr] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://localhost:4800', { waitUntil: 'networkidle' });
await p.waitForTimeout(4000);
const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
for (const f of fr) { await p.evaluate(y => scrollTo(0, y), Math.round(H * f)); await p.waitForTimeout(1800); await p.screenshot({ path: `${out}-${f}.png` }); }
console.log(errs.join('\n') || 'no errors');
await b.close();
