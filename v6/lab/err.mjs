import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.argv[2]||1440), height: +(process.argv[3]||900) } });
p.on('console', m => (m.type() === 'error' || m.type() === 'warning') && console.log(m.type(), m.text().slice(0, 600)));
p.on('pageerror', e => console.log('PAGEERR', e.stack));
await p.goto('http://localhost:4900', { waitUntil: 'networkidle' }); await p.waitForTimeout(3000); await b.close();
