// Collects every English text that the site can show: all texts of assets/content, the interface (scripts/i18n/ui.json), names on the map and the events of the last weeks.
// node scripts/i18n.mjs            prints how much of it is missing in every language
// node scripts/i18n.mjs --write F  writes the list to the file F for scripts/translate.py
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const root = new URL('../', import.meta.url), J = f => JSON.parse(readFileSync(new URL(f, root), 'utf8')), out = new Map(); // text -> [file, part of it], tells the model what a text is about
let at = ['ui', ''];
const url = x => typeof x === 'string' && /^https?:/.test(x), word = /\p{L}{2}/u;
const land = J('data/countries.json'), names = new Set(Object.values(land).map(c => c.n)); // names of states come from the browser
const { GROUPS_N } = await import(new URL('assets/content/crises.js', root)), WHO = { NATO: 'NATO', UN: 'The UN', HOU: 'The Houthi movement', USA: 'The United States', ...GROUPS_N };
const add = x => { if (/\{[a-z]+-[a-z0-9-]+\}/.test(x)) x = x.replace(/\{[a-z]+-[a-z0-9-]+\}/g, '# %').replace(/\d+(?:[.,:/]\d+)*/g, '#'); // {id of a market} becomes a number on the page
  const t = x.replace(/\s+/g, ' ').trim(); if (t.length < 3 || !word.test(t) || url(t) || names.has(t) || /^[a-z0-9_:.\-/#]+$/.test(t) || /^>?[A-Z0-9]{2,6}$/.test(t) || /^(\d{1,2} )?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)( \d{4})?$/.test(t)) return; if (!out.has(t)) out.set(t, at); };
const CODE = new Set(['id', 'k', 'iso', 'side', 'type', 'icon', 'conf', 'u', 'f2', 'st', 'trend', 'src']);
const walk = (x, key) => {
  if (typeof x === 'string') { if (!CODE.has(key)) add(x); return; }
  if (Array.isArray(x)) { x.forEach((y, i) => { if (typeof y === 'string' && url(x[i + 1])) return; walk(y, key); }); return; } // [name of a source, address]
  if (x && typeof x === 'object') for (const [i, k] of Object.keys(x).entries()) { if (typeof x[k] === 'string' && url(Object.values(x)[i + 1])) continue; // the same in an object
    if (k === 'act' && x.who) add(`${WHO[x.who] || land[x.who]?.n} ${x.act}`); else walk(x[k], k); } // who does what is one sentence
};
for (const f of readdirSync(new URL('assets/content', root))) { const m = await import(new URL('assets/content/' + f, root)); for (const k in m) if (typeof m[k] !== 'function') { const part = (x, i) => { at = [f.replace('.js', ''), String(x?.name || x?.n || x?.id || (Array.isArray(m[k]) ? k : i)).slice(0, 60)]; walk(x, Array.isArray(m[k]) ? k : i); }; if (m[k] && typeof m[k] === 'object') for (const i in m[k]) part(m[k][i], i); else part(m[k], k); if (/^(TERR|GROUPS|MIN)$/.test(k)) Object.keys(m[k]).forEach(add); } }
if (existsSync(new URL('scripts/i18n/ui.json', root))) J('scripts/i18n/ui.json').forEach(x => out.set(x, ['ui', '']));
at = ['territory', '']; for (const f of J('data/disputes.json').features) { add(f.properties.name); if (f.properties.note) add(f.properties.note); }
for (const f of J('data/affected.json').features) for (const k of ['l', 'd']) if (f.properties[k]) add(f.properties[k]);
for (const x of J('scripts/land_claims.json')) add(x[3]);
at = ['geology', '']; for (const f of J('data/areas/top.json').features) { add(f.properties.n); if (f.properties.x) add(f.properties.x); }
at = ['geography', '']; for (const g of J('data/geonames.json')) if (g[4] === undefined || g[4] < 5) add(g[2]);
// names of cities come from scripts/build_names.py and scripts/i18n/names.cs.txt, a machine would translate them as words
at = ['state and government', '']; for (const x of Object.values(J('data/calendar.json').c)) for (const y of (x.note || '').split(/, (?!security|and )/)) { const t = y.replace(/\.$/, ''); if (t) add(t[0].toUpperCase() + t.slice(1)); }
for (const c of Object.values(land)) for (const y of c.l || []) { const t = y.split(':')[0]; if (!/\d/.test(t)) add(t); } // President: Name
at = ['question of a prediction market', '']; for (const q of Object.values(J('data/markets.json').m)) add(q.q.replace(/\d+/g, '#'));
at = ['name of a war, a crisis or an election', '']; { const n = {}; for (const f of readdirSync(new URL('data/events', root)).filter(f => /^\d{4}-\d\d\.json$/.test(f)).sort().slice(-3)) for (const e of J('data/events/' + f)) { const t = e[6].replace(/^\d{4} /, ''); if (t) n[t] = (n[t] || 0) + 1; } for (const t in n) if (n[t] > 2) add(t); } // topics of the automatic events that come back
at = ['sides', '']; for (const f of readdirSync(new URL('data/towns', root))) { const t = J('data/towns/' + f); (t.sides || []).forEach(s => add(s[1])); }
export const texts = [...out.keys()];
if (process.argv[2] === '--write') writeFileSync(process.argv[3], JSON.stringify([...out].map(([t, a]) => [t, ...a])));
else for (const f of readdirSync(new URL('data/i18n', root)).filter(f => /^\w+\.json$/.test(f))) { const d = J('data/i18n/' + f), m = texts.filter(t => !d[t]); console.log(f, `${texts.length - m.length} of ${texts.length}`, `${m.reduce((s, t) => s + t.length, 0)} letters missing`); }
if (process.argv[2]) console.log(texts.length, 'texts', texts.reduce((s, t) => s + t.length, 0), 'letters');
