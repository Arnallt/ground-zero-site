import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:4700', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
for (const i of [3, 1, 4, 0]) {
  await p.click(`.rail button[data-go="${i}"]`); await p.waitForTimeout(2600);
  console.log(i, await p.evaluate(() => [Math.round(scrollY), document.querySelector('.rail [aria-current="true"]').dataset.go]));
}
await b.close();
