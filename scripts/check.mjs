// Validates the hand-written content: node scripts/check.mjs
// Run it before every commit that touches assets/content or data.
import { readFileSync, readdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), J = f => JSON.parse(readFileSync(new URL(f, root))), bad = [], fail = m => bad.push(m);
const C = {}; for (const f of readdirSync(new URL('assets/content/', root))) Object.assign(C, await import(new URL('assets/content/' + f, root)));
const iso = new Set(Object.keys(J('data/countries.json'))), okD = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)), okC = c => Array.isArray(c) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90, okU = u => !u || /^https:\/\//.test(u);
const I = (l, w) => { for (const i of l || []) if (!iso.has(i)) fail(`${w}: unknown country ${i}`); }, uniq = (l, w) => { if (new Set(l).size !== l.length) fail(`${w}: duplicate id`); };
if (!okD(C.AS_OF)) fail('AS_OF is not a date');
if (C.AS_OF > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) fail('AS_OF is in the future');
uniq(C.CONFLICTS.map(c => c.id), 'CONFLICTS');
for (const c of C.CONFLICTS) { I(c.iso, 'conflict ' + c.id); if (!okC(c.c)) fail(`conflict ${c.id}: coordinates`); if (!(c.level >= 1 && c.level <= 5)) fail(`conflict ${c.id}: level`); if (!['up', 'steady', 'down'].includes(c.trend)) fail(`conflict ${c.id}: trend`); if (!c.now || !c.watch || !okU(c.src?.[1])) fail(`conflict ${c.id}: text or source`); }
for (const a of C.AXES) if (!C.CONFLICTS.some(c => c.id === a.conf)) fail(`axis ${a.t}: unknown conflict ${a.conf}`);
for (const e of C.TOP) { I(e.iso, 'event ' + e.d); if (!okD(e.d)) fail('event date ' + e.d); if (e.d > C.AS_OF) fail(`event ${e.d} is later than AS_OF`); if (!okU(e.u)) fail(`event ${e.d}: link`); }
for (const [k, l] of Object.entries(C.ADJ)) { I([k], 'ADJ'); for (const x of l) { if (x[0] && !okD(x[0])) fail(`ADJ ${k}: date ${x[0]}`); if (!Number.isFinite(x[1]) || Math.abs(x[1]) > 80) fail(`ADJ ${k}: points`); if (!x[2]) fail(`ADJ ${k}: reason missing`); } }
for (const p of C.PACTS) I(p.members, 'pact ' + p.id);
for (const [k, l] of Object.entries(C.INDEX)) for (const ix of l) for (const x of ix.items) if ((x[0] && !okD(x[0])) || !Number.isFinite(x[1]) || !x[2]) fail(`INDEX ${k} ${ix.id}: ${x[2]}`);
for (const e of C.ELECTIONS) { I([e.iso], 'election'); if (!okD(e.d)) fail(`election ${e.iso}: date`); if (!Array.isArray(e.whatIf) || !e.impact || !e.now) fail(`election ${e.iso}: incomplete`); if (!okU(e.src?.[1])) fail(`election ${e.iso}: source`); for (const v of e.polls?.v || []) if (!(v[1] >= 0 && v[1] <= 600)) fail(`election ${e.iso}: poll value ${v}`); }
for (const [k, l] of Object.entries(C.WINDOWS)) { if (!C.SCENARIOS.some(s => s.id === k)) fail(`window ${k}: unknown scenario`); let last = ''; for (const w of l) { if (!/^\d{4}-\d\d$/.test(w.from) || w.from > w.to || w.from <= last) fail(`window ${k}: ${w.from} to ${w.to}`); if (![1, 2, 3].includes(w.level)) fail(`window ${k}: level`); last = w.to; } }
for (const l of C.LINKS) if (!C.WINDOWS[l[0]] || !C.WINDOWS[l[1]] || !(l[2] > 0 && l[2] <= 60) || !l[3]) fail(`link ${l[0]} to ${l[1]}`);
for (const p of C.PACTS) { const d = C.PINFO[p.id]; if (!d || !d.duty || !d.limit || !d.now || ![1, 2, 3].includes(d.bind) || !okU(d.src?.[1])) fail(`profile of pact ${p.id}`); else for (const s of d.sc) if (!C.SCENARIOS.some(x => x.id === s)) fail(`pact ${p.id}: unknown scenario ${s}`); }
I(Object.keys(C.AT_WAR), 'AT_WAR');
const mk = JSON.parse(readFileSync(new URL('scripts/markets.json', root))), ids = new Set(mk.map(m => m.id)); uniq(mk.map(m => m.id), 'markets');
for (const id of Object.keys(C.WINDOWS)) { const c = C.CHANCE[id]; if (!c || !(c.p > 0 && c.p < 1) || !(c.grow > 0 && c.grow < 1) || !c.what) fail(`CHANCE ${id}`); for (const m of [...(c?.see || []), ...(c?.m ? [c.m] : [])]) if (!ids.has(m)) fail(`CHANCE ${id}: unknown market ${m}`); }
for (const t of C.OUTLOOK) for (const [, k] of t.matchAll(/\{([\w-]+)\}/g)) if (!ids.has(k)) fail(`OUTLOOK: unknown market ${k}`);
for (const s of C.SCENARIOS) { const t = C.STORY[s.id]; if (!t || t.beats.length !== s.phases.length) { fail(`story ${s.id}: one beat per phase needed`); continue; } for (const b of [t.open, ...t.beats, t.end]) if (!b.t || !b.x || b.v.length !== 3 || !okC(b.v)) fail(`story ${s.id}: ${b.t}`); }
for (const s of C.SCENARIOS) { const q = C.MOMENTS[s.id]; if (!q || q.length !== s.phases.length) { fail(`moments ${s.id}: one list per phase needed`); continue; } for (const m of q.flat()) { const w = `moment ${s.id}, ${m.t}`; if (!iso.has(m.who) && !['NATO', 'UN', 'HOU'].includes(m.who)) fail(`${w}: who`); if (!['blue', 'red', 'other'].includes(m.side) || !m.act || !m.t || !m.x) fail(`${w}: incomplete`); if (m.x.length > 340) fail(`${w}: text too long`); if (m.v.length !== 3 || !okC(m.v) || !m.p.length || !m.p.every(okC) || !m.a.every(x => ['ground', 'naval', 'air'].includes(x[0]) && x[1].length === 2 && x[1].every(okC)) || (m.z && (m.z.length !== 4 || !okC(m.z)))) fail(`${w}: coordinates`); } }
uniq(C.PROJECTS.map(q => q.id), 'PROJECTS');
for (const q of C.PROJECTS) { const w = `project ${q.id}`; if (!C.PKIND[q.k] || !C.PSTAT[q.st] || !q.s || !q.n || !q.now || !q.matters || !q.risk) fail(`${w}: incomplete`); if (!(q.est?.length === 3 && q.est[0] >= 2027 && q.est[0] < q.est[1] && q.est[1] < q.est[2]) || !(q.never >= 0 && q.never < 1)) fail(`${w}: dates`); if (q.off && !(q.off[0] && q.off[1] >= 2026.5)) fail(`${w}: official date`); if (!q.c.every(okC) || q.c.length < 2 || !okU(q.src?.[1])) fail(`${w}: route or source`); for (const k of [...Object.keys(q.hit), ...q.eff.map(e => e[0])]) if (!C.WINDOWS[k]) fail(`${w}: unknown crisis ${k}`); }
for (const c of C.COMBOS) for (const i of c.ids) if (!C.WINDOWS[i]) fail(`combination ${c.n}: ${i}`);
for (const k of Object.keys(C.DEFACTO)) iso.add(k);
for (const s of C.SCENARIOS) for (const p of s.phases) { for (const r of Object.values(p.roles)) for (const l of Object.values(r)) I(l, `scenario ${s.id}`); if (!p.t || !p.x || !p.arrows.every(a => a.c.every(okC))) fail(`scenario ${s.id}: ${p.t}`); }
for (const f of [...C.FLEETS, ...C.BASES, ...C.PORTS, ...C.STRATEGIC]) if (!okC(f.c)) fail(`place ${f.name}: coordinates`);
for (const f of ['front', 'feed', 'calendar', 'markets', 'front-history', 'events/index']) try { J(`data/${f}.json`); } catch (e) { fail(`data/${f}.json: ${e.message}`); }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`OK: ${C.CONFLICTS.length} conflicts, ${C.AXES.length} axes, ${C.TOP.length} events, ${C.ELECTIONS.length} elections, ${C.PACTS.length} pacts, ${C.SCENARIOS.length} scenarios, ${C.PROJECTS.length} projects, as of ${C.AS_OF}`);
