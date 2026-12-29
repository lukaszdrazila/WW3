// Gives every script and style a version, so that browsers never mix old and new files. Runs at the end of check.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), files = ['assets/', 'assets/content/'].flatMap(d => readdirSync(new URL(d, root)).filter(f => /\.(js|css)$/.test(f)).map(f => d + f)).sort(), h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
const v = h.digest('hex').slice(0, 10), page = new URL('index.html', root), old = readFileSync(page, 'utf8'), map = JSON.stringify({ imports: Object.fromEntries(files.filter(f => f.endsWith('.js')).map(f => ['./' + f, `./${f}?v=${v}`])) });
let s = old.replace(/<script type="importmap">.*?<\/script>\n?/s, '').replace(/<html([^>]*?)( data-v="\w*")?>/, `<html$1 data-v="${v}">`).replace(/assets\/style\.css(\?v=\w+)?/, `assets/style.css?v=${v}`);
s = s.replace(/<script type="module" src="assets\/app\.js(\?v=\w+)?">/, `<script type="importmap">${map}</script>\n<script type="module" src="assets/app.js?v=${v}">`);
if (s !== old) writeFileSync(page, s); writeFileSync(new URL('version.json', root), JSON.stringify({ v }) + '\n'); console.log('version', v);
