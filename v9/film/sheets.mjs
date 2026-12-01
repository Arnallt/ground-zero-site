// Draws the eleven sheets of the roll: red channel = white line, green channel = orange line. 100 px to the metre, 24 x 19 m.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const b64 = f => fs.readFileSync(new URL(f, import.meta.url)).toString('base64');
const Q = ['Who would actually|pay for this?', 'How do you make people care|about what you’re building?', 'Can posting on LinkedIn|actually build a business?', 'How do you get people|talking about your business?', 'How do you get into rooms|you’re not invited to?', 'Can you get customers by|messaging strangers?', 'What makes someone|say yes?', 'How much should|you charge?', 'What should a founder actually|spend their time on?', 'Can we get someone|to pay for this?', 'Did we make it?'];
const R = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const line = (a, b, c, d, k = '') => `<path d="M${a} ${b}L${c} ${d}" ${k}/>`, rect = (x, y, w, h, k = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${k}/>`, circ = (x, y, r, k = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${k}/>`;
const door = (x, y, r, sx = 1, sy = 1) => `<path d="M${x} ${y}v${r * sy}a${r} ${r} 0 0 ${sx * sy > 0 ? 0 : 1} ${r * sx} ${-r * sy}" />`;
const O = 'class="o"', D = 'stroke-dasharray="34 18"', F = 'class="f"';
// one plan per question, inside 1500 x 1000
const PLAN = [
  () => rect(645, 600, 210, 110) + rect(500, 605, 100, 100) + rect(900, 605, 100, 100) + line(280, 290, 1220, 290) + line(280, 306, 1220, 306) + R(3, i => `<path d="M${420 + i * 330} 930l-40 50h80zM${420 + i * 330} 930L750 655" ${D}/>`) + door(120, 1000, 130, 1, -1),
  () => rect(560, 60, 380, 130) + R(6, i => `<path d="M${750 - 190 - i * 88} 330A${330 + i * 92} ${330 + i * 92} 0 0 0 ${750 + 190 + i * 88} 330" stroke-dasharray="46 22"/>`) + circ(750, 125, 34, O),
  () => R(40, i => rect(90 + (i % 8) * 170, 70 + (i / 8 | 0) * 180, 120, 130, i === 19 ? O : '') + line(90 + (i % 8) * 170, 110 + (i / 8 | 0) * 180, 210 + (i % 8) * 170, 110 + (i / 8 | 0) * 180)),
  () => { const P = [[260, 260], [620, 420], [420, 760], [980, 240], [1240, 560], [900, 780]]; return P.flatMap((p, i) => P.slice(i + 1).filter((_, j) => (i + j) % 2 === 0).map(q => line(...p, ...q, D))).join('') + P.map(([x, y]) => circ(x, y, 90, F) + R(8, k => circ(x + 135 * Math.cos(k * .785), y + 135 * Math.sin(k * .785), 24))).join(''); },
  () => R(4, i => rect(120 + i * 150, 80 + i * 100, 1260 - i * 300, 840 - i * 200)) + door(700, 920, 120, 1, -1) + door(270, 400, 100, -1, 1) + door(700, 720, 100, 1, -1) + `<path d="M760 990V860H200V450H420V600H700V500" class="o" stroke-dasharray="44 22"/>` + circ(750, 500, 26, O),
  () => line(0, 430, 1500, 430) + line(0, 570, 1500, 570) + R(7, i => line(214 * (i + 1), 0, 214 * (i + 1), 430) + line(214 * (i + 1), 570, 214 * (i + 1), 1000) + door(40 + i * 214, 430, 110, 1, -1) + door(40 + i * 214, 570, 110, 1, 1)) + `<path d="M20 500H1440" class="o" stroke-dasharray="44 22"/>`,
  () => rect(560, 420, 380, 160, F) + R(3, i => circ(630 + i * 120, 350, 42) + circ(630 + i * 120, 650, 42)) + circ(750, 350, 42, O) + line(0, 800, 560, 800) + line(940, 800, 1500, 800) + door(690, 800, 130, 1, 1) + rect(140, 120, 280, 200) + rect(1080, 120, 280, 200),
  () => R(9, i => rect(110 + i * 145, 800 - i * 78, 145, 80 + i * 78) + line(110 + i * 145, 820 - i * 78 + 30, 255 + i * 145, 780 - i * 78 + 30, '')) + line(110, 930, 1415, 930, O) + line(1460, 180, 1460, 880, O),
  () => circ(750, 500, 420) + circ(750, 500, 120, F) + [0, .9, 1.5, 2.9, 3.4, 4.9, 5.6].map(a => line(750 + 120 * Math.cos(a), 500 + 120 * Math.sin(a), 750 + 420 * Math.cos(a), 500 + 420 * Math.sin(a))).join('') + `<path d="M${750 + 420 * Math.cos(1.5)} ${500 + 420 * Math.sin(1.5)}A420 420 0 0 1 ${750 + 420 * Math.cos(2.9)} ${500 + 420 * Math.sin(2.9)}" class="o"/>`,
  () => rect(300, 380, 900, 130, F) + rect(700, 400, 100, 90, O) + circ(750, 640, 46, O) + R(5, i => line(330 + i * 210, 60, 330 + i * 210, 250)) + line(300, 60, 1200, 60) + R(6, i => circ(750, 740 + i * 52, 12)) + door(690, 1000, 130, 1, -1),
  () => circ(750, 500, 380) + circ(750, 500, 350) + line(750, 60, 750, 940) + line(310, 500, 1190, 500) + `<path d="M680 400a78 78 0 1 1 110 80q-40 26-40 90" class="o" stroke-width="22"/>` + circ(750, 640, 12, O),
];
const dim = (x1, y1, x2, y2, t) => { const h = y1 === y2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, tk = (x, y) => line(x - 22, y + 22, x + 22, y - 22, 'stroke-width="9"') + (h ? line(x, y - 40, x, y + 70) : line(x - 40, y, x + 70, y)); return line(x1, y1, x2, y2) + tk(x1, y1) + tk(x2, y2) + `<text ${h ? `x="${mx}" y="${my - 16}"` : `transform="translate(${mx - 16} ${my}) rotate(-90)"`} text-anchor="middle" font-size="58">${t}</text>`; };
const page = k => `<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${b64('../site/fonts/mona.woff2')});font-weight:200 900;font-stretch:75% 125%}@font-face{font-family:S;src:url(data:font/woff2;base64,${b64('../site/fonts/stencil.woff2')});font-weight:100 900}
body{margin:0;background:#000}svg{display:block}path,rect,circle{fill:none;stroke:#f00;stroke-width:6}.o{stroke:#0f0!important;stroke-width:9}.f{fill:#300}text{font-family:M;font-weight:560;fill:#f00}.q{font-weight:700;font-size:96px;letter-spacing:-.01em}.n{font:800 370px S}</style>
<svg width="2400" height="1900" viewBox="0 0 2400 1900">
<g style="opacity:.17">${R(24, i => line(i * 100, 0, i * 100, 1900, 'style="stroke-width:' + (i % 5 ? 2 : 4) + '"'))}${R(19, i => line(0, i * 100, 2400, i * 100, 'style="stroke-width:' + (i % 5 ? 2 : 4) + '"'))}</g>
${rect(60, 40, 2280, 1800, 'style="stroke-width:10"')}
<g transform="translate(450 200)">${rect(0, 0, 1500, 1000, 'style="stroke-width:12"')}${rect(30, 30, 1440, 940)}${PLAN[k]()}${[0, 750, 1500].map(x => [0, 1000].map(y => rect(x - 24, y - 24, 48, 48, 'style="fill:#f00"')).join('')).join('')}</g>
${rect(370, 120, 1660, 1140, 'class="o" stroke-dasharray="60 30"')}${dim(450, 90, 1950, 90, '15 000')}${dim(250, 200, 250, 1200, '10 000')}
${line(60, 1310, 2340, 1310, 'style="stroke-width:10"')}${line(60, 1640, 2340, 1640, 'style="stroke-width:10"')}
<text class="n" x="100" y="1608" textLength="${k === 10 ? 690 : 620}" lengthAdjust="spacingAndGlyphs" ${k === 0 ? 'style="fill:#0f0"' : ''}>${k === 10 ? 'FINALE' : 'EP' + String(k + 1).padStart(2, '0')}</text>
${Q[k].split('|').map((t, i, a) => `<text class="q" x="860" y="${(a.length > 1 ? 1452 : 1512) + i * 112}">${t}</text>`).join('')}
</svg>`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' }), p = await b.newPage({ viewport: { width: 2400, height: 1900 } });
for (let k = 0; k < 11; k++) { await p.setContent(page(k)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: new URL(`sheets/${String(k).padStart(2, '0')}.png`, import.meta.url).pathname.slice(1) }); }
await b.close();
