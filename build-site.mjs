// Gathers every version into _site/ and adds a version switcher to each page.
// A version is any vN/site folder with an index.html, plus v1 (the built Astro site in dist/).
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
const OUT = '_site', esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const found = fs.readdirSync('.').filter(d => /^v\d+$/.test(d) && fs.existsSync(`${d}/site/index.html`)).map(d => ({ id: d, src: `${d}/site` }));
if (!found.some(v => v.id === 'v1') && fs.existsSync('dist/index.html')) found.push({ id: 'v1', src: 'dist' });
const versions = found.sort((a, b) => a.id.slice(1) - b.id.slice(1)), latest = versions.at(-1);
assert(latest, 'no versions found');
fs.rmSync(OUT, { recursive: true, force: true });

const switcher = (id, root) => `
<script>(() => {
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;z-index:2147483647;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom))';
  host.attachShadow({ mode: 'open' }).innerHTML = \`<style>select{font:600 16px/1 system-ui,sans-serif;height:44px;padding:0 12px;border:1px solid #fff6;border-radius:8px;background:#111d;color:#fff;cursor:pointer}option{background:#111;color:#fff}select:focus-visible{outline:2px solid #fff;outline-offset:2px}@media print{select{display:none}}</style><select aria-label="Site version">${versions.toReversed().map(v => `<option value="${v.id}"${v.id === id ? ' selected' : ''}>Version ${v.id.slice(1)}${v === latest ? ' (latest)' : ''}</option>`).join('')}</select>\`;
  host.shadowRoot.querySelector('select').onchange = e => { location.href = '${root}' + e.target.value + '/'; };
  addEventListener('pageshow', () => { host.shadowRoot.querySelector('select').value = '${id}'; });
  document.body.append(host);
})();</script>
`;
for (const v of versions) {
  const to = path.join(OUT, v.id); fs.cpSync(v.src, to, { recursive: true });
  for (const f of walk(to)) {
    const rel = path.relative(to, f), up = '../'.repeat(rel.split(path.sep).length - 1) || './';
    let s; const own = v.src === 'dist' && /_astro.*\.js$/.test(f); if (!own && !/\.(html|css)$/.test(f)) continue; s = fs.readFileSync(f, 'utf8');
    // v1 was built for a domain root, so its absolute links become relative
    if (v.src === 'dist') s = s.replace(/((?:href|src|action|content|poster|bundle-path|data-bundle-path)=")\/(?!\/)/g, `$1${up}`).replace(/url\((["']?)\/(?!\/)/g, `url($1${up}`).replace(/(from|import)(\s*\(?\s*["'])\/(?!\/)/g, `$1$2${up}`);
    if (own) s = s.replaceAll('`/pagefind/', '`../pagefind/').replace(/`\/([a-z][\w/]*\/)`/g, 'new URL(`../$1`,import.meta.url).href').replace('INDEX:`/`', 'INDEX:new URL(`../`,import.meta.url).href');
    if (f.endsWith('.html')) { const i = s.lastIndexOf('</body>'), bar = switcher(v.id, up + '../'); s = i < 0 ? s + bar : s.slice(0, i) + bar + s.slice(i); }
    fs.writeFileSync(f, s);
  }
}
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${latest.id}/"><link rel="canonical" href="${latest.id}/"><title>${esc('Ground Zero')}</title><a href="${latest.id}/">Open the latest version</a></html>`);
console.log('versions:', versions.map(v => v.id).join(' '));
