import { createMap, LAYERS, PJ, ROUTE_COL, ROUTE_NAME, DEPTH } from './map.js';
import { AFF, iconURL, SIDE, texURL } from './icons.js';
import { phone, phoneTab, snap as sheet } from './phone.js';
import { LANGS, lang, start as speak, tr } from './i18n.js';
import { PACTS, BANDS, bandOf, SOV, DISPUTED, factors, score, trend, nextBands, gradient, inPact, yearBefore, INDEX, DEFACTO, MOVED, indexValue } from './score.js';
import { SEA, NOSEA } from './content/claims.js';
import { MIN, GROUPS, SITES } from './content/resources.js';
import { HYB, HK, HYB_NOTE, HWAR } from './content/hybrid.js';
import { WHEN, PACE } from './content/why.js';
import { EVENTS, LIMITED, FLARE, INTRO } from './content/mainline.js';
import { HOW, BLOCS } from './content/blocs.js';
import { VOTES, voteOdds } from './content/votes.js';
import { TERR } from './content/disputed.js';
import { GROUPS_N } from './content/crises.js';
import { CONFLICTS, AXES, TOP, AS_OF } from './content/conflicts.js';
import { DETAIL, TALLY } from './content/detail.js';
import { ABOUT, CONF_OF } from './content/about.js';
import { BASES, FLEETS, CHOKES, ROUTES, RES_TYPES, RESOURCES, PORTS, STRATEGIC } from './content/places.js';
import { ELECTIONS } from './content/elections.js';
import { SCENARIOS } from './content/scenarios.js';
import { WINDOWS, WIN_START, WIN_MONTHS, WIN_SRC, LINKS } from './content/windows.js';
import { PINFO, BIND } from './content/pacts-info.js';
import { IDS, mon, winAt, phaseAt, pressure, tension, alone, schedule, calibrate, run, finished, setVotes, setNow } from './sim.js';
import { STORY } from './content/story.js';
import { MOMENTS } from './content/moments.js';
import { FORCES } from './content/forces.js';
import { WARS } from './content/wars.js';
import { EST, SRC_KIND, estimate } from './content/estimates.js';
import { UNIT, unitOf } from './units.js';
import { PROJECTS, PKIND, PSTAT } from './content/projects.js';
import { GROUPS_ARMED as GA, GKIND, SIDE_GROUP, AREA_GROUP, MORE_GROUPS } from './content/groups.js';
import { NOWCRISES, OUTLOOK, CHANCE, CFR, COMBOS } from './content/outlook.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => /^https?:\/\//.test(u || '') ? esc(u) : '#';
const link = s => s && s[1] ? `<a class="src" href="${url(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>` : s ? `<span class="src">${esc(s[0])}</span>` : '';
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); });
const DAY = 864e5, START = '2022-02-24';
const iso = t => new Date(t).toISOString().slice(0, 10);
const plus = (d, n) => iso(Date.parse(d) + n * DAY);
const fmt = d => { const [y, m, x] = d.slice(0, 10).split('-'); return `${x}/${m}/${y}`; };
const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ww3-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ww3-' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

speak();
const pulse = await fetch('data/pulse.json').then(r => r.ok ? r.json() : null).catch(() => null);
const [world, control, countries, cities, hist, months, disputes, geonames, calendar, markets] = await Promise.all(['data/world.json', 'data/control.json', 'data/countries.json', 'data/cities.json', 'data/front-history.json', 'data/events/index.json', 'data/disputes.json', 'data/geonames.json', 'data/calendar.json', 'data/markets.json'].map(json))
  .catch(e => { $('loading').textContent = 'The map data could not be loaded. Please reload the page.'; throw e; });
let front = await json('data/front.json').catch(() => null), feed = await json('data/feed.json').catch(() => ({ items: [], sources: [] }));
// unrecognised states and rival governments become entries of their own, with their area taken from the disputed or controlled regions
const defacto = { type: 'FeatureCollection', features: [] };
for (const [id, e] of Object.entries(DEFACTO)) {
  if (e.n) countries[id] = { ...(countries[id] || {}), n: e.n, r: e.r, c: e.c, k: 8, l: e.l, nolabel: !e.world };
  const f = e.poly ? disputes.features.find(x => x.properties.name === e.poly) : e.ctl ? control.features.find(x => x.properties.label === e.ctl) : null;
  if (f) defacto.features.push({ type: 'Feature', properties: { id }, geometry: f.geometry });
}
const TERR_ID = Object.fromEntries(Object.entries(DEFACTO).filter(x => x[1].poly).map(([id, e]) => [e.poly, id])); Object.assign(TERR_ID, { 'Western Sahara': 'ESH', 'Northern Cyprus': 'CYN', Taiwan: 'TWN', Kosovo: 'KOS' });
const real = iso(Date.now()), TODAY = real > AS_OF ? real : AS_OF;

const S = { tab: 'live', date: TODAY, span: 7, feedKind: 'key', region: '', elv: 'key', elf: 'all', shade: store.get('shade', 'bands'), pacts: [], win: 0, hz: 24, picks: [], man: {}, likely: true, story: null, pm: 47, pk: 'all', pjmap: false, min: '', mm: 'p', bloc: false, zone: null, grp: store.get('grp2', [...store.get('grp', ['war', 'politics', 'terrain']), 'raw']), sel: null, scen: null, phase: 0, what: null, frontLive: false,
  own: store.get('own', {}), plan: store.get('plan', { sides: {}, arrows: [], pins: [] }), tool: null, brush: { side: 'blue', kind: 'ground' }, from: null, band: null };
const C = id => countries[id];
const flag = id => { const f = C(id)?.f; return f ? String.fromCodePoint(...[...f].map(x => 127397 + x.charCodeAt(0))) : ''; };
const name = id => C(id)?.n || id;
const atNow = () => S.date === TODAY;

// ---------------------------------------------------------------- score with own edits and previews
const ownScore = (id, d = S.date) => { const base = SOV[id] || id; if (S.own[base] !== undefined && d >= AS_OF) return S.own[base]; return score(id, d) + (S.what && S.what.iso === base ? S.what.v : 0); };
const TREND = v => v >= 20 ? '#1d55a8' : v >= 8 ? '#6ea3da' : v >= 2 ? '#c3daee' : v <= -20 ? '#a92e39' : v <= -8 ? '#d9827c' : v <= -2 ? '#efc5bc' : '#eef0ec';
const ROLE = { fight: { blue: '#1d4f9f', red: '#9f2330' }, treaty: { blue: '#6fa2d8', red: '#d37a76' }, support: { blue: '#c6dbee', red: '#f0cbc3' } };

function roles() { // country -> colour for a scenario or a plan
  if (S.tab === 'elections' && S.elv === 'all') return Object.fromEntries(Object.keys(countries).map(i => [i, elCol(i)]));
  if (S.tab === 'projects') return roleCol({});
  if (shiftNow()) return null;
  if (S.story) return roleCol(mergeRoles(S.story.steps[S.story.i].ro));
  if (fut()) return roleCol(mergeRoles([WORLD_TODAY, ...running(S.win).map(r => r.s.phases[r.p].roles)]));
  if (S.tab === 'scenarios' && S.scen) { const out = {}; for (const r of ['support', 'treaty', 'fight']) for (const s of ['blue', 'red']) for (const i of S.scen.phases[S.phase].roles[r]?.[s] || []) out[i] = ROLE[r][s]; return out; }
  if (S.tab === 'planner' && Object.keys(S.plan.sides).length) return Object.fromEntries(Object.entries(S.plan.sides).map(([i, [r, s]]) => [i, s === 'none' ? '#f2f2ec' : ROLE[r][s]]));
  return null;
}
// one colour per pact: blues and greens for Western ones, reds and oranges for the other pole, the rest for regional alliances
const PCOL = { nato: '#2f63b3', eu: '#e0b400', 'us-asia': '#4aa3df', aukus: '#0b7285', fveyes: '#6741d9', quad: '#12b886', jef: '#74c0fc', fpda: '#3bc9db', cofa: '#91a7ff', mnna: '#8fd3c8', rio: '#5c7cfa', auspac: '#099268', eucand: '#ffe066',
  csto: '#c92a2a', union: '#7a0c1e', 'ru-nk': '#e8590c', 'cn-nk': '#f76707', 'ru-ir': '#a61e4d', sco: '#ff8787', brics: '#ffa94d', aes: '#862e9c', mecca: '#2b8a3e', mmdc: '#94d82d', gcc: '#5c940d', shusha: '#cc5de8' };
const memberOf = id => S.pacts.filter(k => inPact(PACTS.find(p => p.id === k), id, S.date));
const DEF = ['nato', 'us-asia', 'eu', 'csto', 'union', 'ru-nk', 'cn-nk', 'aes', 'mecca', 'gcc', 'shusha', 'cofa', 'auspac', 'rio'];
const PSET = { def: ['Defence treaties', () => DEF], blue: ['Western', () => PACTS.filter(p => p.side === 'blue').map(p => p.id)], red: ['Russia and China', () => PACTS.filter(p => p.side === 'red').map(p => p.id)], all: ['All 25', () => PACTS.map(p => p.id)], none: ['None', () => []] };
// ---- risk windows
const MN = 'January February March April May June July August September October November December'.split(' '), monName = m => `${MN[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const sc = id => SCENARIOS.find(x => x.id === id), NPH = Object.fromEntries(SCENARIOS.map(s => [s.id, s.phases.length]));
const HZ = { 6: '6 months', 12: '1 year', 24: '2 years', 48: '4 years' }, shortMon = i => `${MN[+mon(i).slice(5) - 1].slice(0, 3)} ${mon(i).slice(0, 4)}`;
const pct = v => v > 0 && v < .01 ? '<1 %' : v > .99 ? '>99 %' : `${Math.round(v * 100)} %`;
const fut = () => S.tab === 'scenarios' && !S.scen && !S.story; // the overview that runs into the future
const VP = {}, fxKey = {}, mIdx = d => (+d.slice(0, 4) - 2027) * 12 + +d.slice(5, 7) - 1, voteFrom = v => mIdx(v.d) + v.from + 1; S.vf = {}; // chances of election results and what they do to the crises, vf = results chosen by the reader
S.use = store.get('use', {}); let PARTS = {}; // evidence for each crisis, see content/estimates.js
setNow(mIdx(TODAY));
function weigh() { for (const id of IDS) { PARTS[id] = estimate(id, markets.m, pulse, S.use, HWAR[id]); CHANCE[id].p = PARTS[id].p; } for (const v of VOTES) VP[v.iso] = voteOdds(v, markets.m); setVotes(VOTES.map(v => ({ k: v.iso, m: voteFrom(v), p: VP[v.iso].p, e: v.o.map(o => o.eff) }))); CAL = BASELINE = null; simKey = mlKey = mvKey = ''; for (const o of [effKey, chainKey, fxKey]) for (const k in o) delete o[k]; }
let CAL = null, BASELINE = null, simKey = '', simVal = null;
// Everything the overview needs for the current choice: start months, chances with and without the choice, and what is more likely than not
function sim() {
  const key = JSON.stringify([S.picks, S.man, S.hz, S.likely]); if (key === simKey) return simVal;
  CAL ??= calibrate(CHANCE, NPH); BASELINE ??= run({}, CAL, CHANCE, NPH);
  const H = S.hz, start = schedule(S.picks, S.man, NPH, H), now = S.picks.length ? run(start, CAL, CHANCE, NPH) : BASELINE, auto = {};
  if (S.likely) for (const id of IDS) if (start[id] === undefined) { const m = now.median(id, H); if (m !== null) auto[id] = m; }
  simKey = key; return simVal = { H, start, auto, now, base: BASELINE, solo: Object.fromEntries(S.picks.map(id => [id, alone(id, NPH, H)])) };
}
// crises on the map in month i. Chosen ones run their full course, likely ones and those of today stay in the first phase
const startP = id => NOWCRISES.includes(id) && /present/i.test(sc(id).phases[0].t) ? 1 : 0; // the first phase of some crises describes today, so an outbreak begins with the second
const running = i => { const R = sim(); return IDS.filter(id => R.start[id] !== undefined && i >= R.start[id] || R.auto[id] !== undefined && i >= R.auto[id] || NOWCRISES.includes(id)).map(id => { const on = R.start[id] !== undefined && i >= R.start[id]; return { id, s: sc(id), p: on ? phaseAt(R.start[id], i, NPH[id]) : R.auto[id] !== undefined && i >= R.auto[id] ? startP(id) : 0, how: on ? 'pick' : R.auto[id] !== undefined && i >= R.auto[id] ? 'auto' : 'now' }; }); };
const RANK = { support: 1, treaty: 2, fight: 3 }, WORLD_TODAY = SCENARIOS.find(s => s.id === 'global').phases[0].roles;
function mergeRoles(list) { const o = {}; for (const r of list) for (const k of ['support', 'treaty', 'fight']) for (const q of ['blue', 'red']) for (const c of r[k]?.[q] || []) if (!o[c] || RANK[k] > RANK[o[c][0]]) o[c] = [k, q]; return o; }
const roleCol = o => Object.fromEntries(Object.keys(countries).map(i => [i, o[i] ? ROLE[o[i][0]][o[i][1]] : '#e6e7e1']));
function pulled(i) { const n = {}; for (const r of running(i)) for (const k of ['fight', 'treaty', 'support']) for (const q of ['blue', 'red']) for (const c of r.s.phases[r.p].roles[k]?.[q] || []) { const l = (n[c] ??= []); if (!l.some(x => x.id === r.id)) l.push({ id: r.id, k }); } return n; }
const cause = (id, R) => { const o = Object.keys(R.start); return pressure(id, R.start[id], R.start, NPH).find(x => R.start[x.from] < R.start[id] || o.indexOf(x.from) < o.indexOf(id)); }; // what brought a chosen crisis to its month
const why = (id, i, R) => pressure(id, i, R.start, NPH); // reasons that push a crisis in month i
// the change of the blocs that the map shows at the moment: a story step or a scenario with the switch on
const shiftNow = () => S.story ? S.story.steps[S.story.i]?.bl || null : S.tab === 'scenarios' && S.scen && S.bloc ? shiftOf([S.scen.id], [.35, .7, 1][S.phase] ?? 1) : null;
const shiftOf = (ids, f = 1) => { const o = {}; for (const id of ids) for (const [i, v] of BLOCS[id]?.s || []) o[i] = (o[i] || 0) + v * (typeof f === 'number' ? f : f[id] ?? 1); for (const i in o) o[i] = Math.max(-45, Math.min(45, Math.round(o[i]))); return o; };
const after0 = (i, v) => Math.max(-95, Math.min(100, ownScore(i) + v)), sideOf = s => /blue/.test(bandOf(s).id) ? 'blue' : /red/.test(bandOf(s).id) ? 'red' : 'none';
function paint() {
  const sh = shiftNow(), ro = roles(), by = {}, pact = S.tab === 'alliances' && S.pacts.length, strip = {}, plain = !ro && !pact && !LAYER.colours && !S.what && !sh && S.tab !== 'resources'; let used = false;
  for (const id in countries) {
    const base = SOV[id] || id;
    if (plain) { by[id] = '#d9dcd3'; continue; }
    if (S.tab === 'resources') { by[id] = minCol(id); continue; }
    if (DISPUTED[id]) { by[id] = id === 'ATA' ? '#dfe5e6' : '#d5d2c6'; continue; }
    if (ro) { by[id] = ro[base] || '#e6e7e1'; continue; }
    if (pact) { const m = memberOf(base); by[id] = m.length === 1 ? PCOL[m[0]] : '#e3e5df'; if (m.length > 1) { strip[id] = m.map(x => PCOL[x]); used = true; } continue; }
    const s = sh ? after0(id, sh[base] || 0) : ownScore(id); let col = sh ? gradient(s) : S.shade === 'gradient' ? gradient(s) : S.shade === 'trend' ? TREND(trend(id, S.date)) : bandOf(s).fill;
    if (S.band && bandOf(s).id !== S.band) col = '#c5cac8';
    by[id] = col;
  }
  townsDraw(); M.colors(by); M.land(plain && LAYER.depth ? 0 : 1); M.stripes(used ? strip : null); M.members(sh ? Object.keys(sh).filter(i => Math.abs(sh[i]) >= 4) : S.what ? [S.what.iso] : S.sel?.t === 'pact' ? PACTS.find(x => x.id === S.sel.id).members.filter(i => inPact(PACTS.find(x => x.id === S.sel.id), i, S.date)) : []); legend(plain);
}
function legend(plain) {
  const ro = roles(); let h = ''; $('legend').hidden = !!plain && !S.zone; const tw = S.sel?.t === 'conflict' && !S.story ? (TW[S.sel.id] && LAYER.control ? twLegend(S.sel.id) : '') + (LAYER.affected ? affLegend(S.sel.id) : '') : ''; if (plain) { if (S.zone || tw) { $('legend').hidden = false; $('legend').innerHTML = tw + (S.zone ? zoneLegend() : ''); } return; }
  if (S.tab === 'resources') h = minLegend();
  else if (shiftNow()) h = `<div class="grad" style="background:linear-gradient(90deg,${[-100, -60, -35, -15, 0, 15, 38, 65, 100].map(gradient).join(',')})"></div><div class="ends"><span>−100 red</span><span>after this crisis</span><span>+100 blue</span></div><small>Yellow outline: moves by 4 points or more</small>`;
  else if (ro && S.tab === 'elections') h = `<div class="plg">${ECOL.map(x => `<span><i style="background:${x[1]}"></i>${x[2]}</span>`).join('')}<span><i style="background:#8f98a0"></i>no date</span></div><small>Time to the next national election</small>`;
  else if (S.tab === 'projects') h = `<div class="plg">${['Probably finished', 'Could be finished', 'Probably not finished'].map((t, k) => `<span><i class="ln" style="background:${PJ[2 - k]}"></i>${t}</span>`).join('')}</div><small>By ${esc(monName(mon(S.pm)))}. Most routes are schematic, ${PROJECTS.filter(q => q.g).length} follow a published course.</small>`;
  else if (ro && fut()) h = `<div class="lg3">${['fight', 'treaty', 'support'].map(r => `<span><i style="background:${ROLE[r].blue}"></i><i style="background:${ROLE[r].red}"></i>${{ fight: 'At war', treaty: 'Bound by treaty', support: 'Support' }[r]}</span>`).join('')}</div><small>${esc(monName(mon(S.win)))}. Rings: chance of a flare-up by then, red once it has started. <i class="ln" style="background:#b45f06"></i> Raises the chance elsewhere</small>`;

  else if (ro) { const n = S.scen?.sides && S.tab === 'scenarios' ? S.scen.sides : ['Blue side', 'Red side']; h = `<div class="lg3">${['fight', 'treaty', 'support'].map(r => `<span><i style="background:${ROLE[r].blue}"></i><i style="background:${ROLE[r].red}"></i>${{ fight: 'At war', treaty: 'Bound by treaty', support: 'Support' }[r]}</span>`).join('')}</div><small>${esc(n[0])} and ${esc(n[1])}</small>`; }
  else if (S.tab === 'alliances' && S.pacts.length) h = `<div class="plg">${S.pacts.slice(0, 8).map(k => `<button data-pi="${k}"><i style="background:${PCOL[k]}"></i>${esc(PACTS.find(p => p.id === k).name)}</button>`).join('')}${S.pacts.length > 8 ? `<span>and ${S.pacts.length - 8} more</span>` : ''}</div><small>Stripes mark countries in several of them. </small><button class="lk" data-act="nopact">Back to alignment</button>`;
  else if (S.shade === 'trend') h = `<div class="scale">${[-20, -8, -2, 0, 2, 8, 20].map(v => `<span style="background:${TREND(v)}"></span>`).join('')}</div><div class="ends"><span>Moved towards red</span><span>12 months</span><span>Moved towards blue</span></div>`;
  else if (S.shade === 'gradient') h = `<div class="grad" style="background:linear-gradient(90deg,${[-100, -60, -35, -15, 0, 15, 38, 65, 100].map(gradient).join(',')})"></div><div class="ends"><span>−100 red</span><span>0</span><span>+100 blue</span></div>`;
  else h = `<div class="bands">${BANDS.map(b => `<button data-band="${b.id}" class="${S.band === b.id ? 'on' : ''}" title="${esc(b.text)}"><i style="background:${b.fill}"></i>${b.name.replace(' ', '<br>')}</button>`).join('')}</div>`;
  if (LAYER.areas && !S.story && S.tab !== 'resources') h += `<div class="plg arg">${S.min ? `<span><i style="background:${ACOL}"></i>${esc(MIN[S.min].n)}</span>` : Object.entries(GROUPS).map(([g, t]) => `<span><i style="background:${GCOL[g]}"></i>${t.split(' and ')[0]}</span>`).join('')}</div>`;
  if (S.zone && !S.story) h = zoneLegend() + h; $('legend').innerHTML = tw + h;
}

// ---------------------------------------------------------------- events
const cache = {}; const KIND = { strike: 'Strike', ground: 'Ground fighting', naval: 'Naval incident', attack: 'Attack', diplomacy: 'Diplomacy', politics: 'Politics', other: 'Other', news: 'Headline', front: 'Front line' };
async function month(m) { if (!months.includes(m)) return []; return cache[m] ??= json(`data/events/${m}.json`).then(a => a.map(e => ({ d: e[0], k: e[1], c: [e[2], e[3]], p: e[4], iso: e[5] ? [e[5]] : [], topic: e[6], kill: e[7], inj: e[8], side: e[9], s: e[10], u: e[11], claim: e[12] || 0, auto: 1 }))).catch(() => []); }
async function eventsBetween(a, b) { const ms = new Set(); for (let t = a.slice(0, 7); t <= b.slice(0, 7);) { ms.add(t); const [y, m] = t.split('-').map(Number); t = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; } return (await Promise.all([...ms].map(month))).flat().filter(e => e.d >= a && e.d <= b); }
const REG = { eu: ['Europe', [-25, 34, 60, 82]], me: ['Middle East', [25, 11, 64, 42]], as: ['Asia and Pacific', [60, -50, 180, 60]], af: ['Africa', [-20, -36, 52, 24]], am: ['Americas', [-170, -57, -32, 75]] };
const inReg = c => { if (!S.region) return true; const b = REG[S.region][1]; return c && c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3]; };
const toll = e => { const l = [e.kill && `${e.kill} killed`, e.inj && `${e.inj} injured`].filter(Boolean).join(', '); return l && (e.claim ? `${l}, a claim of one side or of state media, not verified` : `reported ${l}`); };
const soft = k => k === 'diplomacy' || k === 'politics' || k === 'other';
const title = e => e.h || (e.k === 'front' || e.k === 'news' ? e.x : soft(e.k) && e.topic ? e.topic : `${KIND[e.k]} in ${e.p}`);
const CONFLICTY = new Set(['strike', 'ground', 'naval', 'attack']);
let shown = [], groups = [], seq = 0;

async function refresh() {
  const n = ++seq, a = plus(S.date, -S.span + 1), ev = await eventsBetween(a, S.date); if (n !== seq) return;
  const top = TOP.filter(e => e.d >= a && e.d <= S.date), autos = ev.filter(e => !top.some(t => t.d === e.d && t.k === e.k && Math.hypot(t.c[0] - e.c[0], t.c[1] - e.c[1]) < .8));
  S.top = top; S.auto = autos;
  const war = S.grp.includes('war'), pol = S.grp.includes('politics'), on = [...top, ...autos.filter(e => CONFLICTY.has(e.k))].filter(e => e.c && (war === pol || (soft(e.k) ? pol : war))), by = new Map();
  for (const e of on) { const k = e.c.map(x => x.toFixed(1)).join(); (by.get(k) || by.set(k, []).get(k)).push(e); }
  groups = [...by.values()].map(items => { items.sort((x, y) => (y.h ? 1 : 0) - (x.h ? 1 : 0) || y.d.localeCompare(x.d)); return { c: items[0].c, k: items[0].k, side: items[0].side, items }; });
  M.events(groups);
  const live = atNow(), h = hist.f.findLast(x => x.d <= S.date);
  M.front(live && front ? front : { pre2022: hist.p, occupied: h?.o, contested: h?.k, ukr: h?.u }); townsDraw();
  M.conflicts(['scenarios', 'planner', 'elections'].includes(S.tab) ? [] : S.date >= '2026-12-01' ? CONFLICTS : CONFLICTS.filter(c => +c.since <= +S.date.slice(0, 4) && c.level > 1).map(c => ({ ...c, level: 2, past: 1 }))); // the intensity is known only for today
  axes(); vis(); paint(); if (S.tab === 'live') list(); if (S.sel?.t === 'country') country(S.sel.id, false); if (S.sel?.t === 'conflict' && $('holdbox') && TW[S.sel.id]) $('holdbox').innerHTML = holdHTML(S.sel.id);
}
// ---------------------------------------------------------------- who holds what in the other wars, on any day since March 2022
const TW = {}, NOTOWN = new Set(['resources', 'projects', 'elections', 'planner', 'alliances']);
const holder = (p, d) => { for (const [t, w] of p[6] || []) if (d < t) return w; return p[2]; }, TKIND = { t: '', a: 'Airfield', b: 'Military base', p: 'Port', x: 'Border crossing', h: 'Height', s: 'Pressure from', i: 'Industry or oil', r: 'Countryside' };
// A holder takes its colour from the same scale as the countries. sides[2] says from where: own (the country itself), the id of a country or rival government,
// or a number on the scale. After the slash stands the texture, and @date: changes it from that day on.
const gScore = (g, d = S.date) => g.as ? ownScore(g.as, d) : (g.f || []).reduce((s, x) => s + x[0], 0); // lean of a group, see content/groups.js
const twSide = (c, k) => TW[c].sides.find(x => x[0] === k), LIGHT = h => [1, 3, 5].reduce((a, i, n) => a + parseInt(h.slice(i, i + 2), 16) * [.3, .59, .11][n], 0) > 130;
const hue = s => S.band && bandOf(s).id !== S.band ? '#c5cac8' : S.shade === 'gradient' ? gradient(s) : S.shade === 'trend' ? '#e6e7e1' : bandOf(s).fill;
const look = (c, k, d = S.date) => { if (k === 'mix' || k.includes('+')) { const f = hue(ownScore(TW[c].iso[0], d)); return { mix: 1, col: f, tex: 'x', ink: LIGHT(f) ? 0 : 1 }; }
  const v = twSide(c, k)?.[2] || '0/1', m = /^(.*)@(\d{4}-\d\d-\d\d):(.*)$/.exec(v), [who, tex] = (m ? d < m[2] ? m[1] : m[3] : v).split('/'), g = GA[SIDE_GROUP[c]?.[k]], f = hue(who === 'own' ? ownScore(TW[c].iso[0], d) : /^-?\d+$/.test(who) ? g ? gScore(g, d) : +who : ownScore(who, d));
  return { own: who === 'own' && !tex, col: f, tex, ink: LIGHT(f) ? 0 : 1 }; };
const swCSS = q => `background:${q.tex ? `url(${texURL(q.ink, q.tex)}) 0 0/8px 8px ` : ''}${q.col}`, sw = (c, k) => `<i class="sw tx" style="${swCSS(look(c, k))}"></i>`, affSw = k => `<i class="sw tx" style="${swCSS({ col: '#e9ebe6', ink: 0, tex: AFF[k][1] })}"></i>`;
const twName = (c, w) => w.split('+').map(k => twSide(c, k)?.[1] || k).join(' and ');
const twLegend = id => { const w = TW[id], at = (w.hist.findLast(h => h[0] <= S.date) || w.hist[0])[1]; return `<div class="twl"><b>${esc(CONFLICTS.find(c => c.id === id).name)}, who holds what</b>${w.sides.filter(x => at[x[0]]).map(([k, n]) => `<span>${sw(id, k)}${esc(n)}</span>`).join('')}${at.mix || id === 'gaza' ? `<span>${sw(id, 'mix')}${id === 'gaza' ? 'Contested, or between the Yellow and Orange Line' : 'Contested or shared'}</span>` : ''}<small>Colour: which bloc the holder belongs to. Pattern: which group.</small></div>`; };
let AF = []; // provinces hit by violence, for conflicts without a map of control
const affOf = id => AF.filter(a => a.c === id && a.d <= S.date);
const affLegend = id => { const l = affOf(id); return l.length ? `<div class="twl"><b>Regions hit by violence</b>${l.map(a => `<span>${affSw(a.k)}${esc(a.l)}</span>`).join('')}</div>` : ''; };
const affHTML = id => { const l = affOf(id); return l.length ? `<section><h3>Where it is fought</h3>${l.map(a => `<div class="mini">${affSw(a.k)}<p><b>${esc(a.l)}</b> <small>${a.n.map(esc).join(', ')}</small></p></div>`).join('')}<p class="note">Whole provinces, chosen by this site from reports. Nobody publishes a map of who controls which town here.</p></section>` : ''; };
let twKey = '';
function townsDraw() {
  const k = [S.date, Object.keys(TW).length, S.shade, S.band, JSON.stringify(S.own)].join(); if (k === twKey || !Object.keys(TW).length) return; twKey = k; const pts = [], zn = [];
  for (const c in TW) { const w = TW[c]; if (S.date < w.zones[0][0]) continue;
    for (const [who, g] of w.zones.findLast(z => z[0] <= S.date)[1]) { const q = look(c, who); zn.push({ type: 'Feature', properties: { c, who, ...(q.own ? { own: 1 } : { tex: `t-${q.ink}-${q.tex}` }), ...(q.own || q.mix ? {} : { col: q.col }) }, geometry: { type: 'MultiPolygon', coordinates: g } }); }
    w.pts.forEach((p, i) => { if ('shr'.includes(p[3])) return; const q = look(c, holder(p, S.date)); pts.push({ type: 'Feature', properties: { c, i, n: p[4], z: p[5], col: q.mix ? '#fff' : q.col, rim: q.mix || !q.ink ? '#2b2136' : '#fff', mix: q.mix ? 1 : 0 }, geometry: { type: 'Point', coordinates: [p[0], p[1]] } }); }); }
  M.towns(pts, zn, Object.keys(TW).flatMap(c => TW[c].iso));
}
const townPop = (pr, ll) => { const w = TW[pr.c], p = w.pts[pr.i], h = holder(p, S.date), past = (p[6] || []).map(([d, x], i, l) => `<li>${i ? `From ${fmt(l[i - 1][0])} to` : 'Until'} ${fmt(d)}: ${esc(twName(pr.c, x))}</li>`).join('');
  M.popup([p[0], p[1]], `<h4>${esc(p[4] || TKIND[p[3]] || 'Place')}</h4><p class="note">${TKIND[p[3]] && p[4] ? TKIND[p[3]] + '. ' : ''}${h.includes('+') ? 'Contested or shared' : 'Held by'}</p><p>${sw(pr.c, h)} ${h.split('+').map(k => { const x = SIDE_GROUP[pr.c]?.[k]; return x ? `<button class="lk" ${x[0] === '>' ? `data-iso="${x.slice(1)}"` : `data-gr="${x}"`}>${esc(twName(pr.c, k))}</button>` : esc(twName(pr.c, k)); }).join(' and ')}</p>${past ? `<ul>${past}</ul>` : ''}<p><button class="lk" data-conf="${CONFLICTS.some(c => c.id === pr.c) ? pr.c : 'levant'}">Open the conflict</button></p><p class="note">${w.note ? 'From dated reports' : 'Map kept by volunteers on Wikipedia'}, state of ${fmt(w.edited)}.${w.note ? '' : ' Dates show the month of the change.'}</p>`); };
function holdHTML(id) { // shares of the places on the map, their course over time and the latest changes
  const w = TW[id]; if (!w) return ''; const at = w.hist.findLast(h => h[0] <= S.date) || w.hist[0], sum = c => Object.values(c).reduce((a, b) => a + b, 0), n = sum(at[1]), ks = w.sides.filter(x => w.hist.some(h => h[1][x[0]])), H = w.hist, T0 = Date.parse(H[0][0]), span = Math.max(DAY * 30, Date.parse(TODAY) - T0), X = i => i < H.length ? (Date.parse(H[i][0]) - T0) / span * 320 : 320;
  const row = ([k, nm]) => { const v = at[1][k] || 0; return `<div class="hold">${sw(id, k)}<span>${esc(nm)}</span><b>${v}</b><small>${n ? pct(v / n) : ''}</small></div>`; };
  const bars = H.map(([d, c], i) => { let y = 0; const t = sum(c); return [...ks.map(x => x[0]), 'mix'].map(k => { const h = (c[k] || 0) / t * 74, r = h ? `<rect x="${X(i).toFixed(1)}" y="${y.toFixed(1)}" width="${(X(i + 1) - X(i) + .3).toFixed(1)}" height="${h.toFixed(1)}" fill="url(#w-${k})"/>` : ''; y += h; return r; }).join(''); }).join('');
  const seen = w.chg.filter(c => c[0] <= S.date).slice(0, 10);
  return `<section><h3>Who holds what</h3><p class="note">${n} towns, bases and ports on ${fmt(at[0])}${w.edited < '2026-09-01' && atNow() ? `. The map was last edited on ${fmt(w.edited)}, so newer changes may be missing` : ''}.</p>${ks.filter(x => at[1][x[0]]).map(row).join('')}${at[1].mix ? `<div class="hold">${sw(id, 'mix')}<span>Contested or shared</span><b>${at[1].mix}</b><small>${pct(at[1].mix / n)}</small></div>` : ''}
    ${H.length > 3 ? `<svg class="stack" viewBox="0 0 320 90" role="img" aria-label="Share of places held since ${fmt(H[0][0])}"><defs>${[...ks.map(x => x[0]), 'mix'].map(k => { const q = look(id, k); return `<pattern id="w-${k}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${q.col}"/>${q.tex ? `<image href="${texURL(q.ink, q.tex)}" width="8" height="8"/>` : ''}</pattern>`; }).join('')}</defs>${bars}<text x="0" y="87">${fmt(H[0][0]).slice(3)}</text><text x="320" y="87" text-anchor="end">${fmt(TODAY).slice(3)}</text></svg>` : ''}</section>
    ${seen.length ? `<section><h3>Places that changed hands</h3>${seen.map(c => `<button class="row slim" data-at="${c[4]},${c[5]}">${sw(id, c[3])}<span class="grow"><b>${esc(c[1])}</b><small>${esc(twName(id, c[2]))} → ${esc(c[3].includes('+') ? 'contested' : twName(id, c[3]))}</small></span><span class="num">${fmt(c[0]).slice(3)}</span></button>`).join('')}<p class="note">${w.note ? esc(w.note) + ' ' : ''}${w.src.map(u => link([/Module:/.test(u) ? 'Wikipedia, control map' : /wikipedia/.test(u) ? 'Wikipedia, ' + decodeURIComponent(u.split('/wiki/')[1]).replace(/_/g, ' ') : /criticalthreats/.test(u) ? 'Critical Threats, weekly review' : /crisisgroup/.test(u) ? 'International Crisis Group' : new URL(u).hostname, u])).join(' ')}</p></section>` : ''}`;
}
async function moreData() { // everything that is not needed for the first picture
  json('data/routes.json').then(r => { RX = r; M.routes(r); PROJECTS.forEach(q => { if (r.proj[q.id]) q.g = r.proj[q.id]; }); pjKey = ''; pjDraw(); }).catch(() => {});
  json('data/affected.json').then(f => { AF = f.features.map(x => x.properties); if (S.sel?.t === 'conflict') { conflict(S.sel.id, false); paint(); } }).catch(() => {});
  const ids = await json('data/towns/index.json').catch(() => ({}));
  await Promise.all(Object.entries(ids).map(async ([c, iso]) => { try { const [a, z] = await Promise.all([json(`data/towns/${c}.json`), json(`data/towns/${c}-zones.json`)]); TW[c] = { ...a, zones: z, iso }; } catch { /* the war stays without its map */ } }));
  townsDraw(); if (S.sel?.t === 'conflict' && TW[S.sel.id]) conflict(S.sel.id, false); paint();
}
let RX = null;
function axes() {
  if (S.story) return; // the story draws its own arrows
  if (!simOn) M.ground(fut() ? landAt(S.win) : null);
  if (S.tab === 'scenarios' && S.scen) { M.conflicts([]); return M.axes(S.scen.phases[S.phase].arrows); }
  if (fut()) {
    const R = sim(), i = S.win, run = running(i), at = id => sc(id).view.slice(0, 2), hot = Object.fromEntries(run.map(r => [r.id, r.how]));
    M.conflicts(IDS.map(id => { const h = hot[id], v = R.now.flare(id, i + 1); return { id, name: `${sc(id).name}, ${h === 'pick' ? 'under way' : h === 'auto' ? `likely, ${pct(v)}` : R.start[id] !== undefined ? `from ${shortMon(R.start[id])}` : pct(v)}`, c: at(id), level: h === 'pick' ? 5 : 1 + v * 4, col: h === 'pick' ? '#d01525' : h === 'auto' ? '#e0602a' : '#c77400' }; }));
    return M.axes([...run.flatMap(r => r.s.phases[r.p].arrows.map(a => ({ ...a, t: '' }))), ...IDS.filter(id => hot[id] !== 'pick').flatMap(id => why(id, i, R).filter(x => x.v >= 4).map(x => ({ side: 'link', kind: 'air', c: [at(x.from), at(id)], t: '' })))]);
  }
  if (['scenarios', 'projects', 'resources'].includes(S.tab)) M.conflicts([]);
  if (['planner', 'elections', 'projects', 'resources'].includes(S.tab)) return M.axes([]);
  M.axes(S.date >= '2026-12-01' ? AXES.filter(a => a.from <= S.date) : []);
}
function feedItems() {
  const t = d => fmt(d); let L = [];
  if (S.feedKind === 'key') L = (S.top || []).length ? S.top : (S.auto || []).filter(e => CONFLICTY.has(e.k) && (e.kill >= 10 || e.k === 'naval')).concat((S.auto || []).filter(e => e.k === 'diplomacy').slice(-12));
  if (S.feedKind === 'all') L = [...(S.top || []), ...(S.auto || [])];
  if (S.feedKind === 'news') L = feed.items.filter(x => x.t.slice(0, 10) <= S.date && x.t.slice(0, 10) >= plus(S.date, -S.span + 1)).map(x => ({ d: x.t, k: 'news', x: x.x, s: x.s, u: x.u, c: x.c, p: x.p, iso: x.i ? [x.i] : [] }));
  if (S.feedKind === 'front') L = (front?.changes || []).filter(x => x.t.slice(0, 10) <= S.date).map(x => ({ d: x.t, k: 'front', x: x.x, c: x.c, s: 'DeepStateMap', u: 'https://deepstatemap.live/en', iso: ['UKR'], side: /liberat|pushed back|cleared|regain|repel/i.test(x.x) ? 'blue' : /advanc|occup|infiltrat|enemy/i.test(x.x) ? 'red' : '' }));
  return L.filter(e => inReg(e.c)).sort((a, b) => b.d.localeCompare(a.d) || (b.h ? 1 : 0) - (a.h ? 1 : 0));
}
const IC = {}; const ic = (k, s) => IC[k + s] ??= iconURL(k === 'front' ? 'ground' : k, s === 'other' ? '' : s || '');
const when = d => d.length > 10 ? `${new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : '';
function card(e, i) {
  const meta = [when(e.d), e.auto ? (soft(e.k) ? `${KIND[e.k]}, ${e.p}` : e.topic.replace(/^\d{4} /, '')) : '', e.auto ? toll(e) : '', e.p && e.k === 'news' ? e.p : '', e.s].filter(Boolean).map(esc).join(' · ');
  return `<button class="ev" data-ev="${i}"><img src="${ic(e.k, e.side)}" alt="" width="22" height="22"><span><b>${esc(title(e))}</b>${e.x && e.h ? `<em>${esc(e.x)}</em>` : ''}<small>${meta}</small></span></button>`;
}

// ---------------------------------------------------------------- left panel
const VIEW = {
  live() {
    shown = feedItems(); let day = '', h = '';
    shown.slice(0, 250).forEach((e, i) => { const d = e.d.slice(0, 10); if (d !== day) { day = d; h += `<h3 class="day">${d === TODAY ? 'Today, ' : ''}${fmt(d)}</h3>`; } h += card(e, i); });
    return `${mlHero()}<div class="head"><h2>What is happening</h2><div class="seg wide" data-seg="feedKind">${[['key', 'Key events'], ['all', 'All events'], ['news', 'Headlines'], ['front', 'Front']].map(([k, t]) => `<button data-v="${k}" class="${S.feedKind === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <select id="region" aria-label="Region"><option value="">Whole world</option>${Object.entries(REG).map(([k, v]) => `<option value="${k}" ${S.region === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
      <p class="note">${{ key: (S.top || []).length ? 'Hand-written summaries with a source.' : 'Largest events of the period, sorted automatically.', all: 'Machine-sorted from Wikipedia’s daily events portal. Place, type and casualties are read automatically and can be wrong.', news: `Latest headlines from ${feed.sources.length} news services, updated ${feed.updated ? fmt(feed.updated) + ' ' + when(feed.updated) : ''}.`, front: 'Changes of the front line as reported by DeepStateMap.' }[S.feedKind]}</p></div>${h || `<p class="empty">Nothing recorded for this period. Try a longer period or another region.</p>`}`;
  },
  conflicts() {
    return `<div class="head"><h2>Conflicts and flashpoints</h2><p class="note">${CONFLICTS.length} conflicts, state of play on ${fmt(AS_OF)}. The bars show intensity, the arrow the direction of the last weeks. Areas and towns on the map move with the time bar.</p></div>` + [['Wars', 5, 5], ['Heavy fighting', 4, 4], ['Limited fighting and high tension', 3, 3], ['Low level or frozen', 1, 2]].map(([t, lo, hi]) => { const l = CONFLICTS.filter(c => c.level >= lo && c.level <= hi); return `<h3 class="gh">${t} <span>${l.length}</span></h3>` + l.map(c => `<button class="row" data-conf="${c.id}"><span class="lvl" aria-label="Intensity ${c.level} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= c.level ? 'f' : ''}"></i>`).join('')}</span><span class="grow"><b>${esc(c.name)}</b><small>${esc(c.now.split('. ')[0].replace(/\.$/, ''))}.</small></span><span class="tr ${c.trend}">${c.trend === 'up' ? '↗' : '→'}</span></button>`).join(''); }).join('') + `<h3>Hybrid war</h3><p>Hacking, sabotage, cut cables and lies below the threshold of open war. ${esc(HYB_NOTE[0])} ${link(HYB_NOTE[1])}</p>${HYBS.map(hybRow).join('')}<p class="note">Selected cases, not a complete list. “Not proven” means that nobody has been officially blamed.</p>`;
  },
  alliances() {
    const ids = Object.keys(countries).filter(i => !SOV[i] && !DISPUTED[i] && !DEFACTO[i]?.n), mv = ids.map(i => [i, trend(i, S.date)]).filter(x => Math.abs(x[1]) >= 4).sort((a, b) => b[1] - a[1]);
    const cnt = Object.fromEntries(BANDS.map(b => [b.id, 0])); ids.forEach(i => cnt[bandOf(ownScore(i)).id]++);
    const mr = ([i, v]) => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i)}</span><span class="grow">${esc(name(i))}</span><i class="sw" style="background:${bandOf(ownScore(i)).fill}"></i><b class="${v > 0 ? 'bl' : 'rd'}">${signed(v)}</b></button>`;
    const grp = (s, t) => `<h3>${t}</h3>` + PACTS.filter(p => p.side === s).map(p => { const m = p.members.filter(i => inPact(p, i, S.date)); return `<div class="row slim pr"><button class="tick" data-pact="${p.id}" aria-pressed="${S.pacts.includes(p.id)}" aria-label="Show ${esc(p.name)} on the map" style="${S.pacts.includes(p.id) ? `background:${PCOL[p.id]};border-color:${PCOL[p.id]}` : ''}"></button><button class="grow" data-pi="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.kind)}, since ${p.since}</small></button><span class="num">${m.length}</span></div>`; }).join('');
    const pact = S.pacts.length === 1 && PACTS.find(p => p.id === S.pacts[0]), many = S.pacts.length > 1;
    const over = many ? ids.map(i => [i, memberOf(i)]).filter(x => x[1].length > 1).sort((a, b) => b[1].length - a[1].length || name(a[0]).localeCompare(name(b[0]))) : [], sideOf = k => PACTS.find(p => p.id === k).side, both = over.filter(x => x[1].some(k => sideOf(k) === 'blue') && x[1].some(k => sideOf(k) === 'red'));
    const dot = ks => `<span class="pd">${ks.map(k => `<i style="background:${PCOL[k]}" title="${esc(PACTS.find(p => p.id === k).name)}"></i>`).join('')}</span>`, ov = l => l.map(([i, ks]) => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i)}</span><span class="grow">${esc(name(i))}<small>${ks.map(k => PACTS.find(p => p.id === k).name).map(esc).join(', ')}</small></span>${dot(ks)}</button>`).join('');
    if (S.pacts.length) return `<div class="head"><h2>Alliances on the map</h2><p class="note">Tick any number of treaties to show them on the map. Countries in more than one get stripes. Click a name to read what the treaty means.</p><div class="btns">${Object.entries(PSET).map(([k, v]) => `<button data-pset="${k}">${v[0]}</button>`).join('')}</div></div>
      ${pact ? `<div class="box"><b>${esc(pact.name)}</b><p>${esc(pact.text)}</p><p><button class="lk" data-pi="${pact.id}">Full profile</button></p></div>` : ''}
      ${both.length ? `<h3>In treaties of both poles</h3>${ov(both.slice(0, 12))}` : ''}${many ? `<h3>Largest overlap</h3>${over.length ? ov(over.filter(x => !both.includes(x)).slice(0, 14)) : '<p class="empty">No country is in more than one of them.</p>'}` : ''}
      ${grp('blue', 'Western treaties and partnerships')}${grp('red', 'Russian and Chinese treaties and partnerships')}${grp('other', 'Regional alliances outside the two poles')}`;
    return `<div class="head"><h2>Who stands where</h2><div class="seg wide" data-seg="shade">${[['bands', '7 steps'], ['gradient', 'Smooth scale'], ['trend', '12-month shift']].map(([k, t]) => `<button data-v="${k}" class="${S.shade === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="bar" role="img" aria-label="Number of countries by alignment">${BANDS.map(b => `<span style="flex:${cnt[b.id]};background:${b.fill}" title="${b.name}: ${cnt[b.id]}"></span>`).join('')}</div><p class="note">${BANDS.map(b => `${b.name.toLowerCase()} ${cnt[b.id]}`).join(', ')}</p></div>
      <h3>Alliances and treaties on the map</h3><p class="note">Show several at once and see where they overlap. Click a name below to read what the treaty means.</p><div class="btns">${Object.entries(PSET).filter(x => x[0] !== 'none').map(([k, v]) => `<button data-pset="${k}">${v[0]}</button>`).join('')}</div>
      <h3>Moving towards blue in the last 12 months</h3>${mv.filter(x => x[1] > 0).map(mr).join('') || '<p class="empty">No change recorded.</p>'}<h3>Moving towards red</h3>${mv.filter(x => x[1] < 0).reverse().map(mr).join('') || '<p class="empty">No change recorded.</p>'}
      <h3>States with limited recognition and rival governments</h3>${Object.keys(DEFACTO).map(i => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i) || '⚑'}</span><span class="grow"><b>${esc(name(i))}</b><small>${esc(DEFACTO[i].rec)}</small></span><i class="sw" style="background:${bandOf(ownScore(i)).fill}"></i><b>${signed(ownScore(i))}</b></button>`).join('')}
      ${grp('blue', 'Western treaties and partnerships')}${grp('red', 'Russian and Chinese treaties and partnerships')}${grp('other', 'Regional alliances outside the two poles')}`;
  },
  elections() {
    const f = ELECTIONS.filter(e => e.d >= S.date).sort((a, b) => a.d.localeCompare(b.d)), past = ELECTIONS.filter(e => e.d < S.date);
    const r = e => `<button class="row" data-el="${e.iso}"><span class="fl">${flag(e.iso)}</span><span class="grow"><b>${esc(name(e.iso))}</b><small>${esc(e.t)}</small></span><span class="when"><b>${e.by ? esc(e.by.split(',')[0]) : fmt(e.d)}</b><span class="dots" aria-label="Importance ${e.w} of 3">${'●'.repeat(e.w)}</span></span></button>`;
    const sw = `<div class="seg wide">${[['key', 'Key elections'], ['all', 'All countries']].map(([k, t]) => `<button data-elv="${k}" class="${S.elv === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    if (S.elv === 'all') {
      const ids = Object.keys(calendar.c), nx = ids.map(i => [i, calNext(i)]), yrs = [...new Set(nx.filter(x => x[1]).map(x => x[1][0].slice(0, 4)))].sort(), none = nx.filter(x => !x[1]).map(x => x[0]).sort((x, y) => name(x).localeCompare(name(y)));
      const l = nx.filter(x => x[1] && (S.elf === 'all' || x[1][0].slice(0, 4) === S.elf)).sort((x, y) => calKey(x[1][0]).localeCompare(calKey(y[1][0])) || name(x[0]).localeCompare(name(y[0])));
      const by = {}; for (const x of l) (by[x[1][0].length === 4 ? x[1][0] : x[1][0].slice(0, 7)] ??= []).push(x);
      return `<div class="head"><h2>Next election in every country</h2>${sw}<select id="elf" aria-label="Year"><option value="all">All years (${nx.length - none.length} countries)</option>${yrs.map(y => `<option ${S.elf === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
        ${Object.entries(by).map(([m, q]) => `<h3>${m.length === 7 ? monName(m) : m}</h3>${q.map(([i, n]) => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i) || '⚑'}</span><span class="grow">${esc(name(i))}<small>${esc(elType(n))}</small></span><span class="when">${n[0].length === 10 ? fmt(n[0]) : ''}</span></button>`).join('')}`).join('')}
        ${S.elf === 'all' && none.length ? `<h3>No date set</h3>${none.map(i => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i) || '⚑'}</span><span class="grow">${esc(name(i))}<small>${esc(calendar.c[i].note || 'Date not announced')}</small></span></button>`).join('')}` : ''}<p class="note">${link(['Wikipedia, list of next general elections', calendar.src])}. Refreshed automatically every day, dates often move.</p>`;
    }
    return `<div class="head"><h2>Elections that can move the map</h2>${sw}<p class="note">Dots show how much the result matters for alliances. Open a country for polls and the effect of each outcome.</p></div>${f.map(r).join('')}${past.length ? `<h3>Recently held</h3>${past.map(r).join('')}` : ''}`;
  },
  projects() {
    const i = S.pm, by = monName(mon(i)), kinds = { all: 'All', mines: 'Mines and fields', energy: 'Energy lines', move: 'Transport' }, inK = q => S.pk === 'all' || (q.m ? 'mines' : ['oil', 'gas', 'power'].includes(q.k) ? 'energy' : 'move') === S.pk, L = PROJECTS.filter(inK).map(q => ({ q, v: finished(q, i) })).sort((a, b) => b.v - a.v), n = [2, 1, 0].map(k => L.filter(x => lvl3(x.v) === k));
    const late = PROJECTS.filter(q => q.off && q.est[1] - q.off[1] >= .75).sort((a, b) => b.est[1] - b.off[1] - a.est[1] + a.off[1]);
    return `<div class="head"><h2>Pipelines, corridors and mines to come</h2><p class="note">What is planned or being built, and how likely it is really finished by ${by}. ${small() ? 'Tap the date to change it.' : 'Move the bar under the map to change the date.'}</p><div class="btns"><button class="pri" data-act="pjplay">${simT ? '❚❚ Pause' : '▶ Play until 2040'}</button></div></div>
      <div class="seg wide">${Object.entries(kinds).map(([k, t]) => `<button data-pk="${k}" class="${S.pk === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="lgw"><span><i class="oflag"></i>official date</span><span><i class="kr"></i>realistic range</span><span><i class="kn"></i>chosen date</span></p>
      ${n.map((l, k) => l.length ? `<h3><i class="ln" style="background:${PJ[2 - k]}"></i> ${['Probably finished', 'Could be finished', 'Probably not finished'][k]} by ${shortMon(i)} <span class="cnt">${l.length}</span></h3>${l.map(x => pjRow(x.q, x.v, i)).join('')}` : '').join('')}
      <h3>Where official dates are too optimistic</h3>${late.slice(0, 6).map(q => `<button class="row slim" data-pj="${q.id}"><span class="grow">${esc(q.s)}<small>officially ${esc(q.off[0])}</small></span><b class="or">+${Math.round((q.est[1] - q.off[1]) * 2) / 2} years</b></button>`).join('')}
      <h3>How the dates arise</h3><p class="note">The official date is what the builder or a government has said. The realistic range is an own estimate based on what is already built, whether the money and the contracts exist, and how often the project has slipped. The coloured part of the bar covers eight cases in ten. A few projects never get built, which is part of the percentage too.</p>`;
  },
  scenarios() {
    const s = S.scen; if (s) return scenarioView(s);
    const R = sim(), H = R.H, i = Math.min(S.win, H - 1), W = 100 / H, picked = S.picks.length, at = x => { const [y, q] = x.split('-').map(Number), [y0, q0] = WIN_START.split('-').map(Number); return (y - y0) * 12 + q - q0; };
    const combo = COMBOS.find(c => c.ids.length === picked && c.ids.every(x => S.picks.includes(x))), end = monName(mon(H - 1)), vs = (a, b) => b - a >= .03 ? `<s>${pct(a)}</s> ${pct(b)}` : pct(b);
    const lvl = (id, k) => ['', ', raised', ', high', ', acute'][winAt(id, mon(k))?.level || 0];
    const plot = id => { // how the chance adds up month by month, with the tense seasons in the background
      const X = k => (k / (H - 1) * 320).toFixed(1), Y = v => (54 - v * 50).toFixed(1), path = f => Array.from({ length: H }, (_, k) => `${k ? 'L' : 'M'}${X(k)} ${Y(f(k))}`).join(''), st = R.start[id], b = k => R.base.flare(id, k + 1), n = k => R.now.flare(id, k + 1);
      return `<svg class="cv" viewBox="0 0 320 56" preserveAspectRatio="none" data-cv="${id}" role="img" aria-label="${esc(sc(id).name)}: ${pct(R.now.flare(id, H))} by ${end}">${WINDOWS[id].filter(q => at(q.from) < H).map(q => `<rect class="s${q.level}" x="${X(at(q.from))}" y="0" width="${Math.max(3, (Math.min(H - 1, at(q.to) + 1) - at(q.from)) / (H - 1) * 320).toFixed(1)}" height="56"><title>${monName(q.from)} to ${monName(q.to)}: ${esc(q.why)}</title></rect>`).join('')}<line x1="0" x2="320" y1="29" y2="29" class="mid"/>${st !== undefined ? Array.from({ length: NPH[id] }, (_, k) => { const f = st + k * 3, t = k === NPH[id] - 1 ? H - 1 : Math.min(H - 1, f + 3); return f < H - 1 ? `<rect class="ph${k + 1}" x="${X(f)}" y="4" width="${((t - f) / (H - 1) * 320).toFixed(1)}" height="52"><title>${esc(sc(id).phases[k].t)}</title></rect>` : ''; }).join('') : `<path class="ar" d="${path(n)}L320 54L0 54Z"/>${picked ? `<path class="ba" d="${path(b)}"/>` : ''}<path class="no" d="${path(n)}"/>`}<line class="cu" x1="${X(i)}" x2="${X(i)}" y1="0" y2="56"/></svg>`; };
    const moved = id => { const a = R.solo[id], b = R.start[id], d = b - a, w = [cause(id, R)]; if (S.man[id] !== undefined) return `<p class="exp">Month set by you.${a !== b ? ` On its own the best moment would be ${shortMon(a)}.` : ''} <button class="lk" data-sm="${id}">Set it automatically</button></p>`; return `<p class="exp">${d ? `<b>${Math.abs(d)} month${Math.abs(d) > 1 ? 's' : ''} ${d < 0 ? 'earlier' : 'later'} than on its own (${shortMon(a)}).</b> ` : ''}${w[0] ? `${esc(sc(w[0].from).name)}: ${esc(w[0].why)}.` : esc(winAt(id, mon(b))?.why || 'First month of the horizon') + '.'}</p>`; };
    const row = id => { const me = R.start[id] !== undefined, a = R.base.flare(id, H), b = R.now.flare(id, H), w = me ? [] : why(id, H - 1, R), up = b - a >= .03;
      return `<div class="cz${me ? ' me' : ''}"><div class="cl"><button data-so="${id}" class="tick" style="${me ? 'background:#e0453f;border-color:#e0453f' : ''}" aria-label="${esc(sc(id).name)} breaks out" aria-pressed="${me}"></button><button class="lk" data-sc="${id}">${esc(sc(id).name)}</button>${me ? `<select data-ss="${id}" aria-label="Month when it starts">${Array.from({ length: H }, (_, k) => `<option value="${k}" ${k === R.start[id] ? 'selected' : ''}>${shortMon(k)}${lvl(id, k)}</option>`).join('')}</select>` : `<span class="cp"><b>${pct(b)}</b><small>${up ? `was ${n100(a)} %` : word(b)}</small></span>`}</div>${plot(id)}
        ${me ? moved(id) : up && w[0] ? `<p class="exp"><b class="or">+${n100(b) - n100(a)}</b> ${esc(sc(w[0].from).name)}: ${esc(w[0].why)}.</p>` : ''}</div>`; };
    const evs = [...Object.entries(R.start).map(([id, m]) => [id, m, 'pick']), ...Object.entries(R.auto).map(([id, m]) => [id, m, 'auto'])].sort((a, b) => a[1] - b[1]), pl = Object.entries(pulled(i)).filter(x => x[1].length > 2).sort((a, b) => b[1].length - a[1].length);
    const fact = (t, a, b) => `<div>${dots(b, b, true)}<b>${pct(b)}</b>${b - a >= .03 ? `<small>was ${n100(a)} %</small>` : ''}<span>${t}</span></div>`, mk = Object.entries(markets.m), wk = h => { const o = [...h].reverse().find(x => x[0] <= plus(TODAY, -7)); return o ? Math.round((h[h.length - 1][1] - o[1]) * 100) : 0; };
    return `${picked ? '' : mlHero(true)}<div class="head"><h2>${picked ? 'Your scenario' : 'All chances'}</h2><p class="note">${picked ? 'Your choice breaks out for certain. The numbers show how it changes everything else.' : 'The prediction above follows the most likely way. Here are all the others. Tick a crisis to see what it would change.'}</p>
        <div class="btns">${picked ? '<button class="pri" data-act="story">▶ Tell me the story</button>' : ''}<button data-act="simplay">${simT ? '❚❚ Pause' : '▶ Play on the map'}</button></div></div>
      ${picked > 1 ? `<h3>The most likely way there</h3>${wayHTML(S.picks)}${around(S.picks).next ? `<h3>The most likely road ahead</h3>${aheadHTML(S.picks)}` : ''}` : ''}<h3>How far ahead</h3><div class="seg wide">${Object.entries(HZ).map(([h, t]) => `<button data-hz="${h}" class="${+h === H ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="note">Out of 100 possible futures until ${end}, red ones are those in which</p><div class="tri">${fact(picked ? 'another crisis escalates a step further too' : 'at least one crisis escalates a step further', R.base.any(H, 1, S.picks), R.now.any(H, 1, S.picks))}${fact('NATO and Russia fight directly', R.base.wide('baltic', H), R.now.wide('baltic', H))}${fact('the US and China fight directly', R.base.wide('taiwan', H), R.now.wide('taiwan', H))}</div>
      <h3>Combination</h3><div class="btns cb"><button data-combo="" class="${picked ? '' : 'on'}">Most likely course</button>${COMBOS.map(c => `<button data-combo="${c.ids}" class="${combo === c ? 'on' : ''}">${esc(c.n)}</button>`).join('')}</div>${combo ? `<p class="note">${esc(combo.x)}</p>` : ''}
      <h3>Will it start by ${end}?</h3><p class="lgw"><span><i class="kl"></i>chance so far</span>${picked ? '<span><i class="kb"></i>without your choice</span>' : ''}<span><i class="s3"></i>tense months</span></p>
      <div class="czs">${IDS.map(row).join('')}</div><div class="yrs">${Array.from({ length: Math.ceil(H / 12) }, (_, k) => `<span style="left:${k * 12 * W}%">${2027 + k}</span>`).join('')}</div>
      <input type="range" id="wm" min="0" max="${H - 1}" value="${i}" aria-label="Month"><p class="note" id="cvt">${monName(mon(i))}. Move the slider or point at a curve.</p>
      <h3>What the chances are based on</h3><p class="note">Chance of a flare-up in 2027 by source. Switch a source off to see what the others say alone.</p>${evKeys(true)}<div class="evt">${[...IDS].sort((a, b) => PARTS[b].p - PARTS[a].p).map(id => `<button data-sc="${id}"><span>${esc(sc(id).name)}</span>${evLine(id)}<b>${pct(PARTS[id].p)}</b></button>`).join('')}</div>
      <label class="ck"><input type="checkbox" id="chain" ${S.likely ? 'checked' : ''}><span>Also play flare-ups that are more likely than not</span></label>
      ${evs.length ? `<h3>In this order</h3>${evs.map(([id, m, k]) => `<button class="row slim ${i >= m ? '' : 'later'}" data-wm="${m}"><span class="when">${shortMon(m)}</span><span class="grow"><b>${esc(sc(id).name)}</b><small>${k === 'pick' ? 'Chosen, runs its full course' : `By then more likely than not. ${pct(R.now.wide(id, H))} that it escalates further`}</small></span></button>`).join('')}` : ''}
      <h3>${picked ? 'Most common outcomes with your choice' : 'Most common outcomes'}</h3>${R.now.outcomes(H).slice(0, 6).map(([l, v]) => `<div class="row slim oc"><b class="num">${pct(v)}</b><span class="grow">${l.length ? `${l.map(x => esc(sc(x).name)).join(' + ')}<small>escalate${l.length > 1 ? '' : 's'} a step further</small>` : 'No crisis grows beyond today’s level'}</span>${l.length && !(l.length === picked && l.every(x => S.picks.includes(x))) ? `<button class="lk" data-combo="${l}">Show</button>` : ''}</div>`).join('')}
      ${pjBlock(R, H, end)}
      <h3>The outlook in short</h3>${OUTLOOK.map(t => `<p>${esc(fill(t))}</p>`).join('')}
      <h3>What the markets say now</h3>${mk.map(([, m]) => { const d = wk(m.h); return `<div class="row slim oc"><b class="num">${pct(m.p)}</b><span class="grow"><a href="${url(m.u)}" target="_blank" rel="noopener">${esc(m.q)}</a>${m.vol < 20000 ? '<small>little money traded, weak signal</small>' : ''}</span>${d ? `<b class="${d > 0 ? 'rd' : 'bl'}">${signed(d)}</b>` : ''}</div>`; }).join('')}
      <p class="note">Prices on Polymarket, ${fmt(markets.updated)} ${when(markets.updated)}, refreshed every two hours. A number on the right is the change in a week. Experts asked by the CFR rate the likelihood for 2027 as high for the Gulf and the Red Sea, moderate for Cuba, Taiwan and Kashmir, low for Russia and NATO and for Korea. ${link(CFR)}</p>
      ${pl.length ? `<h3>Drawn into three or more crises, ${shortMon(i)}</h3><p class="chips">${pl.slice(0, 14).map(([c, q]) => `<button data-iso="${c}" title="${q.map(k => esc(sc(k.id).name)).join(', ')}">${flag(c)} ${esc(name(c))} ${q.length}</button>`).join('')}</p>` : ''}
      <button class="row" data-sc="global"><span class="grow"><b>${esc(sc('global').name)}</b><small>${esc(sc('global').trigger)}</small></span><span class="tag">${esc(sc('global').risk)}</span></button>
      <h3>How the numbers arise</h3><p class="note">Each chance for 2027 is a blend of markets, a survey of experts, intelligence services and institutes, history, the number of reports from the region and the level of hybrid attacks. 2,000 random runs then add seasons, elections, the big projects and the influence of crises on each other. A flare-up is the first step, not a big war. The further ahead, the less reliable. Sources of the timing: ${WIN_SRC.map(link).join(', ')}.</p>`;
  },
  resources() {
    const m = S.min, q = MIN[m]; if (!MD) return '<div class="head"><h2>Raw materials</h2><p class="empty">Loading.</p></div>';
    const seg = `<div class="seg wide">${[['p', 'Production'], ['r', 'Reserves']].map(([k, t]) => `<button data-mm="${k}" class="${S.mm === k ? 'on' : ''}">${t}</button>`).join('')}</div>`, pick = Object.entries(GROUPS).map(([g, t]) => `<h4>${t}</h4><p class="chips mch">${Object.keys(MIN).filter(k => MIN[k].g === g).map(k => `<button data-min="${k}" class="${k === m ? 'on' : ''}">${esc(MIN[k].n)}</button>`).join('')}</p>`).join('');
    if (!q) { const l = Object.keys(MIN).map(k => { const e = MD.m[k], x = Object.entries(e[minMode(k)])[0]; return [k, x[0], x[1], bySide(k, minMode(k))]; }).sort((a, b) => b[2] - a[2]), rich = Object.keys(countries).map(i => [i, wealth(i)]).filter(x => x[1].length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 12);
      return `<div class="head"><h2>Raw materials</h2><p class="note">Who has what the wars of this century are fought with. Choose a raw material to see it on the map.</p>${seg}</div>${pick}
        <h3>Richest countries</h3><p class="note">Raw materials with at least 5 % of the world’s ${S.mm === 'r' ? 'reserves' : 'production'}.</p>${rich.map(([i, w]) => `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i)}</span><span class="grow"><b>${esc(name(i))}</b><small>${w.slice(0, 7).map(k => MIN[k].n).join(', ')}${w.length > 7 ? ` and ${w.length - 7} more` : ''}</small></span><b class="num">${w.length}</b></button>`).join('')}
        <h3>Where one state decides</h3><p class="note">Share of the largest ${S.mm === 'r' ? 'holder' : 'producer'}. The strip shows the blue side, the neutral states and the red side.</p>${l.map(([k, i, v, o]) => `<button class="mrow2" data-min="${k}"><span class="grow"><b>${esc(MIN[k].n)}</b><small>${flag(i)} ${esc(name(i))}</small></span><span class="msb">${sideBar(o)}</span><b class="num">${Math.round(v)} %</b></button>`).join('')}`; }
    const e = MD.m[m], mode = minMode(m), l = Object.entries(e[mode]), o = bySide(m, mode), top = l[0], F = x => Math.round(x).toLocaleString('en-GB');
    return `<div class="head"><button class="lk" data-min="">All raw materials</button><h2>${esc(q.n)}</h2><p>${esc(q.use)}</p><p><b>For armies.</b> ${esc(q.arms)}</p>${seg}</div>${S.mm === 'r' && mode === 'p' ? '<p class="note">Reserves by country are not published, so this is production.</p>' : ''}
      <h3>${mode === 'r' ? 'Who has it in the ground' : 'Who produces it'}</h3>${l.slice(0, 10).map(([i, v]) => { const s = sideOf(ownScore(i)); return `<button class="mrow" data-iso="${i}"><span>${flag(i)} ${esc(name(i))}</span><span class="mb"><i class="sd-${s}" style="width:${v / top[1] * 100}%"></i></span><b>${v} %</b></button>`; }).join('')}
      <p class="note">${mode === 'r' ? `Reserves${e.ry ? ` ${e.ry}` : ''}` : `Production ${e.y}`}. World: ${mode === 'r' ? e.ru === 'm3' ? `${F(e.rw / 1e9)} billion m³` : e.ru === 'tonnes' ? `${F(e.rw / 1e9)} billion tonnes` : `${F(e.rw)} ${e.ru}` : `${F(e.w)} ${e.u}`}.</p>
      <h3>Which side controls it</h3>${sideBar(o)}<p class="sbk"><span><i class="b"></i>Blue side ${Math.round(o.blue)} %</span><span><i class="n"></i>Neutral ${Math.round(o.none)} %</span><span><i class="r"></i>Red side ${Math.round(o.red)} %</span></p>${o.rest > 4 ? `<p class="note">${Math.round(o.rest)} % comes from countries that are not listed separately.</p>` : ''}
      ${q.proc ? `<p><b>Refining.</b> ${esc(name(q.proc[0]))} processes ${q.proc[1]} % of it. Whoever refines decides who gets it.</p>` : ''}<p>${esc(q.who)} ${link(q.src)}</p>
      <h3>Where it occurs</h3>${m === 'gallium' ? '<p class="note">Gallium is not mined on its own. It is a by-product of bauxite, so the map shows the bauxite areas.</p>' : ''}<div id="arl">${areaList(m)}</div>${(l => l.length ? `<h3>New sources to come</h3><p class="note">Chance of being finished by the end of 2030.</p>${l.map(q => pjRow(q, finished(q, 47), 47)).join('')}` : '')(PROJECTS.filter(q => q.m?.includes(m)).sort((x, y) => finished(y, 47) - finished(x, 47)))}
      <h3>Main sites</h3>${(SITES[m] || []).map(d => `<button class="row slim" data-dep="${d[0]},${d[1]}"><span class="grow"><b>${esc(d[2])}</b>${d[3] ? `<small>${esc(d[3])}</small>` : ''}</span></button>`).join('') || '<p class="empty">See the icons on the map.</p>'}
      <h3>Other raw materials</h3>${pick}`;
  },
  planner() {
    const b = S.brush, t = S.tool, P = S.plan, T = (k, l) => `<button data-tool="${k}" class="${t === k ? 'on' : ''}">${l}</button>`, B = (k, v, l) => `<button data-brush="${k}:${v}" class="${b[k] === v ? 'on' : ''}">${l}</button>`;
    return `<div class="head"><h2>Planner</h2><p class="note">Build your own scenario. Everything is saved in this browser only.</p></div>
      <h3>Tool</h3><div class="grid">${T('fight', 'Join the war')}${T('treaty', 'Bound by treaty')}${T('support', 'Supports')}${T('neutral', 'Neutral')}${T('arrow', 'Draw an arrow')}${T('pin', 'Place a note')}${T('erase', 'Erase')}${T('', 'Move the map')}</div>
      <h3>Side</h3><div class="seg wide">${B('side', 'blue', 'Blue')}${B('side', 'red', 'Red')}</div>
      <h3>Type of arrow</h3><div class="seg wide">${B('kind', 'ground', 'Ground')}${B('kind', 'naval', 'Naval')}${B('kind', 'air', 'Air')}</div>
      <div class="btns"><button data-act="undo">Undo</button><button data-act="fill">Start from today’s alliances</button><button data-act="clear">Clear</button></div>
      <p class="note">${Object.keys(P.sides).length} countries, ${P.arrows.length} arrows, ${P.pins.length} notes</p>
      <h3>File</h3><div class="btns"><button data-act="export">Export</button><button data-act="import">Import</button></div><textarea id="io" rows="4" placeholder="Paste an exported plan here and press Import" aria-label="Plan data"></textarea>`;
  }
};
const AX = [2027, 2045], pjX = y => Math.max(0, Math.min(100, (y - AX[0]) / (AX[1] - AX[0]) * 100)).toFixed(1), monOf = y => Math.floor(y + .001);
const pjTrack = (q, i, big) => `<div class="pjt${big ? ' big' : ''}"><i class="kr" style="left:${pjX(q.est[0])}%;width:${pjX(q.est[2]) - pjX(q.est[0])}%;background:${PJ[lvl3(finished(q, i))]}"></i><i class="mid" style="left:${pjX(q.est[1])}%"></i>${q.off ? `<i class="oflag" style="left:${pjX(q.off[1])}%"></i>` : ''}<i class="kn" style="left:${pjX(2027 + (i + 1) / 12)}%"></i></div>`;
const pjRow = (q, v, i) => `<button class="pjr" data-pj="${q.id}"><span class="ct"><b>${esc(q.s)}</b><b class="num">${pct(v)}</b></span><small>${PKIND[q.k]}, ${PSTAT[q.st].toLowerCase()}${q.done ? `, ${q.done} %` : ''}</small>${pjTrack(q, i)}</button>`;
// the same list inside the outlook: what the horizon and the chosen crises mean for the projects
function pjBlock(R, H, end) {
  const l = PROJECTS.map(q => ({ q, a: finished(q, H - 1), b: finished(q, H - 1, S.picks.length ? R.start : {}) })), ch = l.filter(x => Math.abs(x.a - x.b) >= .02).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)), who = x => Object.keys(R.start).filter(k => x.q.hit[k]).map(k => sc(k).name).join(' and ');
  const show = (S.picks.length && ch.length ? ch : l.sort((x, y) => y.b - x.b)).slice(0, 7), done = l.filter(x => x.b >= .5).length;
  return `<h3>Pipelines, corridors and mines by ${end}</h3><p class="note">${done} of ${PROJECTS.length} big projects are probably finished by then.${S.picks.length ? ch.length ? ' Your choice delays or speeds up these:' : ' Your choice does not change that.' : ' The most likely ones:'}</p>
    <div class="chg pjs">${show.map(x => `<div class="cr"><div class="ct"><button class="lk" data-pj="${x.q.id}">${esc(x.q.s)}</button><span>${Math.abs(x.a - x.b) >= .02 ? `<small>${n100(x.a)} %</small> → ` : ''}<b>${pct(x.b)}</b></span></div><div class="tr0"><i class="kg" style="width:${Math.min(x.a, x.b) * 100}%"></i><i class="${x.b < x.a ? 'kx' : 'kp'}" style="width:${Math.abs(x.a - x.b) * 100}%"></i></div>${Math.abs(x.a - x.b) >= .02 ? `<p>${x.b < x.a ? 'Delayed by' : 'Sped up by'}: ${esc(who(x))}.</p>` : ''}</div>`).join('')}</div>
    <label class="ck"><input type="checkbox" id="pjmap" ${S.pjmap ? 'checked' : ''}><span>Show projects on the map, solid once they are probably finished</span></label><button class="lk" data-totab="projects">All projects and their dates</button>`;
}
function pjScen(id) {
  const h = PROJECTS.filter(q => q.hit[id]).sort((a, b) => b.hit[id] - a.hit[id]), e = PROJECTS.flatMap(q => q.eff.filter(x => x[0] === id).map(x => [q, x])); if (!h.length && !e.length) return '';
  return `<h3>Pipelines, corridors and mines</h3>${h.length ? `<p class="note">Months by which this crisis would delay them, or speed them up:</p><p class="chips">${h.map(q => `<button data-pj="${q.id}">${esc(q.s)} <b class="${q.hit[id] > 0 ? 'rd' : 'bl'}">${signed(q.hit[id])}</b></button>`).join('')}</p>` : ''}${e.map(([q, x]) => `<div class="mini"><p><button class="lk" data-pj="${q.id}">${esc(q.s)}</button> would ${x[1] < 0 ? 'lower' : 'raise'} the risk once finished.<br>${esc(x[2])}.</p></div>`).join('')}`;
}
function project(id, fly = true) {
  const q = PROJECTS.find(x => x.id === id); if (!q) return; const i = S.tab === 'projects' ? S.pm : 47, v = finished(q, i), y = [2028, 2030, 2032, 2035, 2040];
  const hits = Object.entries(q.hit).sort((a, b) => b[1] - a[1]), top = $('detail').scrollTop;
  open(`<h2>${esc(q.n)}</h2><p class="note">${PKIND[q.k]}. ${PSTAT[q.st]}.</p>${q.done ? `<div class="pdone"><div class="tr0"><i class="kg" style="width:${q.done}%"></i></div><b>${q.done} % built</b></div>` : ''}<p>${esc(q.now)}</p>
    <section><h3>When it is really finished</h3>${pjTrack(q, i, true)}<div class="yrs pjy">${[2027, 2030, 2035, 2040, 2045].map(k => `<span style="left:${pjX(k)}%">${k}</span>`).join('')}</div>
      <dl class="pdl"><dt>Official</dt><dd>${q.off ? esc(q.off[0]) : 'No date announced'}</dd><dt>Realistic</dt><dd><b>${monOf(q.est[1])}</b>, between ${monOf(q.est[0])} and ${monOf(q.est[2])}</dd><dt>Never as planned</dt><dd>${pct(q.never)}</dd></dl>
      <div class="hl">${dots(0, 0).replace(/<i class=""/g, (m => { let k = 0; return () => `<i class="${k++ < n100(v) ? 'g' : ''}"`; })())}<div><b>${pct(v)}</b><span>finished by ${monName(mon(i))}</span><div class="yc">${y.map(k => `<span><b>${pct(finished(q, (k - 2026) * 12 - 1))}</b><small>end of ${k}</small></span>`).join('')}</div></div></div></section>
    ${q.m ? `<section><h3>What it adds</h3><p>${esc(q.adds)}</p><p class="chips">${q.m.map(k => `<button data-min="${k}">${esc(MIN[k].n)}</button>`).join('')}</p></section>` : ''}<section><h3>Why it matters</h3><p>${esc(q.matters)}</p><h3>What can stop it</h3><p>${esc(q.risk)}</p></section>
    ${hits.length ? `<section><h3>What crises would do to it</h3>${hits.map(([k, m]) => { const st = { [k]: 6 }, t = Math.max(12, Math.min(PJM - 1, Math.round((q.est[1] - 2027) * 12))); return `<div class="mini"><p><button class="lk" data-sc="${k}">${esc(sc(k).name)}</button>, ${m > 0 ? `about ${m} months later` : `about ${-m} months sooner`}.<br><small>Chance by ${shortMon(t)}: ${pct(finished(q, t))} → ${pct(finished(q, t, st))}</small></p></div>`; }).join('')}</section>` : ''}
    ${q.eff.length ? `<section><h3>What it would change</h3>${q.eff.map(e => `<div class="mini"><p><button class="lk" data-sc="${e[0]}">${esc(sc(e[0]).name)}</button> becomes ${Math.abs(e[1]) > 3 ? '' : 'slightly '}${e[1] < 0 ? 'less' : 'more'} likely.<br>${esc(e[2])}.</p></div>`).join('')}</section>` : ''}${link(q.src)}`, { t: 'project', id });
  if (!fly) { $('detail').scrollTop = top; return; }
  M.select(''); if (S.tab !== 'projects' && !(S.tab === 'scenarios' && S.pjmap)) setLayer('projects', true); if (q.m) return M.fly(q.c[0], q.k === 'seabed' ? 3.4 : 5); const t = M.view([...q.c[Math.floor(q.c.length / 2)], 5.4], q.c, small() ? { left: 30, right: 30, top: 60, bottom: innerHeight * .5 } : { left: 60, right: 60, top: 80, bottom: 80 }); M.fly([t.center.lng ?? t.center[0], t.center.lat ?? t.center[1]], t.zoom);
}
function scenarioView(s) {
  const p = s.phases[S.phase], n = s.sides || ['Blue', 'Red'], R = CHANCE[s.id] ? sim() : null, H = S.hz, who = (r, t) => ['blue', 'red'].map(q => { const l = (p.roles[r]?.[q] || []).filter(i => r === 'fight' || !p.roles.fight?.[q]?.includes(i)); return l.length ? `<p class="side"><i style="background:${ROLE[r][q]}"></i><b>${t}, ${esc(n[q === 'blue' ? 0 : 1])}</b> ${l.length > 12 ? `${l.slice(0, 10).map(name).map(esc).join(', ')} and ${l.length - 10} more` : l.map(name).map(esc).join(', ')}</p>` : ''; }).join('');
  const eff = R ? effect(s.id) : null;
  return `<div class="head"><button class="lk" data-act="scback">Back to all crises</button><h2>${esc(s.name)}</h2><p><b>Trigger.</b> ${esc(s.trigger)}</p><p><b>Treaties in play.</b> ${esc(s.treaty)}</p>
      ${R ? `<div class="hl">${dots(R.base.flare(s.id, H), R.base.wide(s.id, H))}<div><b>${pct(R.base.flare(s.id, H))}</b><span>${word(R.base.flare(s.id, H))} within ${HZ[H]}: ${esc(CHANCE[s.id].what)}</span><b class="rd">${pct(R.base.wide(s.id, H))}</b><span>that it then escalates further</span></div></div>` : ''}
      <div class="btns"><button class="pri" data-act="story">▶ Tell me the story</button>${R ? '<button data-act="simthis">Play it in time</button>' : ''}</div></div>
    ${R ? `<h3>The most likely way there</h3>${wayHTML([s.id])}<h3>The most likely road ahead</h3>${aheadHTML([s.id])}<h3>Phase by phase</h3>` : ''}
    <div class="steps">${s.phases.map((q, i) => `<button data-ph="${i}" class="${i === S.phase ? 'on' : i < S.phase ? 'past' : ''}">${i + 1}</button>`).join('')}</div>
    <div class="box"><b>${esc(p.t)}</b><p>${esc(p.x)}</p>${who('fight', 'At war')}${who('treaty', 'Bound by treaty')}${who('support', 'Support')}</div>
    <div class="btns"><button data-ph="${S.phase - 1}" ${S.phase ? '' : 'disabled'}>Previous</button><button data-ph="${S.phase + 1}" ${S.phase < s.phases.length - 1 ? '' : 'disabled'}>Next phase</button><button data-act="toplan">Edit in planner</button></div>
    ${WHEN[s.id]?.p[S.phase] ? `<p class="wn"><b>Why then?</b> ${esc(inSeason(WHEN[s.id].p[S.phase], -1))}</p>` : ''}
    ${blocScen(s.id)}
    ${eff?.length ? `<h3>Why it raises the danger elsewhere</h3><p class="note">Chance of a flare-up within ${HZ[H]}, today and if this crisis runs its full course.</p>${eff.map((x, i) => change([{ t: sc(x.id).name, a: x.a, b: x.b }], !i) + howHTML(s.id, x.id)).join('')}` : ''}
    ${hybScen(s.id)}
    ${R && LINKS.some(l => l[1] === s.id) ? `<h3>What makes it more likely</h3>${LINKS.filter(l => l[1] === s.id).sort((x, y) => y[2] - x[2]).map(x => `<div class="lkr"><p><button class="lk" data-sc="${x[0]}">${esc(sc(x[0]).name)}</button></p>${howHTML(x[0], s.id)}</div>`).join('')}` : ''}
    ${voteScen(s.id)}
    ${R ? evidence(s.id) : ''}
    ${pjScen(s.id)}
    ${WINDOWS[s.id] ? `<h3>Windows of heightened risk</h3>${WINDOWS[s.id].map(w => `<div class="mini"><i class="sw l${w.level}"></i><p><b>${monName(w.from)} to ${monName(w.to)}</b><br>${esc(w.why)}</p></div>`).join('')}` : ''}<h3>Warning signs</h3><ul>${s.signs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}
const effKey = {}; // what one crisis does to the others when it runs its full course
function effect(id) { const H = S.hz, k = id + H; if (effKey[k]) return effKey[k]; const R = sim(), st = { [id]: Math.min(alone(id, NPH, H), Math.max(0, H - 12)) }, r = run(st, CAL, CHANCE, NPH); return effKey[k] = LINKS.filter(l => l[0] === id).map(l => ({ id: l[1], a: R.base.flare(l[1], H), b: r.flare(l[1], H), why: l[3] })).filter(x => x.b - x.a >= .01).sort((x, y) => (y.b - y.a) - (x.b - x.a)); }
const fill = t => t.replace(/\{([\w-]+)\}/g, (_, k) => markets.m[k] ? pct(markets.m[k].p) : 'unknown');

// ---------------------------------------------------------------- where a chance comes from
const evLine = id => { const E = PARTS[id]; return `<div class="evl"><i class="ax"></i>${E.parts.map(x => `<i class="ev-${x.k} ${x.on ? '' : 'off'}" style="left:${x.p * 100}%" title="${esc(x.name)}: ${pct(x.p)}"></i>`).join('')}<i class="ev-all" style="left:${E.p * 100}%"></i></div>`; };
const evKeys = click => `<p class="evk">${Object.entries(SRC_KIND).map(([k, [t]]) => `<${click ? `button data-use="${k}" aria-pressed="${S.use[k] !== false}"` : 'span'} class="${S.use[k] === false ? 'off' : ''}"><i class="ev-${k}"></i>${t}</${click ? 'button' : 'span'}>`).join('')}${click ? `<button data-use="events" aria-pressed="${S.use.events !== false}" class="${S.use.events === false ? 'off' : ''}"><i class="ev-events"></i>Reports from the region</button><button data-use="hybrid" aria-pressed="${S.use.hybrid !== false}" class="${S.use.hybrid === false ? 'off' : ''}"><i class="ev-hybrid"></i>Hybrid attacks</button>` : ''}<span><i class="ev-all"></i>our estimate</span></p>`;
const ground = E => E.now === undefined ? '' : `${E.now} report${E.now === 1 ? '' : 's'} from the region in the last four weeks, before that ${E.before.toFixed(E.before < 10 ? 1 : 0)} on average. ${Math.abs(E.shift) < .05 ? 'That changes nothing.' : `That ${E.shift > 0 ? 'raises' : 'lowers'} the estimate a little.`}`;
function evidence(id) { const E = PARTS[id]; return `<h3>What the chance is based on</h3><p class="note">Flare-up in 2027: ${esc(CHANCE[id].what)}. Our estimate is <b>${pct(E.p)}</b>.</p>${evLine(id)}<div class="evs">${E.parts.map(x => `<div class="${x.on ? '' : 'off'}"><p><i class="ev-${x.k}"></i><b>${esc(x.name)}</b><b class="num">${pct(x.p)}</b></p><small>${esc(x.note)}. ${x.src ? link(x.src) : ''}</small></div>`).join('')}${E.now === undefined ? '' : `<div class="${S.use.events === false ? 'off' : ''}"><p><i class="ev-events"></i><b>Reports from the region</b><b class="num">${E.shift >= .05 ? '▲' : E.shift <= -.05 ? '▼' : '='}</b></p><small>${ground(E)}</small></div>`}${HWAR[id] ? `<div class="${S.use.hybrid === false ? 'off' : ''}"><p><i class="ev-hybrid"></i><b>Hybrid attacks</b><b class="num">${['=', '▲', '▲', '▲▲'][HWAR[id].lv || 0]}</b></p><small>${esc(HWAR[id].lvn)}. ${HWAR[id].lv ? 'It raises the estimate a little, because such attacks prepare a crisis and can start one.' : 'That changes nothing.'}</small></div>` : ''}</div><p class="note">The sources say words, not always numbers. Turning them into per cent is our reading.</p>`; }

// ---------------------------------------------------------------- chances as pictures
const word = v => v < .05 ? 'very unlikely' : v < .2 ? 'unlikely' : v < .4 ? 'possible' : v < .6 ? 'about even' : v < .8 ? 'likely' : 'very likely';
const n100 = v => Math.round(v * 100);
// a hundred possible futures: dark red = escalates further, orange = flares up only, grey = nothing happens
function dots(flare, wide = 0, small = false) { const f = n100(flare), w = Math.min(f, n100(wide)); return `<div class="dots100${small ? ' sm' : ''}" role="img" aria-label="${f} of 100">${Array.from({ length: 100 }, (_, i) => `<i class="${i < w ? 'w' : i < f ? 'f' : ''}" style="--i:${i}"></i>`).join('')}</div>`; }
// before and after on one track
const change = (rows, head = true) => `<div class="chg">${head ? '<p class="key"><span><i class="k0"></i>as things stand</span><span><i class="k1"></i>added by this</span></p>' : ''}${rows.map(r => `<div class="cr"><div class="ct"><b>${esc(r.t)}</b><span>${r.b - r.a >= .005 ? `<small>${n100(r.a)} %</small> → ` : ''}<b>${pct(r.b)}</b></span></div><div class="tr0"><i class="k0" style="width:${r.a * 100}%"></i><i class="k1" style="width:${Math.max(0, r.b - r.a) * 100}%"></i></div>${r.why ? `<p>${esc(r.why)}.</p>` : ''}${r.nx ? `<button class="go" data-nx="${r.nx}">Continue there ▶</button>` : ''}</div>`).join('')}</div>`;

// ---------------------------------------------------------------- story mode: the map flies to a place first, then the explanation appears next to it
const lead = c => c.now.length > 340 ? c.now.split('. ').slice(0, 3).join('. ').replace(/\.?$/, '.') : c.now;
const scene = (ch, o) => ({ ch, m: -1, side: 'other', pins: [], arrows: [], ro: [WORLD_TODAY], ...o });
const fromMoment = (ch, m, ro, F = {}, y = null) => scene(ch, { y, side: m.side, who: m.who, act: m.act, v: m.v, t: m.t, x: m.x, pins: m.p, arrows: m.a.map(([kind, c, sd], i) => ({ kind, c, side: sd || m.side, t: '', u: F.u?.[i] })), zone: m.z, ro, tour: F.c || [0, 1], force: F.f, eco: F.e, ring: F.r, st: F.s, flows: F.w, land: (F.o || []).map(([iso, side, c]) => ({ iso, side, c })),
  extra: (F.x || []).map(([mo, u, pt, side, o], i) => ({ m: mo, u: u || 'missile', p: pt, side, d: .5 + i * .4, a: mo === 'hold' ? o : undefined, r: mo === 'blast' ? o : undefined })) });
// land taken in earlier steps stays coloured in the later ones
function keepLand(steps, first = []) { const acc = [...first]; for (const q of steps) { q.land0 = q.clean ? [...first] : q.back ? [] : [...acc]; if (q.land && !q.clean) acc.push(...q.land); } return steps; }
const landOf = (id, upTo) => [...FORCES[id].slice(0, upTo).flat(), ...(upTo > FORCES[id].length ? WARS[id].war.map(m => m.F) : [])].flatMap(F => (F.o || []).map(([iso, side, c]) => ({ iso, side, c })));
const WIDE = [42, 30, 1.9], link2 = (a, b) => ({ side: 'link', kind: 'air', c: [sc(a).view.slice(0, 2), sc(b).view.slice(0, 2)], t: '' });
const howLikely = (ch, id, H, res, extra = {}) => { const f = res.flare(id, H), w = res.wide(id, H); return scene(ch, { v: [sc(id).view[0], sc(id).view[1], sc(id).view[2] - .8], t: `${n100(f)} of 100 possible futures`, k: `How likely is it by ${monName(mon(H - 1))}?`, html: `${dots(f, w)}<ul class="dl"><li class="w"><b>${n100(w)}</b> it starts and escalates further</li><li class="f"><b>${n100(f) - n100(w)}</b> it starts but stays limited</li><li><b>${100 - n100(f)}</b> it does not happen</li></ul><p class="note">Starts means: ${esc(CHANCE[id].what)}.</p><div class="eco"><h3>What the sources say for 2027</h3>${evLine(id)}${evKeys(false)}</div>`, pins: [[sc(id).view[0], sc(id).view[1], sc(id).name, word(f)]], side: 'red', ...extra }); };
// ---------------------------------------------------------------- the main prediction: the most likely course of events
let mlKey = '', mlVal = null, mlReady = false; const grow1 = id => FLARE[id] ? startP(id) : Math.min(NPH[id] - 1, startP(id) + 1), low1 = t => t.charAt(0).toLowerCase() + t.slice(1);
// ---- elections: the likely result, and how much each result moves the crises
const voteOf = iso => VOTES.find(v => v.iso === iso), voteEl = v => ELECTIONS.find(e => e.iso === v.iso && e.d === v.d), voteTop = v => S.vf[v.iso] ?? VP[v.iso].p.indexOf(Math.max(...VP[v.iso].p)), voteWord = q => q < .6 ? 'close race' : q < .7 ? 'favourite' : 'clear favourite';
const voteEnd = v => Math.min(WIN_MONTHS, Math.max(24, voteFrom(v) + 24)); // the chances are compared two years after the vote
function voteFx(v) { // chance of each crisis that the vote touches, once for every result
  if (fxKey[v.iso]) return fxKey[v.iso]; const ids = [...new Set(v.o.flatMap(o => o.eff.map(e => e[0])))]; if (!ids.length) return fxKey[v.iso] = []; sim(); const H = voteEnd(v), R = v.o.map((_, i) => run({}, CAL, CHANCE, NPH, { [v.iso]: i }));
  return fxKey[v.iso] = ids.map(id => ({ id, f: R.map(q => q.flare(id, H)) }));
}
const voteNote = v => { const q = VP[v.iso]; return q.won ? 'The result is known.' : `${q.w ? `Prediction markets count for ${n100(q.w)} % and our own estimate from polls for the rest.${q.vol < 1e5 ? ' Little money is traded on this question.' : ''}` : 'Our own estimate from polls and seat projections. No prediction market exists.'} ${link(v.src)}`; };
const voteBars = (v, on) => `<div class="vb">${v.o.map((o, i) => `<div class="${i === on ? 'on' : ''}"><p><b>${esc(o.n)}</b><b>${pct(VP[v.iso].p[i])}</b></p><i style="width:${VP[v.iso].p[i] * 100}%"></i><small>${esc(o.note)}</small></div>`).join('')}</div>`;
const voteTable = v => { const fx = voteFx(v), H = voteEnd(v); if (!fx.length) return '<p class="note">No measurable effect on the crises of this model, only on the blocs.</p>'; return `<table class="vt"><tr><th>Chance by ${shortMon(H - 1)}</th>${v.o.map(o => `<th>${esc(o.n)}</th>`).join('')}</tr>${fx.map(x => { const hi = Math.max(...x.f), lo = Math.min(...x.f); return `<tr><td>${esc(sc(x.id).name)}</td>${x.f.map(q => `<td class="${hi - lo >= .01 && q === hi ? 'hi' : ''}">${pct(q)}</td>`).join('')}</tr>`; }).join('')}<tr><td>Alignment of ${esc(name(v.iso))}</td>${v.o.map(o => `<td class="${o.pts > 0 ? 'bl' : o.pts < 0 ? 'rd' : ''}">${o.pts ? signed(o.pts) : 'same'}</td>`).join('')}</tr></table>${Math.max(...fx.map(x => Math.max(...x.f) - Math.min(...x.f))) < .02 ? '<p class="note">The result hardly moves the chances. Most of these crises are decided before or elsewhere.</p>' : ''}`; };
const voteBlock = v => `<h4>What the model expects</h4>${voteBars(v, voteTop(v))}<p class="note">${voteNote(v)}</p><h4>What each result would do</h4>${voteTable(v)}${v.o.map(o => `<p><b>${esc(o.n)}.</b> ${esc(o.x)} <span class="but">On the other hand: ${esc(o.but)}</span></p>`).join('')}`;
const voteScen = id => { const l = VOTES.flatMap(v => v.o.map((o, i) => ({ v, o, p: VP[v.iso].p[i], e: o.eff.find(e => e[0] === id) })).filter(x => x.e)); return l.length ? `<h3>Elections that move it</h3>${l.map(x => { const k = Math.round((Math.exp(x.e[1] / 30) - 1) * 100); return `<button class="row slim" data-el="${x.v.iso}"><span class="when">${shortMon(mIdx(x.v.d))}</span><span class="grow"><b>${esc(name(x.v.iso))}: ${esc(x.o.n)}</b><small>${esc(x.e[2])}. Chance of this result ${pct(x.p)}</small></span><b class="num">${signed(k)} %</b></button>`; }).join('')}<p class="note">Change of the monthly odds of an outbreak from the moment the new course counts. Own estimates.</p>` : ''; };
const votePast = (id, m) => VOTES.filter(v => voteFrom(v) <= m).map(v => ({ v, o: v.o[voteTop(v)] })).map(x => ({ ...x, e: x.o.eff.find(e => e[0] === id) })).filter(x => x.e);
const votePush = (id, m) => { const l = votePast(id, m); return l.length ? `<div class="eco"><h3>Elections before it</h3>${l.map(x => `<div class="wif"><span>${esc(name(x.v.iso))}, ${esc(x.o.n)}: ${esc(x.e[2])}</span><b>${x.e[1] > 0 ? 'more likely' : 'less likely'}</b></div>`).join('')}</div>` : ''; };
function mainline() {
  sim(); const H = S.hz, key = H + JSON.stringify([S.use, S.vf]) + BASELINE.flare('hormuz', 12); if (key === mlKey) return mlVal; const take = Object.fromEntries(VOTES.map(v => [v.iso, voteTop(v)])), P = run({}, CAL, CHANCE, NPH, take).path(H), items = [], stay = [];
  for (const x of P.steps) { const s = sc(x.id), k = grow1(x.id); items.push({ ...x, k: 'crisis', key: x.id, t: s.name, s: LIMITED[x.id][0] });
    if (x.up) items.push({ ...x, k: 'grow', key: x.id + '-g', m: x.g, p: x.w, t: `${s.name} grows`, s: s.phases[k].t }); if (x.top && k < NPH[x.id] - 1) items.push({ ...x, k: 'grow', top2: 1, key: x.id + '-x', m: x.xm, p: x.x, t: `${s.name} grows again`, s: s.phases[k + 1].t }); }
  for (const e of EVENTS) { const q = markets.m[e.m]; if (!q || q.closed || q.p <= 0 || q.p >= 1) continue; const cum = t => 1 - (1 - q.p) ** (t / e.by), t = Math.ceil(Math.log(.5) / Math.log(1 - q.p) * e.by); if (t <= H) items.push({ k: 'event', key: 'e-' + e.id, e, m: t - 1, p: cum(H), q: q.p, t: e.t, s: 'from the prediction markets' }); else stay.push({ e, p: 1 - cum(H), q: q.p }); }
  for (const v of VOTES) if (v.won === undefined && v.d > TODAY && mIdx(v.d) < H) { const i = voteTop(v), p = VP[v.iso].p[i]; items.push({ k: 'vote', key: 'v-' + v.iso, v, e: voteEl(v), i, o: v.o[i], p, m: mIdx(v.d), t: `${name(v.iso)}: ${v.o[i].n}`, s: S.vf[v.iso] !== undefined ? 'election, result chosen by you' : `election, ${voteWord(p)}` }); }
  items.sort((a, b) => a.m - b.m || RK[a.k] - RK[b.k]); const start = Object.fromEntries(P.steps.map(x => [x.id, x.m]));
  const done = PROJECTS.map(q => [q, finished(q, H - 1, start)]).filter(x => x[1] >= .5).sort((a, b) => b[1] - a[1]);
  mlKey = key; return mlVal = { H, P, items, stay, done, start };
}
const warm = () => { const v = VOTES.find(q => !fxKey[q.iso]); if (v) setTimeout(() => { voteFx(v); warm(); }, 250); }; // prepares the comparisons one by one while the reader looks at the map
const RK = { crisis: 0, grow: 1, event: 2, vote: 3 }, mlEnd = H => monName(mon(H - 1));
const mlRows = (M0, n = 99) => { const l = M0.items, main = l.filter(x => x.k !== 'grow' && (x.k !== 'vote' || x.v.top)), weak = main.filter(x => x.k === 'crisis').sort((a, b) => a.p - b.p).slice(0, Math.max(0, main.length - n)), pick = l.length <= n ? l : main.filter(x => !weak.includes(x)); return `<div class="mlt">${pick.map(x => `<button class="mlr ${x.k}" data-mlg="${x.key}"><span class="mlw">${shortMon(x.m)}</span><span class="grow"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.p ? `<b class="num">${pct(x.p)}</b>` : ''}</button>`).join('')}</div>`; };
const mlNot = (P, n = 3) => P.not.slice(0, n).map(x => `${sc(x.id).name} ${pct(x.p)}`).join(', ');
function mlHero(full) {
  if (!mlReady) return '<div class="hero"><h2>What happens next</h2><p class="note">The model is calculating.</p></div>'; const L = mainline(), R = BASELINE;
  return `<div class="hero"><h2>What happens next</h2><p>The most likely course until ${mlEnd(L.H)}, as our model sees it.</p><button class="pri wide1" data-act="main">▶ Play the prediction</button>${mlRows(L, full ? 99 : 12)}${Object.keys(S.vf).length ? '<button class="lk" data-act="vfoff">Back to the most likely election results</button>' : ''}
    <p class="note">Less likely than not: ${esc(mlNot(L.P, full ? 8 : 3))}. A direct war between NATO and Russia ${pct(R.wide('baltic', L.H))}, between the US and China ${pct(R.wide('taiwan', L.H))}.${full ? ` ${INTRO} With these election results all crises together turn out exactly like this in ${inHund(L.P.all)} of 100 futures.` : ''}</p>${full ? '' : '<button class="lk" data-totab="scenarios">All chances and other scenarios</button>'}</div>`;
}
const fork = (a, yes, no) => `<div class="frk"><div><i class="${a >= .5 ? 'on' : ''}" style="width:${a * 100}%"></i><i class="${a < .5 ? 'on' : ''}" style="width:${100 - a * 100}%"></i></div><p class="${a >= .5 ? 'on' : ''}"><b>${pct(a)}</b> ${yes}</p><p class="${a < .5 ? 'on' : ''}"><b>${pct(1 - a)}</b> ${no}</p></div>`;
function storyMain() {
  const L = mainline(), { H, P } = L, end = mlEnd(H), sg = [], R = BASELINE, seen = [], roles = [WORLD_TODAY], hot = CONFLICTS.filter(c => c.level === 5);
  const past0 = m => P.steps.filter(x => x.m < m).map(x => x.id);
  sg.push(scene('The prediction', { k: `Until ${end}`, t: 'What happens next', x: INTRO, v: WIDE, side: 'other', big: 1, pins: L.items.filter(x => x.k === 'crisis' || x.k === 'event').slice(0, 6).map(x => [...(x.k === 'crisis' ? sc(x.id).view : x.e.v).slice(0, 2), x.t, `${shortMon(x.m)}${x.p ? `, ${pct(x.p)}` : ''}`]), tour: [], html: mlRows(L) + `<p class="note">With these election results the crises turn out exactly like this in ${inHund(P.all)} of 100 futures. Click a line to jump there.</p>` }));
  sg.push(scene('Today', { k: fmt(AS_OF), t: 'Where it starts', x: `${hot.length} conflicts are at the highest level of intensity, and all of them share the same missiles, ships and money. That is why one of them can set off the next.`, v: WIDE, side: 'red', pins: hot.map(c => [...c.c, c.name, '']), tour: [] }));
  for (const st of L.stay.filter(x => x.e.id === 'truce')) sg.push(scene('Today', { k: `Until ${end}`, t: st.e.no, x: st.e.xno, v: st.e.v, side: 'red', pins: st.e.p, html: fork(st.p, 'it goes on', 'a ceasefire') }));
  // all that happens in one month shares it, so that the date never runs ahead of the next event
  const inM = {}; for (const x of L.items) inM[Math.floor(x.m)] = (inM[Math.floor(x.m)] || 0) + 1; const used = {};
  const put = (x, l) => { const m = Math.floor(x.m), w = .96 / inM[m], o = (used[m] = (used[m] ?? -1) + 1) * w; l.forEach((q, j) => { q.m = m + o + w * j / l.length; }); sg.push(...l); };
  for (const x of L.items) {
    if (x.k === 'crisis' || x.k === 'grow') {
      const id = x.id, nm = sc(id).name, prev = past0(x.m), ro0 = [...roles], ro = k0 => [...ro0, sc(id).phases[k0].roles], ch = `${shortMon(x.m)}: ${nm}`, l = LINKS.filter(q => q[1] === id && prev.includes(q[0])).sort((a, b) => b[2] - a[2])[0], last = NPH[id] - 1, view = d => [sc(id).view[0], sc(id).view[1], sc(id).view[2] - d];
      const stop = (t, tx, v) => scene(ch, { k: 'The next fork', t, x: tx, v: view(.3), side: 'other', ro: ro(x.k === 'crisis' ? 0 : grow1(id)), clean: 1, html: `${fork(v, 'it escalates further', 'it stays limited')}<button class="go" data-nx="${id}">What if it escalates? ▶</button>` });
      if (x.k === 'crisis') {
        const F = FLARE[id], why0 = whyNow(id, x.m, F ? F.steps[0].y : WHEN[id].p[0], prev);
        const c = F ? [scene(ch, { x: F.x, v: view(.1), arrows: [], ro: ro(0), big: 1, side: 'red', y: whyNow(id, x.m, null, prev) }), ...F.steps.map(m => ({ ...fromMoment(ch, { z: null, ...m }, ro(0), m.F, [m.y]), cr: id }))] : chapters(id, [0], 3, () => ro0, () => ch, () => x.m, .5, prev);
        put(x, [{ ...aboutStep(id, ch, ro0, x.m, 1), mk: x.key }, { ...c[0], k: `${monName(mon(x.m))}, the most likely month`, t: nm, ph: `${id}:0`, html: `<div class="eco"><h3>The first fork</h3>${fork(x.p, `it starts by ${end}: ${esc(CHANCE[id].what)}`, 'it does not')}</div>${l ? `<div class="eco"><h3>${esc(sc(l[0]).name)} helped</h3>${howHTML(l[0], id)}</div>` : ''}${votePush(id, x.m)}<div class="eco"><h3>What the sources say for 2027</h3>${evLine(id)}${evKeys(false)}</div>` }, ...c.slice(1), ...(x.up ? [] : [stop(LIMITED[id][0], LIMITED[id][1], x.w)])]);
        roles.push(sc(id).phases[0].roles); if (!seen.includes(id)) seen.push(id);
      } else { const q = grow1(id) + (x.top2 ? 1 : 0), d = chapters(id, [q], 3, () => ro0, () => ch, () => x.m, .5, prev); d[0] = { ...d[0], mk: x.key, ph: `${id}:${x.top2 ? 'x' : 'g'}`, html: fork(x.p, 'it grows', 'it stops here') };
        if (q === last) { const E = endShares(id, seen.length - 1).sort((p1, p2) => p2.now - p1.now)[0]; d.push(...warSteps(id, x.m, ro(last), ch, 2).map(z => ({ ...z, ph: undefined })), { ...endStep(id, E, x.m, ro(last), ch, `Most likely ending, about ${n100(E.now)} in 100`), ph: undefined }); } else if (!x.top) d.push(stop('It goes no further', STORY[id].end.x, x.x));
        put(x, d); roles.push(sc(id).phases[q].roles); }
    } else if (x.k === 'event') { const e = x.e; put(x, [scene(`${shortMon(x.m)}: ${e.t}`, { k: monName(mon(x.m)), who: e.who, act: e.act, t: e.t, x: e.x, y: [e.y], v: e.v, side: e.side, m: x.m, mk: x.key, pins: e.p.map(q => q.slice(0, 4)), st: e.p.map(q => q[4]), tour: [0], ro: [...roles], html: `${fork(x.p, `it happens by ${end}`, 'it does not')}<div class="eco"><h3>What follows</h3><ul class="cq">${e.c.map(q => `<li>${esc(q)}</li>`).join('')}</ul></div><p class="note">Traders give ${pct(x.q)} by December 2027. The months after that are our extrapolation.</p>` })]); }
    else { const { e, v, o } = x, own = S.vf[v.iso] !== undefined, q = scene('Elections', { k: e.by || fmt(e.d), who: e.iso, act: 'votes', t: `${o.n}, ${own ? 'your choice' : pct(x.p)}`, x: o.x, v: [...C(e.iso).c, 4.2], side: 'other', m: x.m, mk: x.key, tour: [], ro: [...roles], bl: { [v.iso]: o.pts } });
      // the comparison of all results takes a moment, so it is worked out only when the step is opened
      Object.defineProperty(q, 'html', { enumerable: false, get: () => `<div class="eco"><h3>Who wins?</h3>${voteBars(v, x.i)}<p class="note">${voteNote(v)}</p></div><div class="eco"><h3>What the result changes</h3>${voteTable(v)}</div><p class="wn"><b>On the other hand.</b> ${esc(o.but)}</p><div class="nx"><h3>What if it ends differently?</h3><p class="note">The prediction then goes on from the other result.</p>${v.o.map((r, i) => i === x.i ? '' : `<button data-vf="${v.iso}:${i}"><b>${esc(r.n)}</b><small>${pct(VP[v.iso].p[i])}</small></button>`).join('')}</div>${own ? '<button class="lk" data-vf="">Back to the most likely results</button>' : ''}` });
      put(x, [q]); }
  }
  let run0 = -1; for (const q of sg) run0 = q.m = Math.max(q.m ?? -1, run0);
  sg.push(scene('What does not happen', { k: `Less likely than not until ${end}`, t: 'What probably does not happen', x: 'These crises stay below 50 %. That is not zero. Added up, one of them happens more often than none.', v: WIDE, m: H - 1, side: 'other', clean: 1, pins: P.not.slice(0, 5).map(x => [...sc(x.id).view.slice(0, 2), sc(x.id).name, pct(x.p)]), tour: [], ro: [...roles], html: `${P.not.map(x => `<button class="mlr" data-nx="${x.id}"><span class="grow"><b>${esc(sc(x.id).name)}</b><small>${votePast(x.id, H - 1).filter(q => Math.abs(q.e[1]) >= 3).map(q => `${q.e[1] > 0 ? 'Raised' : 'Lowered'} by the vote in ${esc(name(q.v.iso))}. `).join('')}What if it happens after all? ▶</small></span><b class="num">${pct(x.p)}</b></button>`).join('')}<div class="tri" style="margin-top:14px">${[['baltic', 'NATO and Russia fight directly'], ['taiwan', 'the US and China fight directly']].map(([i, t]) => `<div>${dots(R.wide(i, H), R.wide(i, H), true)}<b>${pct(R.wide(i, H))}</b><span>${t}</span></div>`).join('')}</div>` }));
  { const ids = P.steps.map(x => x.id), sh = shiftOf(ids, Object.fromEntries(P.steps.map(x => [x.id, x.top ? 1 : x.up ? .7 : .35]))); if (L.items.some(x => x.key === 'e-cuba')) sh.CUB = (sh.CUB || 0) + 40; const vw = {}; for (const x of L.items) if (x.k === 'vote' && x.o.pts) { sh[x.v.iso] = Math.max(-45, Math.min(45, (sh[x.v.iso] || 0) + x.o.pts)); vw[x.v.iso] = `Election: ${x.o.n}`; } if (ids.length) sg.push(blocStep('The blocs', ids, sh, H - 1, `The two sides in ${end}`, vw)); const z = sg[sg.length - 1]; if (ids.length) z.html = `<p class="note">Limited crises push in the same direction as the full scenarios, only more weakly. The likely election results are included.</p>${z.html}`; }
  if (L.done.length) sg.push(scene('What is built', { k: `Probably finished by ${end}`, t: 'New routes', x: 'While the crises run, these pipelines, railways and corridors come into service. They change who depends on whom.', v: WIDE, m: H - 1, side: 'other', clean: 1, tour: [], pins: L.done.slice(0, 5).map(([q, v]) => [...q.c[Math.floor(q.c.length / 2)], q.s, pct(v)]), ro: [...roles], html: L.done.slice(0, 8).map(([q, v]) => `<div class="cr"><div class="ct"><b>${esc(q.s)}</b><span><b>${pct(v)}</b></span></div><p>${esc(q.matters)}</p></div>`).join('') }));
  const thin = [...P.steps.flatMap(x => [[Math.abs(x.p - .5), sc(x.id).name, x.p], [Math.abs(x.w - .5), `${sc(x.id).name} grows`, x.w]]), ...L.items.filter(x => x.k === 'vote').map(x => [Math.abs(x.p - .5), x.t, x.p]), ...P.not.map(x => [Math.abs(x.p - .5), sc(x.id).name, x.p])].sort((a, b) => a[0] - b[0]).slice(0, 4);
  sg.push(scene('The result', { k: `${end}, the most likely picture`, t: P.steps.some(x => x.up) || R.wide('baltic', H) >= .5 ? 'More wars, but no world war yet' : 'More crises, but no world war', x: `${P.steps.length === 1 ? 'One crisis has' : `${P.steps.length} crises have`} flared up. ${P.steps.filter(x => x.up).length ? `${P.steps.filter(x => x.up).length === 1 ? 'One' : P.steps.filter(x => x.up).length} of them grew into something larger.` : 'None of them grew into something larger, which is luck as much as design.'}`, v: WIDE, m: H - 1, clean: 1, big: 1, ro: [...roles], html: `<ul class="cq">${[...P.steps.map(x => `${sc(x.id).name}: ${x.up ? 'escalated' : low1(LIMITED[x.id][0])}`), ...L.items.filter(x => x.k === 'event').map(x => x.t), ...L.stay.map(x => x.e.no)].map(t => `<li>${esc(t)}</li>`).join('')}</ul>${L.items.some(x => x.k === 'vote') ? `<div class="eco"><h3>Who governs then</h3>${L.items.filter(x => x.k === 'vote').map(x => `<div class="wif"><span>${esc(x.t)}</span><b>${pct(x.p)}</b></div>`).join('')}</div>` : ''}<div class="eco"><h3>Where the model is least sure</h3>${thin.map(t => `<div class="wif"><span>${esc(t[1])}</span><b>${pct(t[2])}</b></div>`).join('')}</div><div class="nx"><h3>Leave the most likely way</h3>${P.not.slice(0, 3).map(x => `<button data-nx="${x.id}"><b>${esc(sc(x.id).name)}</b><small>${pct(x.p)} by ${end}</small></button>`).join('')}<button data-nx="global"><b>${esc(sc('global').name)}</b><small>when the wars join up</small></button></div>`, end: 'Finish' }));
  return { steps: keepLand(sg), chain: [], to: H, lanes: P.steps.map(x => { return { id: x.id, start: x.m, segs: [[x.m, LIMITED[x.id][0], 2, 0], ...(x.up ? [[x.g, sc(x.id).phases[grow1(x.id)].t, 3, 'g']] : [])], end: Math.min(H, (x.up ? x.g : x.m) + 6) }; }) };
}
function playMain(at) { if (!mlReady) return; simStop(); if (S.picks.length) { S.picks = []; S.man = {}; } if (S.scen) S.scen = null; if (S.tab === 'planner' || S.tab === 'elections') tab('scenarios'); const y = storyMain(); storyGo(y.steps, { ...y, auto: !at }); if (at) { const i = y.steps.findIndex(q => q.mk === at); if (i > 0) storyTo(i); } }
// what the conflict behind a crisis is about, before its story is told. brief = without the key dates, for stories with many crises
function aboutStep(id, ch, ro, m, brief) {
  const l = CONF_OF[id].map(i => CONFLICTS.find(c => c.id === i)), one = l.length === 1, c = l[0], line = DETAIL[c.id]?.line || [], V = sc(id).view, sec = (t, x) => `<div class="eco"><h3>${t}</h3><p>${esc(x)}</p></div>`;
  return scene(ch, { k: one ? 'The conflict in short' : 'The conflicts in short', t: one ? c.name : sc(id).name, x: one ? ABOUT[c.id][0] : '', v: [V[0], V[1], V[2] - .1], m, ro, tour: [], pins: l.map(q => [...q.c, q.name, '']),
    html: one ? sec('When and how it began', ABOUT[c.id][1]) + sec('Why it goes on', ABOUT[c.id][2]) + (brief || !line.length ? '' : `<div class="eco"><h3>Key dates</h3><ol class="tline">${(line.length > 5 ? [line[0], ...line.slice(-4)] : line).map(([d, x]) => `<li><time>${lineDate(d)}</time><span>${esc(x)}</span></li>`).join('')}</ol></div>`)
      : l.map(q => `<div class="eco"><h3>${esc(q.name)}</h3><p>${esc(ABOUT[q.id][0])}</p>${l.length > 2 ? '' : `<p>${esc(ABOUT[q.id][1])}</p>`}</div>`).join('') });
}
// opening text of a phase and then its concrete steps. at(k) = month in which the phase starts, wide = months that its steps are spread over
// the hybrid war before the first shot, and the blocs after the last one
const hybStep = (id, ch, ro, m) => { const W = HWAR[id]; return scene(ch, { k: 'Before the first shot', who: W.who, act: 'prepares the ground', t: W.t, x: W.x, v: W.v, side: W.side, pins: W.p.map(q => q.slice(0, 4)), st: W.p.map(q => q[4]), tour: [0, 1], ro, m, y: [W.when], html: `<div class="eco"><h3>The tools</h3>${hybTools(W)}</div><p class="watch"><b>What you would notice:</b> ${esc(W.sign)}</p>` }); };
function blocStep(ch, ids, sh, m, t, vw = {}) { const B = BLOCS[ids[ids.length - 1]], x = crossed(sh); return scene(ch, { k: 'How it shapes the blocs', t, x: ids.length === 1 ? B.x : x.length ? `${x.slice(0, 6).map(name).join(', ')} would change sides or give up their place in between.` : 'Nobody changes sides, but the distance between the two sides grows.', v: WIDE, m, clean: 1, bl: sh, side: 'other', ro: [WORLD_TODAY], html: `${ids.length === 1 ? blocText(B) : ids.map(i => `<p class="wn"><b>${esc(sc(i).name)}.</b> ${esc(BLOCS[i].x)}</p>`).join('')}<div class="eco"><h3>Who moves most</h3>${blocRows(sh, { ...blocWhy(ids), ...vw }, Object.keys(vw).length ? 12 : 8)}</div><p class="note">Points of the alignment score, own estimates. Red and blue on the map show the state afterwards.</p>` }); }
function chapters(id, ks, cut, others, label, at, wide, run = []) {
  const s = sc(id), out = []; for (const k of ks) { const b = STORY[id].beats[k], ch = label(k), ro = [...others(k), s.phases[k].roles], l = MOMENTS[id][k].slice(0, cut), F = FORCES[id][k]; out.push(scene(ch, { k: s.phases[k].t, t: b.t, x: b.x, v: [s.view[0], s.view[1], s.view[2] - .1], arrows: s.phases[k].arrows, ro, big: 1, side: 'red', m: at(k), cr: id, ph: `${id}:${k}`, y: whyNow(id, at(k), WHEN[id]?.p[k], run) })); l.forEach((m, j) => out.push({ ...fromMoment(ch, m, ro, F[j], [WHEN[id]?.s[k]?.[j]].filter(Boolean)), cr: id, m: at(k) + (typeof wide === 'function' ? wide(k) : wide) * (j + 1) / (l.length + 1) })); } return out;
}
const nPh = id => sc(id).phases.length, warAt = (id, start) => start + PACE[id].w[0], endAt = (id, start) => start + PACE[id].e, phIdx = (id, dm) => Math.max(0, PACE[id].ph.reduce((k, a, i) => dm >= a - .001 ? i : k, 0)), tail = id => Math.min(2, Math.max(.4, PACE[id].e / 4));
const laneOf = (id, start) => ({ id, start, segs: [...sc(id).phases.map((q, k) => [start + PACE[id].ph[k], q.t, k + 1, k]), [warAt(id, start), 'The war', 4, 'war'], [endAt(id, start), 'The end', 5, 'end']], end: endAt(id, start) + tail(id) });
// the war itself and its possible endings. busy = number of other big crises at the same time, which changes the shares of the endings
function warSteps(id, start, ro, ch, cut = 9) { const W = WARS[id].war.slice(0, cut); return W.map((m, j) => ({ ...fromMoment(ch, { ...m, a: m.a || [], z: m.z || null }, ro, m.F, [WHEN[id]?.w[j]].filter(Boolean)), cr: id, m: start + PACE[id].w[j], ph: j ? undefined : `${id}:war` })); }
function endShares(id, busy) { const l = WARS[id].ends.map(e => Math.max(3, e.p + e.d * Math.min(3, busy))), t = l.reduce((s, x) => s + x, 0); return WARS[id].ends.map((e, i) => ({ ...e, i, base: e.p / 100, now: l[i] / t })); }
const endRow = (e, busy, tag) => `<div class="cr"><div class="ct"><b>${esc(e.t)}</b><span>${busy && Math.abs(e.now - e.base) >= .02 ? `<small>${n100(e.base)} %</small> → ` : ''}<b>${n100(e.now)} %</b></span></div><div class="tr0"><i class="w-${e.win}" style="width:${e.now * 100}%"></i></div>${tag || ''}</div>`;
function endStep(id, e, start, ro, ch, k) { return scene(ch, { k, t: e.t, x: e.x, v: e.v, side: e.win === 'none' ? 'other' : e.win, m: endAt(id, start) + tail(id) / 2, pins: e.s.map(q => [q[0], q[1], q[2], '']), st: e.s.map(q => q[3]), tour: [0, 1], end3: 1, cr: id, land: e.o.map(([iso, side, c]) => ({ iso, side, c })), clean: 1, ro, html: `<div class="eco"><h3>What follows</h3><ul class="cq">${e.c.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` }); }
const LESS = n => `With ${n === 1 ? 'one other crisis' : `${n} other crises`} at the same time there are fewer ships, aircraft and missiles for this one.`;
// what the crises of a chain do to all others, the strongest first
const chainKey = {};
function after(st, H) {
  const key = H + JSON.stringify(st); if (chainKey[key]) return chainKey[key]; sim(); const r = run(st, CAL, CHANCE, NPH);
  return chainKey[key] = IDS.filter(id => st[id] === undefined).map(id => { const l = LINKS.filter(x => x[1] === id && st[x[0]] !== undefined).sort((a, b) => b[2] - a[2])[0]; return { id, t: sc(id).name, a: BASELINE.flare(id, H), b: r.flare(id, H), from: l?.[0], why: l?.[3], nx: id }; }).filter(x => x.from && x.b - x.a >= .01).sort((x, y) => (y.b - y.a) - (x.b - x.a));
}
const startsOf = chain => Object.fromEntries(chain.filter(x => CHANCE[x.id]).map(x => [x.id, x.start]));
// one crisis after another: the last one is told, those before it go on in the background
function storyChain(chain) {
  const cur = chain[chain.length - 1], prev = chain.slice(0, -1), s = sc(cur.id), T = STORY[s.id], real = !!CHANCE[s.id], H = [24, 36, 48].find(h => h >= Math.max(S.hz, cur.start + 12)) || 48, PC = PACE[s.id], n = nPh(s.id), end = warAt(s.id, cur.start), st = startsOf(chain), sg = []; let preLanes = [];
  const others = m => [WORLD_TODAY, ...prev.map(x => sc(x.id).phases[phIdx(x.id, m - x.start)].roles)];
  if (prev.length) {
    const before = after(startsOf(prev), H).find(x => x.id === s.id), l = LINKS.filter(x => x[1] === s.id && st[x[0]] !== undefined).sort((a, b) => b[2] - a[2])[0], from = l ? l[0] : prev[prev.length - 1].id;
    sg.push(scene('How it spreads', { k: `From ${sc(from).name}`, t: `Next: ${s.name}`, x: l ? `${l[3]}.` : s.trigger, v: [70, 30, 1.8], side: 'red', m: cur.start, pins: [[...s.view.slice(0, 2), s.name, monName(mon(cur.start))], [...sc(from).view.slice(0, 2), sc(from).name, 'goes on']], arrows: [link2(from, s.id)], ro: others(cur.start), html: (l ? howHTML(l[0], s.id) : '') + (before ? change([{ t: s.name, a: before.a, b: before.b }]) + `<p class="note">Chance that it starts by ${monName(mon(H - 1))}. From here on the story assumes that it does.</p>` : '') }));
    sg.push(aboutStep(s.id, 'The conflict', others(cur.start), cur.start));
  } else {
    sg.push(aboutStep(s.id, 'The conflict', [WORLD_TODAY], -1));
    sg.push(scene('Before', { k: 'Before it starts', t: T.open.t, x: T.open.x, v: T.open.v, big: 1, m: -1 }));
    if (real) { sg.push(howLikely('Before', s.id, S.hz, sim().base, { m: -1 })); const w = waySteps(s.id, cur.start); sg.push(...w.sg); preLanes = w.lanes; }
  }
  if (HWAR[s.id]) sg.push(hybStep(s.id, 'Before the first shot', others(cur.start), Math.max(-1, cur.start - (s.id === 'kashmir' ? .4 : 1))));
  sg.push(...chapters(s.id, s.phases.map((_, i) => i), 9, k => others(cur.start + PC.ph[k]), k => `${k + 1}. ${s.phases[k].t}`, k => cur.start + PC.ph[k], k => PC.d[k], prev.map(x => x.id)));
  const ro = [...others(end), s.phases[n - 1].roles], busy = prev.filter(x => CHANCE[x.id]).length, lastId = s.id, fin = endAt(s.id, cur.start), E = endShares(s.id, busy).sort((a, b) => b.now - a.now);
  sg.push(...warSteps(s.id, cur.start, ro, 'The war'));
  const at0 = sg.length + 1; sg.push(scene('The end', { k: 'How it can end', t: `${E.length} possible endings`, x: busy ? LESS(busy) : '', v: [s.view[0], s.view[1], s.view[2] - .3], side: 'other', m: fin, ph: `${s.id}:end`, ro, html: `<div class="chg">${E.map((e, i) => endRow(e, busy, `<button class="go" data-sg="${at0 + i}">See this ending ▶</button>`)).join('')}</div><p class="note">Own estimates of the shares, not a forecast.</p>` }));
  E.forEach((e, i) => sg.push(endStep(s.id, e, cur.start, ro, 'The end', `Ending ${i + 1} of ${E.length}, about ${n100(e.now)} in 100`)));
  const e = real ? after(st, H).slice(0, 5) : [];
  if (e.length) sg.push(scene('Elsewhere', { k: `Chance that they start by ${monName(mon(H - 1))}`, t: 'What it sets in motion elsewhere', v: [70, 30, 1.8], side: 'red', m: fin + tail(lastId), clean: 1, pins: chain.map(x => [...sc(x.id).view.slice(0, 2), sc(x.id).name, '']), arrows: e.map(x => link2(x.from, x.id)), ro, html: e.map((x, i) => change([{ ...x, why: '' }], !i) + (i < 3 ? howHTML(x.from, x.id) : `<p class="note">${esc(x.why)}.</p>`)).join('') }));
  if (real && !prev.length) { const L = aheadList([s.id]); if (L.length) sg.push(scene('The road ahead', { k: 'In the year after it starts', t: `Next, probably: ${sc(L[0].id).name}`, x: 'What follows most often in the model once this crisis has begun. A click goes on with that crisis.', v: WIDE, side: 'other', m: fin + tail(lastId), clean: 1, tour: [], pins: [[...s.view.slice(0, 2), s.name, ''], ...L.map(x => [...sc(x.id).view.slice(0, 2), sc(x.id).name, pct(x.p)])], arrows: L.filter(x => x.l).map(x => link2(x.l[0], x.id)), ro, html: aheadHTML([s.id], true) })); }
  { const ids = chain.map(x => x.id).filter(x => BLOCS[x]); if (ids.length) sg.push(blocStep('The blocs', ids, shiftOf(ids), fin + tail(lastId), ids.length > 1 ? 'How these crises redraw the blocs' : 'What it does to the blocs')); }
  const next = [...e.slice(0, 3).map(x => [x.id, x.t, `${n100(x.a)} → ${pct(x.b)} by ${shortMon(H - 1)}`]), ...(chain.length > 1 && real ? [['global', sc('global').name, 'when the wars join up']] : [])];
  sg.push(scene('Way out', { k: 'How it could still be stopped', t: 'The way out', x: T.end.x, v: T.end.v, big: 1, m: real ? Math.max(-1, cur.start - .5) : fin + tail(lastId), back: real, end: 'Finish', html: next.length ? `<div class="nx"><h3>Or it goes on. Where to?</h3>${next.map(([id, t, x]) => `<button data-nx="${id}"><b>${esc(t)}</b><small>${esc(x)}</small></button>`).join('')}</div>` : '' }));
  keepLand(sg, prev.flatMap(x => landOf(x.id, phIdx(x.id, cur.start - x.start) + 1)));
  return { steps: sg, chain, told: true, lanes: [...preLanes, ...chain.map(x => laneOf(x.id, x.start))] };
}
const storyScenario = s => storyChain([{ id: s.id, start: CHANCE[s.id] ? Math.min(40, around([s.id]).m ?? alone(s.id, NPH, Math.max(12, S.hz))) : -1 }]); // the month in which it starts in the middle one of all futures with this crisis
function storyOn(id) { // continue with another crisis, after the ones already told
  const old = (S.story.chain || []).filter(x => x.id !== id), last = old[old.length - 1]; let start = -1;
  if (CHANCE[id]) { const st = startsOf(old); start = schedule([...Object.keys(st), id], st, NPH, 48)[id]; if (last) start = Math.min(44, Math.max(start, last.start + 2)); } else if (last) start = Math.min(40, last.start + 6);
  const y = storyChain([...old, { id, start }]); storyGo(y.steps, y);
}
// ---- the most likely way from today to a crisis (or to several), and the most likely road ahead. Both are read from the runs of the model in which it really starts
const WH = 48, inHund = v => v < .005 ? 'fewer than 1' : n100(v);
function around(ids) { const k = 'a:' + [...ids].sort(); sim(); return chainKey[k] ??= BASELINE.around(ids, WH); }
function wayTo(ids) { // what usually comes first and pushes in its direction
  const A = around(ids); if (!A.before) return null; const pts = o => Math.max(0, ...LINKS.filter(l => l[0] === o && ids.includes(l[1])).map(l => l[2])), lk = o => LINKS.filter(l => l[0] === o && ids.includes(l[1])).sort((a, b) => b[2] - a[2])[0];
  const pre = A.before.filter(x => x.p >= .33 && pts(x.id)).sort((a, b) => b.p * pts(b.id) - a.p * pts(a.id)).slice(0, 4).map(x => ({ k: 'crisis', id: x.id, m: Math.min(x.m, A.m), p: x.p, base: x.base, l: lk(x.id) }));
  const vt = A.votes.filter(v => v.share >= .3 && voteOf(v.k).won === undefined).map(v => { const V = voteOf(v.k), i = v.p.indexOf(Math.max(...v.p)), e = V.o[i].eff.filter(e => ids.includes(e[0])).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; return { k: 'vote', v: V, o: V.o[i], m: mIdx(V.d), p: v.p[i], base: v.base[i], e }; }).filter(x => x.e && x.e[1] >= 3 && x.m <= A.m);
  return { A, steps: [...pre, ...vt].sort((a, b) => a.m - b.m), also: A.before.filter(x => x.p >= .5 && !pts(x.id)).slice(0, 4) };
}
const wayRow = (m, t, x, v, at) => `<${at ? `button ${at}` : 'div'} class="mlr"><span class="mlw">${m}</span><span class="grow"><b>${esc(t)}</b><small>${x}</small></span>${v ? `<b class="num">${v}</b>` : ''}</${at ? 'button' : 'div'}>`;
const vs2 = (p, b) => Math.abs(p - b) >= .03 ? `, otherwise ${pct(b)}` : '';
function wayHTML(ids) {
  const W = wayTo(ids), many = ids.length > 1, A = around(ids); if (!W) return `<p class="note">In ${A.of.toLocaleString('en-GB')} runs of the model all of this comes together ${A.runs ? `only ${A.runs} time${A.runs > 1 ? 's' : ''}` : 'not once'} by ${monName(mon(WH - 1))}. The months below are those that suit each crisis best.</p>`;
  const s = sc(ids[ids.length - 1]), w = !many && winAt(ids[0], mon(A.m));
  return `<p class="note">${many ? 'All of it together happens' : 'It starts'} in ${inHund(A.runs / A.of)} of 100 futures by ${monName(mon(WH - 1))}. In half of them ${many ? 'the last one starts ' : ''}between ${monName(mon(A.lo))} and ${monName(mon(A.hi))}.</p><div class="mlt">${wayRow('Today', 'Where we stand', many ? 'The wars of today go on' : NOWCRISES.includes(ids[0]) ? 'Its first phase already describes today' : 'Nothing of it has begun yet', '')}${W.steps.map(x => x.k === 'crisis' ? wayRow(shortMon(x.m), sc(x.id).name, `${esc(x.l[3])}${vs2(x.p, x.base)}`, pct(x.p), `data-sc="${x.id}"`) : wayRow(shortMon(x.m), `${name(x.v.iso)}: ${x.o.n}`, `${esc(x.e[2])}${vs2(x.p, x.base)}`, pct(x.p), `data-el="${x.v.iso}"`)).join('')}${many ? A.own.map(x => wayRow(shortMon(x.m), sc(x.id).name, 'part of your choice', '', `data-sc="${x.id}"`)).join('') : wayRow(shortMon(A.m), s.name, w ? esc(w.why) : esc(s.trigger), '')}</div>
    <p class="note">Percentages: how often it happens before ${many ? 'the last of them starts' : 'this crisis starts'}.${!many && A.alone >= .4 ? ` In ${n100(A.alone)} of 100 cases no linked crisis comes first and it starts for its own reasons.` : ''}${W.also.length ? ` Usually also under way by then, without a direct link: ${W.also.map(x => esc(sc(x.id).name)).join(', ')}.` : ''}</p>`;
}
function aheadList(ids) { const A = around(ids); if (!A.next) return []; const lk = o => LINKS.filter(l => l[1] === o && ids.includes(l[0])).sort((a, b) => b[2] - a[2])[0]; return A.next.map(x => ({ ...x, l: lk(x.id) })).filter(x => x.l || x.p >= .3).sort((a, b) => (b.p + (b.l ? b.l[2] / 60 : 0)) - (a.p + (a.l ? a.l[2] / 60 : 0))).slice(0, 5).sort((a, b) => b.p - a.p); }
function aheadHTML(ids, nx) {
  const A = around(ids), id = ids[0], many = ids.length > 1, L = aheadList(ids), E = endShares(id, 0).sort((a, b) => b.now - a.now)[0]; if (!A.next) return '';
  return `<div class="mlt">${many ? '' : wayRow('First', A.grow >= .5 ? 'It grows' : 'It stays limited', A.grow >= .5 ? esc(sc(id).phases[grow1(id)].t) : esc(LIMITED[id][0]), pct(A.grow >= .5 ? A.grow : 1 - A.grow))}${L.map(x => wayRow('Then', sc(x.id).name, `${x.l ? esc(x.l[3]) : 'for its own reasons'}${vs2(x.p, x.base)}`, pct(x.p), `${nx ? 'data-nx' : 'data-sc'}="${x.id}"`)).join('')}${many ? '' : wayRow('If it runs its full course', E.t, esc(E.x.split('. ')[0]) + '.', pct(E.now))}</div><p class="note">Chance that a crisis which has not started yet starts within a year after${many ? ' the last of them' : ''}.</p>`;
}
function waySteps(id, start) { // the way there as part of the story
  const W = wayTo([id]); if (!W) return { sg: [], lanes: [] }; const A = W.A, s = sc(id), pre = W.steps.slice(-3), ro = [WORLD_TODAY], sg = [scene('The way there', { k: 'From today', t: start < 1 ? 'It can start any day' : `Most likely around ${monName(mon(start))}`, x: W.steps.length ? 'This is what usually happens first. None of it is needed, but each of these steps makes the crisis more likely.' : 'This crisis does not need another one. It can start for its own reasons at any time.', v: WIDE, side: 'other', big: 1, m: -1, pins: [...pre.map(x => [...(x.k === 'crisis' ? sc(x.id).view : C(x.v.iso).c).slice(0, 2), x.k === 'crisis' ? sc(x.id).name : name(x.v.iso), `${shortMon(x.m)}, ${pct(x.p)}`]), [...s.view.slice(0, 2), s.name, shortMon(start)]], arrows: pre.filter(x => x.k === 'crisis').map(x => link2(x.id, id)), tour: [], html: wayHTML([id]) })];
  for (const x of pre) { const m = Math.max(-.5, Math.min(x.m, start - .3)); if (x.k === 'vote') { sg.push(scene('The way there', { k: monName(mon(x.m)), who: x.v.iso, act: 'votes', t: x.o.n, x: x.o.x, v: [...C(x.v.iso).c, 4.2], side: 'other', m, tour: [], ro: [...ro], bl: { [x.v.iso]: x.o.pts }, html: `<div class="eco"><h3>Why it matters here</h3><p>${esc(x.e[2])}. In the futures in which ${esc(s.name)} starts later, this result comes in ${n100(x.p)} of 100 cases. Overall it is ${n100(x.base)}.</p></div>` })); continue; }
    const o = sc(x.id), b = STORY[x.id].beats[0]; ro.push(o.phases[0].roles); sg.push(scene('The way there', { k: `${monName(mon(Math.max(0, m)))}, ${o.name}`, t: b.t, x: b.x, v: [o.view[0], o.view[1], o.view[2] - .1], arrows: o.phases[0].arrows, side: 'red', m, ph: `${x.id}:0`, ro: [...ro], html: `<div class="eco"><h3>How it leads to ${esc(s.name)}</h3>${howHTML(x.id, id)}</div><p class="note">Comes first in ${n100(x.p)} of 100 futures in which ${esc(s.name)} starts.</p>` })); }
  return { sg, lanes: pre.filter(x => x.k === 'crisis').map(x => ({ id: x.id, start: Math.max(0, Math.min(x.m, start - .3)), segs: [[Math.max(0, Math.min(x.m, start - .3)), LIMITED[x.id][0], 2, 0]], end: Math.max(0, x.m) + 5 })) };
}
function storyCombo() {
  const R = sim(), H = R.H, ord = Object.keys(R.start), ids = [...ord].sort((a, b) => R.start[a] - R.start[b] || ord.indexOf(a) - ord.indexOf(b)), sg = [], cut = ids.length < 4 ? 9 : ids.length < 9 ? 2 : 1, W = 100 / H;
  sg.push(scene('Your choice', { k: 'Your combination', t: ids.map(id => sc(id).name).join(' + '), v: WIDE, side: 'red', pins: ids.map(id => [...sc(id).view.slice(0, 2), sc(id).name, monName(mon(R.start[id]))]), m: -1, html: `<div class="plan">${ids.map(id => { const a = R.solo[id], b = R.start[id], w = cause(id, R); return `<div class="cr"><div class="ct"><b>${esc(sc(id).name)}</b><span>${shortMon(b)}</span></div><div class="tr0">${a !== b ? `<u style="left:${a * W}%" title="On its own ${shortMon(a)}"></u>` : ''}<i class="k1" style="left:${b * W}%;width:${100 - b * W}%"></i></div><p>${a !== b && S.man[id] === undefined ? `${b < a ? 'Earlier' : 'Later'} than on its own (${shortMon(a)}). ` : ''}${w ? `${esc(w.why)}.` : esc(winAt(id, mon(b))?.why || 'You set the month') + '.'}</p></div>`; }).join('')}</div>` }));
  const ev = []; for (const id of ids) { sc(id).phases.forEach((q, k) => ev.push([R.start[id] + PACE[id].ph[k], id, k])); const ro = sc(id).phases[NPH[id] - 1].roles; for (const q of warSteps(id, R.start[id], [ro], 'The war', cut)) ev.push([q.m, id, 'war', q]); } const rank = k => k === 'war' ? 9 : k; ev.sort((a, b) => a[0] - b[0] || rank(a[2]) - rank(b[2]) || ids.indexOf(a[1]) - ids.indexOf(b[1]));
  for (const [n0, [m, id, k, war]] of ev.entries()) {
    const others = [WORLD_TODAY, ...ids.filter(x => x !== id && R.start[x] <= m).map(x => sc(x).phases[phIdx(x, m - R.start[x])].roles)], nm = sc(id).name;
    if (k === 'war') { sg.push({ ...war, ro: [...others, ...war.ro], nm }); continue; }
    const l = chapters(id, [k], cut, () => others, () => `${shortMon(m)}, ${nm}`, () => m, PACE[id].d[k], ids.filter(x => x !== id && R.start[x] <= m)); l[0].k = `${monName(mon(m))}, ${nm}`; const w = k ? null : cause(id, R); if (w) l[0].html = howHTML(w.from, id); if (!k) sg.push({ ...aboutStep(id, l[0].ch, others, Math.max(0, m - (id === 'kashmir' ? .4 : 1)), 1), nm }); if (!k && cut === 9 && HWAR[id]) sg.push({ ...hybStep(id, l[0].ch, others, Math.max(0, m - (id === 'kashmir' ? .4 : 1))), nm }); sg.push(...l.map((q, i) => i ? { ...q, nm } : q)); }
  for (const q of sg) if (q.m > 0) q.m = Math.max(q.m, 0); let run0 = -1; for (const q of sg) run0 = q.m = Math.max(q.m, run0); // wars overlap, but the story never goes back in time
  const roEnd = [WORLD_TODAY, ...ids.map(x => sc(x).phases[NPH[x] - 1].roles)], busy = ids.length - 1, lastId = 'taiwan', fin = Math.max(...ids.map(id => endAt(id, R.start[id]))), Es = ids.map(id => [id, endShares(id, busy).sort((a, b) => b.now - a.now)]), at0 = sg.length + 1;
  sg.push(scene('How it ends', { k: monName(mon(Math.min(47, fin))), t: busy ? 'How these wars end together' : 'How it ends', x: busy ? LESS(busy).replace('this one', 'each of them') + ' That moves the odds of every ending.' : '', v: WIDE, side: 'other', m: fin, pins: ids.map(id => [...sc(id).view.slice(0, 2), sc(id).name, '']), st: Es.map(([, l]) => l[0].t), tour: [], ro: roEnd, html: `<div class="chg">${Es.map(([id, l], i) => `<h3>${esc(sc(id).name)}</h3>${l.map((e, j) => endRow(e, busy, j ? '' : `<button class="go" data-sg="${at0 + i}">See this ending ▶</button>`)).join('')}`).join('')}</div>` }));
  Es.forEach(([id, l]) => sg.push(endStep(id, l[0], fin - endAt(id, 0), roEnd, `The end: ${sc(id).name}`, `${sc(id).name}, most likely ending, about ${n100(l[0].now)} in 100`)));
  const last = [WORLD_TODAY, ...ids.map(x => sc(x).phases[NPH[x] - 1].roles)], up = IDS.filter(id => R.start[id] === undefined).map(id => ({ id, t: sc(id).name, a: R.base.flare(id, H), b: R.now.flare(id, H), w: why(id, H - 1, R)[0] })).filter(x => x.b - x.a >= .02).sort((x, y) => (y.b - y.a) - (x.b - x.a)).slice(0, 5), war = Object.values(mergeRoles(last)).filter(x => x[0] === 'fight').length;
  if (up.length) sg.push(scene('Elsewhere', { k: `Chance that they start by ${monName(mon(H - 1))}`, t: 'What your combination changes', v: [70, 30, 1.8], side: 'red', m: fin + tail(lastId), clean: 1, arrows: up.filter(x => x.w).map(x => link2(x.w.from, x.id)), ro: last, html: up.map((x, i) => change([{ ...x, nx: x.id }], !i) + (x.w ? howHTML(x.w.from, x.id) : '')).join('') }));
  if (ids.some(x => BLOCS[x])) sg.push(blocStep('The blocs', ids, shiftOf(ids), fin + tail(lastId), ids.length > 1 ? 'How these crises redraw the blocs' : 'What it does to the blocs'));
  sg.push(scene('The end', { k: 'Looking back', t: `${war} countries were at war`, x: `How the first crisis could still have been stopped: ${STORY[ids[0]].end.x}`, v: WIDE, ro: last, big: 1, m: fin + tail(lastId), clean: 1, end: 'Finish' })); return { steps: keepLand(sg), chain: ids.map(id => ({ id, start: R.start[id] })), lanes: ids.map(id => laneOf(id, R.start[id])), to: fin + 2 };
}
// who does what: in other languages one sentence, so that it is translated as a whole
const doing = q => lang === 'en' ? `<b>${esc(whoName(q.who))}</b> ${esc(q.act)}` : `<b>${esc(`${whoName(q.who)} ${q.act}`)}</b>`;
const whoName = w => ({ NATO: 'NATO', UN: 'The UN', HOU: 'The Houthi movement', USA: 'The United States', ...GROUPS_N })[w] || name(w);
let storyT = null, storyN = 0; const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, calm = () => reduced && !store.get('motion', false); if (reduced && store.get('motion', false)) document.body.classList.add('motion');
const HUSH = ['ar-*', 'hybrid', 'sea-cont', 'chokes', 'fleets', 'disp', 'disp-line', 'disp-pt', 'disp-label', 'claims', 'geo-names', 'ports', 'bases', 'resources', 'strategic', 'units', 'airfields', 'rt-*', 'front-arrows', 'river-names', 'cities', 'capitals', 'sea-eez', 'sea-agreed', 'sea-unset', 'dash', 'regions', 'ctl', 'ctl-line', 'tw-*', 'af-*', 'nt-*', 'conf-*', 'events', 'events-n', 'elect', 'd-place'];
// ---- the time strip of a story: the date runs, the crises fill their lanes and the marker moves with them
const dateOf = m => m < 0 ? 'Today' : monName(mon(Math.floor(m + .001)));
function since(q) { const l = S.story.lanes, m = q.m, a = l.length ? Math.min(...l.map(x => x.start)) : null; if (q.back) return 'Back to the moment before it starts'; if (a === null || a < 0 && m < 0) return 'Where we stand'; if (m < a) { const d = Math.round(a - Math.max(-1, m)); return `${d} month${d === 1 ? '' : 's'} before ${S.story.chain.length ? 'it starts' : 'the next likely step'}`; } const d = Math.floor(m - a + .001); const w = Math.floor((m - a) * 4.35 + .01), dd = Math.floor((m - a) * 30.4 + .01) + 1; return m - a < .5 ? `Day ${dd}` : d < 2 ? `Week ${w + 1}` : `${d} month${d === 1 ? '' : 's'} in, ${l.filter(x => x.start <= m + .01).length > 1 ? `${l.filter(x => x.start <= m + .01).length} crises at once` : 'and counting'}`; }
function timeBuild() {
  const s = S.story, L = s.lanes, end = L.length && !s.to ? Math.max(...L.map(l => l.end)) + .2 : Math.max(s.to || 0, 11, ...L.map(l => l.end)) + 1; s.t1 = end; const a0 = L.length ? Math.min(...L.map(l => l.start)) : 0, cut = a0 > 5 && (s.to || 0) < 13 + a0 ? 15 : Math.min(L.length && !s.to ? 22 : 100, (a0 + 1) / (end + 1) * 100), X = m => (m <= a0 ? (m + 1) / (a0 + 1) * cut : cut + (m - a0) / (end - a0) * (100 - cut)).toFixed(2), yr = []; for (let y = 0; y * 12 < end; y++) if (X(y * 12) < 93 && (!yr.length || X(y * 12) - X(y * 12 - 12) > 9)) yr.push(`<i style="left:${X(y * 12)}%">${2027 + y}</i>`); if (end - a0 < 9 && a0 > 1) { yr.length = 0; for (let m = Math.ceil(a0); m <= end && m < 48; m++) if (X(m) < 95) yr.push(`<i style="left:${X(m)}%">${shortMon(m).slice(0, 3)}${m === Math.ceil(a0) ? shortMon(m).slice(3) : ''}</i>`); }
  $('stl').innerHTML = `<div class="sd"><b id="sdate"></b><span id="ssince"></span></div><div class="sl ${L.length > 5 ? 'many' : ''}"><div class="sn">${L.map(l => `<span>${esc(sc(l.id).name)}</span>`).join('')}</div><div class="st"><div class="lanes">${L.map(l => `<div>${l.segs.map(([a, t, c, k], n) => { const b = l.segs[n + 1]?.[0] ?? l.end, g = s.steps.findIndex(q => q.ph === `${l.id}:${k}`); return `<button class="ph${c}" ${g < 0 ? 'disabled' : `data-sg="${g}"`} style="left:${X(a)}%;width:${(X(Math.min(b, end)) - X(a)).toFixed(2)}%" title="${esc(t)}, ${dateOf(a)}"><span>${esc(t)}</span></button>`; }).join('')}</div>`).join('') || '<div></div>'}</div><div class="fut" id="sfut"></div><div class="now" id="snow"></div><div class="yr">${yr.join('')}</div></div></div>`; $('stl').hidden = false; s.X = X;
}
let clock = 0;
function timeTo(q, from, dur) { // the date counts through the months while the camera flies
  const s = S.story, t0 = performance.now(), run = ++clock, set = m => { const x = s.X(Math.min(s.t1, m)), d = dateOf(m); $('snow').style.left = x + '%'; $('sfut').style.left = x + '%'; if ($('sdate').textContent !== d) { $('sdate').textContent = d; const b = $('sbig'); if (b) b.textContent = d; } };
  $('ssince').textContent = since(q); const f = now => { if (run !== clock || !S.story) return; const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; set(from + (q.m - from) * e); if (k < 1) requestAnimationFrame(f); }; f(t0);
}
function storyGo(steps, o = {}) { simStop(); close(); M.closePopup(); S.story = { steps, i: 0, auto: !small() || (o.auto ?? S.story?.auto ?? false), ready: false, chain: o.chain || [], told: o.told, lanes: o.lanes || [], to: o.to, tm: S.story?.tm ?? -1, chs: [...new Set(steps.map(s => s.ch))] }; document.body.classList.add('story-on'); $('layers').hidden = true; M.map.resize(); M.conflicts([]); M.hush(HUSH, true); M.detail(); timeBuild(); storyTo(0); }
function storyEnd() { clearTimeout(storyT); storyN++; S.story = null; M.stage(null); document.body.classList.remove('story-on'); $('story').hidden = true; $('stl').hidden = true; clock++; M.map.resize(); M.hush(HUSH, false); for (const l of LAYERS) setLayer(l[0], LAYER[l[0]]); list(); axes(); paint(); vis(); if (S.scen) { const [x, y, z] = S.scen.view; M.fly([x, y], small() ? z - 1 : z); } else worldView(); }
function storyTo(i) { // 1. clear, 2. fly, 3. show
  const s = S.story, q = s.steps[i], from = s.steps[s.i], run = ++storyN; clearTimeout(storyT); s.i = i; s.ready = false; s.staged = false; M.stage(null); paint();
  const el = $('story'), pic = q.who && q.pins[0]?.[2]; el.hidden = false; el.className = 'fly'; el.innerHTML = `<div class="sfly"><em id="sbig">${dateOf(s.tm)}</em><p>${esc(i && q.ch === from.ch ? q.who ? `${whoName(q.who)} ${q.act}` : q.k || '' : q.ch)}</p><b>${esc(q.big || !pic ? q.t : pic)}</b></div>${s.auto && i < s.steps.length - 1 ? '<div class="skip"><button data-st="stop">■ Stop</button><button data-st="skip">Skip ▶▶</button></div>' : ''}`;
  const c = M.map.getCenter(), to = storyCam(q), n = ml => [ml.lng ?? ml[0], ml.lat ?? ml[1]], [x, y] = n(to.center), far = Math.hypot(c.lng - x, c.lat - y) > 22, dur = calm() ? 0 : i ? far ? 2900 : 1800 : 1300;
  M.show(NEAR, !!q.who); M.fly([x, y], to.zoom, { duration: dur }); timeTo(q, s.tm, dur); s.tm = q.m; storyT = setTimeout(() => run === storyN && storyScene(run), dur + 80);
}
const NEAR = ['rt-oil', 'rt-gas', 'rt-rail', 'cities', 'capitals', 'river-names']; // real pipelines, railways and towns, shown in the close steps only
const MOOD = [[/captured|occupied|annexed|reached|rebel area/i, 'm-tk'], [/burning|fire|destroyed|fighting|launch/i, 'm-fi'], [/closed|cut|blocked|lost|collapse|besieged|encircled|stops|shut|empty|mined|without|waits/i, 'm-cl'], [/holds|open|reinforced|supply|corridor|loads|retaken|free|secured|flows/i, 'm-ok']], mood = t => MOOD.find(x => x[0].test(t))?.[1] || 'm-nt';
const closeZ = q => Math.max(6.9, Math.min(10.6, q.v[2] + 2.2));
// the scene plays on the map first: the whole picture, then the camera goes to the places, then the text
function storyScene(run) {
  const s = S.story, q = s.steps[s.i], tour = calm() ? [] : (q.tour || []).filter(i => q.pins[i]), wide = q.arrows.length || q.zone || q.land?.length ? 2700 : q.pins.length ? 1600 : 500, one = 3100; s.staged = true;
  const when = q.pins.map((_, i) => { const k = tour.indexOf(i); return ((k < 0 ? wide + tour.length * one * .5 : wide + k * one + 1300) / 1000).toFixed(1); });
  M.stage({ pins: q.pins, arrows: q.arrows, zone: q.zone, side: q.side, still: calm(), ring: q.ring, extra: q.extra || [], flows: q.flows, land: q.land, land0: q.land0, st: q.st, cls: q.st?.map(mood), when, z0: storyCam(q).zoom, free: small() ? 0 : Math.min(448, innerWidth * .38 + 18) });
  const el = $('story'); el.className = 'scene'; el.innerHTML = `<div class="scap"><div>${q.nm ? `<p class="sk">${esc(q.nm)}</p>` : ''}${q.who ? `<p class="who ${q.side}"><span class="fl">${flag(q.who) || '●'}</span>${doing(q)}</p>` : `<p class="sk">${esc(q.k || '')}</p>`}<b id="scapt">${esc(q.t)}</b><small id="scapn">${esc(q.force || '')}</small></div>${s.auto ? `<button data-st="stop">■ Stop</button>${s.i < s.steps.length - 1 ? '<button data-st="skip">Skip ▶▶</button>' : ''}` : '<button data-st="text">Read the text ▶</button>'}</div>`;
  if (calm()) return storyShow(); const go = (ms, f) => { storyT = setTimeout(() => run === storyN && f(), ms); };
  const visit = k => { if (k >= tour.length) { const t = storyCam(q); if (tour.length) M.map.flyTo({ ...t, duration: 1200, essential: true }); return go(tour.length ? 1250 : 10, storyShow); } const p = q.pins[tour[k]], h = $('map').clientHeight; M.map.flyTo({ center: [p[0], p[1]], zoom: closeZ(q), offset: [0, small() ? -h * .08 : -30], duration: 1250, essential: true }); if ($('scapt')) { $('scapt').textContent = p[2]; $('scapn').textContent = [p[3], q.st?.[tour[k]]].filter(Boolean).join('. ') + '.'; } go(one, () => visit(k + 1)); };
  go(wide, () => visit(0));
}
function storyCam(q) { const h = $('map').clientHeight, sm = small(), pts = [...q.pins.map(p => [p[0], p[1]]), ...q.arrows.map(a => a.c[a.c.length - 1])]; if (q.zone) { const [x, y, w, hh] = q.zone, dx = w / 111 / Math.cos(y * Math.PI / 180), dy = hh / 111; pts.push([x - dx, y - dy], [x + dx, y + dy]); }
  return M.view(q.v, pts, sm ? { left: 34, right: 90, top: 46, bottom: h * .52 + 30, ...(sm ? { top: 118 } : {}) } : { left: Math.min(448, innerWidth * .38 + 18) + 50, right: 170, top: 60, bottom: 100 + 20 * Math.min(4, S.story.lanes.length) }); }
function storyShow() {
  const s = S.story; if (!s || s.ready) return; s.ready = true; clearTimeout(storyT); const q = s.steps[s.i], n = s.steps.length, el = $('story');
  el.className = 'show'; el.innerHTML = `<article class="scard ${q.big ? 'big' : ''} ${q.html ? 'data' : ''}"><nav class="sch" aria-label="Chapters">${s.chs.map(c => `<button data-sch="${esc(c)}" class="${c === q.ch ? 'on' : s.steps.findIndex(x => x.ch === c) < s.i ? 'd' : ''}" title="${esc(c)}"><span>${esc(c)}</span></button>`).join('')}</nav>
    ${s.told && s.chain.length > 1 ? `<p class="crumb">${s.chain.map((x, j) => j < s.chain.length - 1 ? `<button data-cr="${j}">${esc(sc(x.id).name)}</button>` : `<b>${esc(sc(x.id).name)}</b>`).join('<i>▸</i>')}</p>` : ''}
    <div class="sbody">${q.nm ? `<p class="sk">${esc(q.nm)}</p>` : ''}${q.who ? `<p class="who ${q.side}"><span class="fl">${flag(q.who) || '●'}</span>${doing(q)}</p>` : `<p class="sk">${esc(q.k || '')}</p>`}<h2>${esc(q.t)}</h2>${q.x ? `<p class="sx">${esc(q.x)}</p>` : ''}${q.y?.length ? `<div class="wnb"><h3>Why now${q.m >= 0 ? `, in ${monName(mon(Math.min(47, Math.floor(q.m))))}` : ''}</h3>${q.y.map(t => `<p>${esc(inSeason(t, q.m))}</p>`).join('')}</div>` : ''}${q.html || ''}${q.go ? `<button class="go" data-nx="${q.go}">Tell this one ▶</button>` : ''}
    ${q.eco ? `<div class="eco"><h3>Supply and economy</h3><p>${esc(q.eco)}</p>${q.flows ? `<p class="fls">${q.flows.map(f => `<span class="${f[2] ? 'cutx' : ''}"><i class="f-${f[0]}"></i>${esc(f[3])}${f[2] ? ', cut' : ''}</span>`).join('')}</p>` : ''}</div>` : ''}${q.force ? `<div class="eco"><h3>Who takes part</h3><p>${esc(q.force)}.</p></div>` : ''}
    ${q.who && q.pins.length ? `<ol class="pl">${q.pins.map((p, i) => `<li><button data-pl="${i}"><b>${esc(p[2])}</b>${p[3] ? ` ${esc(p[3])}` : ''}${q.st?.[i] ? `<em class="${mood(q.st[i])}">${esc(q.st[i])}</em>` : ''}</button></li>`).join('')}</ol>` : ''}${reduced && !store.get('motion', false) ? '<button class="go" data-st="motion">This device asks for less motion. Play the scenes anyway ▶</button>' : ''}</div>
    <footer><button data-st="prev" ${s.i ? '' : 'disabled'} aria-label="Back">◀</button>${q.end ? `<button class="pri" data-st="end">${q.end}</button>` : s.auto ? '<button class="pri" data-st="stop">■ Stop</button><button data-st="skip">Skip ▶▶</button>' : '<button class="pri" data-st="play">▶ Play on</button><button data-st="next" aria-label="Next step">▶</button>'}<span>${s.i + 1} / ${n}</span><button data-st="end" aria-label="End the story">✕</button></footer><i class="bar1" style="width:${(s.i + 1) / n * 100}%"></i></article>`;
  el.querySelector('.sch .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (s.auto) { if (q.end) s.auto = false; else storyT = setTimeout(storyNext, 2600 + el.querySelector('.sbody').textContent.length * 46); }
}
function storyNext() { const s = S.story; if (!s.ready) { storyN++; clearTimeout(storyT); M.map.stop(); const t = storyCam(s.steps[s.i]); M.map.jumpTo(t); timeTo(s.steps[s.i], s.steps[s.i].m, 0); if (!s.staged) storyScene(storyN); clearTimeout(storyT); return storyShow(); } if (s.i < s.steps.length - 1) storyTo(s.i + 1); }
function storyAct(k) { const s = S.story; if (k === 'next' || k === 'text') return storyNext(); if (k === 'motion') { store.set('motion', true); document.body.classList.add('motion'); return storyTo(s.i); } if (k === 'skip') { if (s.i < s.steps.length - 1) storyTo(s.i + 1); return; } if (k === 'prev') return storyTo(s.i - 1); if (k === 'end') return storyEnd(); if (k === 'stop') { s.auto = false; if (!s.ready) return storyNext(); s.ready = false; storyShow(); } if (k === 'play') { s.auto = true; storyTo(Math.min(s.i + 1, s.steps.length - 1)); } }

const list = () => { const el = $('list'), y = el.dataset.tab === S.tab ? el.scrollTop : 0; el.innerHTML = VIEW[S.tab](); el.dataset.tab = S.tab; el.scrollTop = y; timebar(); };

// ---------------------------------------------------------------- right panel
function open(html, sel) { S.sel = sel; if (S.zone && !(sel.t === 'country' && (SOV[sel.id] || sel.id) === S.zone.base)) { S.zone = null; M.zones(null); legend(S.tab !== 'resources' && !roles() && !LAYER.colours); } $('detail').innerHTML = html; $('detail').scrollTop = 0; $('right').hidden = false; document.body.classList.add('has-right'); sheet(); }
function close() { S.sel = null; S.zone = null; M.zones(null); S.what = null; $('right').hidden = true; document.body.classList.remove('has-right'); M.select(''); paint(); }
function scale(s) { return `<div class="big"><div class="scale big7">${BANDS.map(b => `<span style="background:${b.fill}"></span>`).join('')}<i style="left:${pos(s)}%"></i></div><div class="ends"><span>Core Red</span><span>Neutral</span><span>Core Blue</span></div></div>`; }
const EDGE = [-100, -54, -24, -9, 10, 25, 55, 100];
const pos = s => { let i = 0; while (i < 6 && s >= EDGE[i + 1]) i++; return (i + (s - EDGE[i]) / (EDGE[i + 1] - EDGE[i])) / 7 * 100; };
function chart(points, { w = 320, h = 92, min, max, fmtY = x => x, zero, label }) {
  const X = i => 4 + i / (points.length - 1) * (w - 8), Y = v => 10 + (max - v) / (max - min) * (h - 26), d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''), e = points[points.length - 1];
  const yrs = []; points.forEach((p, i) => { if (p[0].slice(5, 7) === '01') yrs.push([X(i), p[0].slice(0, 4)]); });
  return `<div class="chart" data-pts='${esc(JSON.stringify(points.map(p => [p[0], fmtY(p[1])])))}'><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${zero !== undefined ? `<line x1="0" x2="${w}" y1="${Y(zero)}" y2="${Y(zero)}" class="gr"/>` : ''}${yrs.map(([x, y]) => `<line x1="${x}" x2="${x}" y1="6" y2="${h - 14}" class="gr"/><text x="${x + 3}" y="${h - 3}">${y}</text>`).join('')}<path d="${d}"/><circle cx="${X(points.length - 1)}" cy="${Y(e[1])}" r="4"/><line class="cur" y1="6" y2="${h - 14}" hidden/></svg><output></output></div>`;
}
const monthsList = (() => { const a = []; for (let y = 2022, m = 1; ;) { const d = `${y}-${String(m).padStart(2, '0')}-01`; if (d > TODAY) break; a.push(d); if (++m > 12) { m = 1; y++; } } a.push(TODAY); return a; })();
const poll = p => { const mx = p.max || Math.max(...p.v.map(x => x[1])) * 1.15; return `<p class="note">${esc(p.by)}</p><div class="polls">${p.v.map(([n, v]) => `<div><span>${esc(n)}</span><i><b style="width:${v / mx * 100}%"></b></i><em>${v}${p.unit ?? ' %'}</em></div>`).join('')}</div>`; };
// ---- election calendar of every country
const HEAD = { l: 'Parliament', p: 'President' };
const calKey = d => d.length === 4 ? d + '-12-31' : d.length === 7 ? d + '-31' : d;
const calFmt = d => d.length === 10 ? fmt(d) : d.length === 7 ? `${MN[+d.slice(5) - 1].slice(0, 3)} ${d.slice(0, 4)}` : d;
const calNext = id => { // next national vote on or after the shown date; an exact date from the detailed list wins
  const e = calendar.c[id], out = []; if (e) for (const k of ['l', 'p']) if (e[k]?.next && calKey(e[k].next[0]) >= S.date) out.push([e[k].next[0], k]);
  for (const x of ELECTIONS) if (x.iso === id && x.d >= S.date) out.push([x.by ? x.d.slice(0, 7) : x.d, 'x', x]);
  return out.sort((a, b) => calKey(a[0]).localeCompare(calKey(b[0])) || (b[1] === 'x') - (a[1] === 'x'))[0]; };
const monthsTo = d => (Date.parse(calKey(d).replace(/-31$/, '-28')) - Date.parse(S.date)) / DAY / 30.4;
const ECOL = [[3, '#c2410c', 'within 3 months'], [6, '#ea8a2f', '6 months'], [12, '#f3c35b', '1 year'], [24, '#a9cbb8', '2 years'], [999, '#d5dedb', 'later']], elCol = id => { const n = calNext(id); return n ? ECOL.find(x => monthsTo(n[0]) <= x[0])[1] : calendar.c[id] ? '#8f98a0' : '#efeee8'; };
const elType = n => n[1] === 'x' ? n[2].t : n[1] === 'l' ? 'Parliamentary election' : 'Presidential election';
function calBlock(id) {
  const e = calendar.c[id]; if (!e) return `<p class="note">${SOV[id] ? `No separate national vote on this list. It follows the politics of ${esc(name(SOV[id]))}.` : 'No national election on record.'}</p>`;
  const ln = x => x ? (x[1] ? `<a href="https://en.wikipedia.org/wiki/${esc(x[1])}" target="_blank" rel="noopener">${calFmt(x[0])}</a>` : calFmt(x[0])) : 'not set';
  const exact = n => { const x = n?.[1] && ELECTIONS.find(q => q.iso === id && !q.by && q.src[1].endsWith('/' + n[1])); return x ? [x.d, n[1]] : n; }; // the detailed list knows the exact day
  return `${e.l || e.p ? `<table class="cal"><tr><th></th><th>Last vote</th><th>Next vote</th><th>Term</th></tr>${['p', 'l'].filter(k => e[k]).map(k => `<tr><th>${HEAD[k]}</th><td>${ln(e[k].last)}</td><td>${ln(exact(e[k].next))}</td><td>${e[k].term ? e[k].term + (e[k].term === '1' ? ' year' : ' years') : ''}</td></tr>`).join('')}</table>` : ''}${e.gov ? `<p><b>In power:</b> ${esc(e.gov)}</p>` : ''}${e.note ? `<p><b>Conditions:</b> ${esc(e.note)}</p>` : ''}<p class="note">${link(['List of next general elections', calendar.src])}, updated ${fmt(calendar.updated)}</p>`;
}
function elBlock(e) {
  return `<p><b>${esc(e.t)}</b>, ${e.by ? esc(e.by) : fmt(e.d)}${e.d2 ? ` and ${fmt(e.d2)}` : ''}. ${esc(e.now)}</p>${e.cand ? `<dl>${e.cand.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>` : ''}${e.polls ? poll(e.polls) : ''}${e.run ? `<p class="note">${esc(e.run.by)}</p><div class="run">${e.run.v.map(x => `<div><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join('')}</div>` : ''}
    ${e.how ? `<p class="note">${esc(e.how)}</p>` : ''}<p>${esc(e.impact)}</p>${e.whatIf.length ? `<h4>What a result would change</h4>${e.whatIf.map((w, i) => `<button class="what ${S.what?.e === ELECTIONS.indexOf(e) && S.what.i === i ? 'on' : ''}" data-what="${ELECTIONS.indexOf(e)}:${i}"><span><b>${esc(w[0])}</b><small>${esc(w[2])}</small></span><em class="${w[1] > 0 ? 'bl' : w[1] < 0 ? 'rd' : ''}">${signed(w[1])}</em></button>`).join('')}<p class="note">Points are an editorial estimate. Click to preview the colour on the map.</p>` : ''}${VOTES.filter(v => mlReady && voteEl(v) === e).map(voteBlock).join('')}${link(e.src)}`;
}
const chips = l => `<span class="chips">${l.map(i => `<button data-iso="${i}">${flag(i)} ${esc(name(i))}</button>`).join('')}</span>`;
function indexBlock(id, ix) {
  const v = indexValue(id, ix, S.date), base = ix.items.filter(i => !i[0] || i[0] <= S.date).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return `<section><h3>${esc(ix.name)}</h3><div class="gauge"><b id="gv-${ix.id}">${v}</b><div><input type="range" min="0" max="100" value="${v}" data-ix="${id}:${ix.id}" aria-label="${esc(ix.name)}"><div class="ends"><span>${esc(ix.low)}</span><span>${esc(ix.high)}</span></div></div></div>
    <p class="note" id="ge-${ix.id}">${ixNote(ix, v)}</p>${base.map(i => `<div class="fac ix"><em class="${i[1] > 0 ? 'rd' : 'bl'}">${i[1] > 0 ? '+' : '−'}${Math.abs(i[1])}</em><p>${esc(i[2])}${i[0] ? ` <small>since ${fmt(i[0])}</small>` : ''} ${i[3] ? link(i[3]) : ''}</p></div>`).join('')}
    ${ix.est ? `<h4>What forecasters say</h4><div class="run">${ix.est.map(e => `<div><span><a class="src" href="${url(e[2])}" target="_blank" rel="noopener">${esc(e[0])}</a></span><b>${esc(e[1])}</b></div>`).join('')}</div><p class="note">The index measures pressure and readiness. It is not a probability.</p>` : ''}</section>`;
}
const ixNote = (ix, v) => `Moves China’s alignment by ${signed(Math.round(v * ix.w))} points. Drag to test your own view.`;
function statusBlock(id) {
  const e = DEFACTO[id]; if (!e) return '';
  return `<section><h3>Status</h3><p>${esc(e.note)}</p><dl><dt>Recognition</dt><dd>${esc(e.rec)}</dd><dt>${+e.since < 2000 || +e.since > 1900 ? 'Exists since' : ''}</dt><dd>${esc(e.since)}</dd>${e.cap ? `<dt>Seat of government</dt><dd>${esc(e.cap)}</dd>` : ''}${e.pop ? `<dt>Population</dt><dd>${esc(e.pop)}</dd>` : ''}</dl><p>Claimed by ${chips(e.claim)}</p>${e.ctrl.filter(x => x !== id).length ? `<p>Troops or decisive influence ${chips(e.ctrl.filter(x => x !== id))}</p>` : ''}<h4>What to watch</h4><p>${esc(e.watch)}</p>${e.src ? link(e.src) : ''}</section>`;
}
function territory(n, fly) {
  const id = TERR_ID[n]; if (id) return country(id, fly); const t = TERR[n], f = disputes.features.find(x => x.properties.name === n); if (!t) return;
  const near = TOP.filter(e => f && Math.hypot(e.c[0] - f.properties.c[0], e.c[1] - f.properties.c[1]) < 4).slice(0, 5);
  open(`<h2>${esc(n)}</h2><p class="note">Disputed territory${f ? `. ${esc(f.properties.note)}` : ''}</p><p>${esc(t.why)}</p><section><h3>Held by</h3>${chips(t.ctrl)}<h3>Claimed by</h3>${chips(t.claim)}</section>${t.conf ? `<section><h3>Related conflict</h3><button class="row slim" data-conf="${t.conf}"><span class="grow"><b>${esc(CONFLICTS.find(c => c.id === t.conf).name)}</b></span></button></section>` : ''}
    <section><h3>How the holders and claimants are aligned</h3>${[...new Set([...t.ctrl, ...t.claim])].map(i => { const s = ownScore(i); return `<button class="row slim" data-iso="${i}"><span class="fl">${flag(i)}</span><span class="grow">${esc(name(i))}<small>${bandOf(s).name}</small></span><i class="sw" style="background:${bandOf(s).fill}"></i><b>${signed(s)}</b></button>`; }).join('')}</section>${near.length ? `<section><h3>Recent events nearby</h3>${near.map(e => `<div class="mini"><img src="${ic(e.k, e.side)}" alt="" width="18" height="18"><p>${esc(title(e))} <small>${fmt(e.d)}</small> ${link([e.s, e.u])}</p></div>`).join('')}</section>` : ''}`, { t: 'territory', id: n });
  M.select(''); if (fly && f) M.fly(f.properties.c, f.properties.small ? 7 : 5.4);
}
async function country(id, fly = true) {
  const c = C(id); if (!c) return; const base = SOV[id] || id, s = ownScore(id), b = bandOf(s), t = trend(id, S.date), F = factors(id, S.date), nb = nextBands(s);
  const col = (sgn, h) => { const l = F.filter(f => Math.sign(f.v) === sgn).sort((a, z) => Math.abs(z.v) - Math.abs(a.v)); return `<div class="pull ${sgn > 0 ? 'b' : 'r'}"><h4>${h} <b>${signed(l.reduce((q, f) => q + f.v, 0))}</b></h4>${l.map(f => `<div class="fac"><i><b style="width:${Math.min(100, Math.abs(f.v) / 62 * 100)}%"></b></i><p>${f.index ? `<b>${esc(f.t)}</b>, ${esc(f.sub)}` : f.pact ? `<button class="lk" data-pi="${f.pact}">${esc(f.t)}</button>, ${esc(f.sub.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()))}` : esc(f.t)}${f.from && f.from > '2022-01-01' && f.type !== 'indicator' ? ` <small>since ${fmt(f.from)}</small>` : ''} ${f.src?.[1] ? link(f.src) : ''}</p><em>${signed(f.v)}</em></div>`).join('') || '<p class="empty">Nothing recorded.</p>'}</div>`; };
  const els = ELECTIONS.filter(e => e.iso === base), pacts = PACTS.filter(p => inPact(p, base, S.date)), local = [...BASES.filter(x => x.iso === id).map(x => ['bases', x]), ...PORTS.filter(x => x.iso === id).map(x => ['ports', x]), ...STRATEGIC.filter(x => x.iso === id).map(x => ['strategic', x])];
  const ev = (await eventsBetween(plus(S.date, -30), S.date)).filter(e => e.iso.includes(id)), top = TOP.filter(e => e.iso.includes(id) && e.d <= S.date), news = feed.items.filter(x => x.i === id).slice(0, 5);
  const rec = [...top.map(e => ({ ...e })), ...ev.filter(e => e.k !== 'other' && !top.some(z => z.d === e.d && z.k === e.k))].sort((x, y) => y.d.localeCompare(x.d)).slice(0, 14), conf = CONFLICTS.filter(x => x.iso.includes(id) || SIDE_GROUP[x.id] && Object.values(SIDE_GROUP[x.id]).includes('>' + id));
  const pts = monthsList.map(d => [d, score(id, d)]);
  open(`<div class="ctry"><span class="fl">${flag(id)}</span><div><h2>${esc(c.n)}</h2><p class="note">${SOV[id] ? `Territory of ${esc(name(SOV[id]))}. ` : ''}${esc(c.r || '')}</p></div></div>${DEFACTO[id] ? conf.slice(0, 2).map(x => `<button class="row slim cfl" data-conf="${x.id}"><span class="grow"><small>Part of the conflict</small><b>${esc(x.name)}</b></span></button>`).join('') : ''}
    ${DISPUTED[id] ? `<p>${esc(DISPUTED[id])}. This map assigns it to neither side.</p>` : `
    <div class="verdict"><span class="badge" style="background:${b.fill};color:${['leanred', 'leanblue', 'neutral', 'lightblue'].includes(b.id) ? '#13202b' : '#fff'}">${b.name}</span><b>${signed(s)}</b><span class="note">${t ? `${t > 0 ? 'Moved towards blue' : 'Moved towards red'} by ${Math.abs(t)} in 12 months` : 'No shift in 12 months'}</span></div>
    ${scale(s)}<p class="note">${[nb.up && `${nb.up.by} points from ${nb.up.band.name}`, nb.down && `${nb.down.by} points from ${nb.down.band.name}`].filter(Boolean).join(', ')}. ${esc(b.text)}.${S.own[base] !== undefined ? ' Your own assessment is applied.' : ''}</p>
    <section><h3>What pulls it to each side</h3>${col(1, 'Towards blue')}${col(-1, 'Towards red')}</section>
    <section><h3>Alignment since 2022</h3>${chart(pts, { min: -100, max: 100, zero: 0, label: `Alignment score of ${c.n} since 2022`, fmtY: signed })}</section>`}
    <section id="clm">${claimsHTML(base, id)}</section>
    ${statusBlock(id)}${(INDEX[id] || []).map(ix => indexBlock(id, ix)).join('')}${id === 'TWN' ? indexBlock('CHN', INDEX.CHN[1]) : ''}
    <section id="mnr">${mineralsHTML(id)}</section>
    <section><h3>${els.length ? 'Elections and what could change' : 'Elections'}</h3>${els.map(elBlock).join('')}${els.length ? '<h4>Election calendar</h4>' : ''}${calBlock(id)}</section>
    <section><h3>Government and military</h3>${c.l?.length ? `<dl>${c.l.map(x => { const i = x.indexOf(': '); return `<dt>${esc(x.slice(0, i))}</dt><dd>${esc(x.slice(i + 2))}</dd>`; }).join('')}</dl>` : ''}${c.m || c.nw ? `<dl>${c.m ? `<dt>Military spending 2025</dt><dd>${c.m[0]} bn USD, ${c.m[1]} % of GDP</dd>` : ''}${c.nw ? `<dt>Nuclear warheads</dt><dd>about ${c.nw.toLocaleString('en-GB')}</dd>` : ''}</dl>` : ''}
    ${pacts.length ? `<p class="chips">${pacts.map(p => `<button data-pi="${p.id}">${esc(p.name)}</button>`).join('')}</p>` : '<p class="note">No military or political alliance tracked on this map.</p>'}</section>
    ${conf.length ? `<section><h3>Conflicts</h3>${conf.map(x => `<button class="row slim" data-conf="${x.id}"><span class="grow">${esc(x.name)}</span><span class="lvl">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= x.level ? 'f' : ''}"></i>`).join('')}</span></button>`).join('')}</section>` : ''}
    <section><h3>Recent events</h3>${rec.map(e => `<div class="mini"><img src="${ic(e.k, e.side)}" alt="" width="18" height="18"><p>${esc(title(e))}${toll(e) ? `, ${toll(e)}` : ''} <small>${fmt(e.d)}</small> ${link([e.s, e.u])}</p></div>`).join('') || '<p class="empty">No event in the last 30 days.</p>'}${news.length ? `<h4>Headlines</h4>${news.map(n => `<div class="mini"><p><a href="${url(n.u)}" target="_blank" rel="noopener">${esc(n.x)}</a> <small>${esc(n.s)}</small></p></div>`).join('')}` : ''}</section>
    ${hybOf(id).length ? `<section><h3>Hybrid attacks</h3>${hybOf(id).slice(0, 6).map(hybRow).join('')}</section>` : ''}
    ${local.length ? `<section><h3>Strategic places</h3>${local.map(([k, x]) => `<button class="row slim" data-go="${k}:${(k === 'bases' ? BASES : k === 'ports' ? PORTS : STRATEGIC).indexOf(x)}"><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.note)}</small></span></button>`).join('')}</section>` : ''}
    ${DISPUTED[id] ? '' : `<section><h3>Your own assessment</h3><label class="own"><span>Red</span><input type="range" id="own" min="-100" max="100" value="${s}" aria-label="Your own score"><span>Blue</span><output>${signed(s)}</output></label><button class="lk" data-act="ownreset">Back to the calculated score</button></section>`}`, { t: 'country', id });
  M.select(id); showClaims(base, id); if (fly) M.fly(c.c, small() ? (c.k <= 2 ? 1.6 : c.k <= 5 ? 3.2 : 5) : c.k <= 2 ? 2.1 : c.k <= 3 ? 3.4 : c.k <= 5 ? 4.6 : ({ RSF: 4.6, LNA: 4.4, HOU: 5.6, ESH: 4.8, SLD: 5.6 })[id] || (c.k === 8 ? 7 : 6), small() ? { offset: [0, -innerHeight * .24] } : {});
}
function pactInfo(id) {
  const p = PACTS.find(x => x.id === id), d = PINFO[id]; if (!p) return; const from = S.sel?.t === 'country' ? S.sel.id : S.sel?.t === 'pact' ? S.sel.from : null;
  const m = p.members.filter(i => inPact(p, i, S.date)).sort((a, b) => name(a).localeCompare(name(b))), late = m.filter(i => p.joined?.[i]).sort((a, b) => p.joined[a].localeCompare(p.joined[b])), left = Object.entries(p.left || {}).filter(x => x[1] <= S.date), sp = Object.entries(p.weights || {}).filter(x => x[1] !== p.w);
  const sh = PACTS.filter(q => q.id !== id).map(q => [q, m.filter(i => inPact(q, i, S.date))]).filter(x => x[1].length).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
  open(`<div class="ctry"><i class="pbig" style="background:${PCOL[id]}"></i><div><h2>${esc(p.name)}</h2><p class="note">${esc(p.kind)}, since ${p.since}, ${m.length} members</p></div></div>${from ? `<button class="lk" data-iso="${from}">Back to ${esc(name(from))}</button>` : ''}
    <p>${esc(p.text)}</p><div class="btns"><button class="pri" data-pact="${id}">Show on the map</button>${S.pacts.length && S.tab === 'alliances' && !S.pacts.includes(id) ? `<button data-padd="${id}">Add to the selection</button>` : ''}</div>
    ${d ? `<section><h3>How binding it is</h3><div class="bind">${[1, 2, 3].map(i => `<span class="${i <= d.bind ? 'f' : ''}">${BIND[i]}</span>`).join('')}</div><p><b>What it commits members to.</b> ${esc(d.duty)}</p><p><b>Where it ends.</b> ${esc(d.limit)}</p></section>
    <section><h3>Now</h3><p>${esc(d.now)}</p><dl>${d.facts.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>${d.sc.length ? `<p>Scenarios where it matters: ${d.sc.map(k => `<button class="lk" data-sc="${k}">${esc(sc(k).name)}</button>`).join(', ')}</p>` : ''}</section>` : ''}
    <section><h3>Members</h3><p class="chips">${m.map(i => `<button data-iso="${i}"><i class="sw" style="background:${bandOf(ownScore(i)).fill}"></i> ${flag(i)} ${esc(name(i))}</button>`).join('')}</p>${late.length ? `<p class="note">Joined later: ${late.map(i => `${esc(name(i))} ${fmt(p.joined[i])}`).join(', ')}</p>` : ''}${left.length ? `<p class="note">No longer active: ${left.map(x => `${esc(name(x[0]))} since ${fmt(x[1])}`).join(', ')}</p>` : ''}</section>
    ${sh.length ? `<section><h3>Members it shares with other treaties</h3>${sh.map(([q, l]) => `<button class="row slim" data-pi="${q.id}"><i class="sw" style="background:${PCOL[q.id]}"></i><span class="grow">${esc(q.name)}<small>${l.length > 6 ? `${l.slice(0, 5).map(name).map(esc).join(', ')} and ${l.length - 5} more` : l.map(name).map(esc).join(', ')}</small></span><span class="num">${l.length}</span></button>`).join('')}</section>` : ''}
    <section><h3>Effect on the alignment score</h3><p>${p.w ? `${signed(p.w)} points for a member${sp.length ? `, except ${sp.map(x => `${esc(name(x[0]))} ${signed(x[1])}`).join(', ')}` : ''}.` : 'None. It stands outside the two poles.'}</p>${d ? link(d.src) : ''}</section>`, { t: 'pact', id, from });
  M.select(''); paint();
}
const CSC = { nato: 'baltic', taiwan: 'taiwan', iran: 'hormuz', iraq: 'hormuz', yemen: 'yemen', caucasus: 'georgia', cuba: 'cuba', korea: 'korea', kashmir: 'kashmir', levant: 'levant', gaza: 'levant', syria: 'levant', sudan: 'horn', ethiopia: 'horn', scs: 'scs', afpak: 'afpak', balochistan: 'afpak', kivu: 'congo', sahel: 'sahel', balkans: 'balkans', moldova: 'moldova' }; // conflict -> scenario
const lineDate = d => d.length === 4 ? d : d.length === 7 ? fmt(d + '-01').slice(3) : fmt(d);
function background(id) { // who fights, how it came to this, how many have died and who says so
  const q = DETAIL[id] || {}, n = TALLY.n[id], TB = { ind: 'Independent', claim: 'Claim, not verified' };
  const toll = (q.toll || []).map(([l, v, k, x, src]) => `<div class="tl ${k}"><p><b>${esc(v)}</b> <em>${TB[k]}</em></p><p>${esc(l)}</p><small>${esc(x)}</small>${link(src)}</div>`).join('');
  return `${q.sides ? `<section><h3>Who is involved</h3><dl class="parties">${q.sides.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>` : ''}
    ${toll || n ? `<section><h3>Deaths</h3>${toll}${n ? `<div class="tl ind"><p><b>${n[1].toLocaleString('en-GB')}</b> <em>Tally of reports</em></p><p>Reported deaths in 2026, after ${n[0].toLocaleString('en-GB')} in 2025</p><small>Added up by Wikipedia editors, mostly from ACLED and news reports, until ${fmt(TALLY.d)}. ${esc(TALLY.note[id] || 'Many deaths are never reported.')}</small>${link(TALLY.src)}</div>` : ''}<p class="note">Figures of armies, governments, armed groups or state media are never shown here as facts.</p></section>` : ''}
    ${q.line ? `<section><h3>How it came to this</h3><ol class="tline">${q.line.map(([d, x]) => `<li><time>${lineDate(d)}</time><span>${esc(x)}</span></li>`).join('')}</ol></section>` : ''}`;
}
function conflict(id, fly = true) {
  const c = CONFLICTS.find(x => x.id === id); if (!c) return;
  const ch = id === 'ukraine' ? `<section><h3>Territory occupied by Russia</h3>${chart(hist.f.filter(h => !h.r && h.d >= '2022-05').map(h => [h.d, Math.round((h.a + h.b) / 100) / 10]), { min: 100, max: 130, label: 'Occupied territory in thousand square kilometres', fmtY: v => v.toFixed(1) + ' thousand km²' })}<p class="note">Including Crimea and the areas held before February 2022. Calculated from DeepStateMap data.</p></section>` : '';
  const ax = AXES.filter(a => a.conf === id), terr = Object.keys(TERR).filter(n => TERR[n].conf === id);
  open(`<h2>${esc(c.name)}</h2><p class="note">Intensity ${c.level} of 5, ${c.trend === 'up' ? 'escalating' : 'steady'}.${atNow() ? '' : ` The text describes the present, the map shows ${fmt(S.date)}.`}</p><section><h3>What it is about</h3><p>${esc(ABOUT[id][0])}</p><h3>When and how it began</h3><p>${esc(ABOUT[id][1])}</p><h3>Why it goes on</h3><p>${esc(ABOUT[id][2])}</p></section>
    <section><h3>The situation now</h3><p>${esc(c.now)}</p>${c.points.length ? `<ul>${c.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</section>
    <section><h3>What to watch</h3><p>${esc(c.watch)}</p>${CSC[id] ? `<div class="btns"><button class="pri" data-sc="${CSC[id]}">How it could escalate</button></div>` : ''}</section>${ax.length ? `<section><h3>Directions of attack</h3>${ax.map(a => `<div class="mini"><i class="sw" style="background:${SIDE[a.side]}"></i><p>${esc(a.t)} <small>${esc(a.d)}</small></p></div>`).join('')}</section>` : ''}${ch}
    <div id="holdbox">${holdHTML(id)}</div>${id === 'taiwan' ? INDEX.CHN.slice().reverse().map(ix => indexBlock('CHN', ix)).join('') : ''}${affHTML(id)}${background(id)}${groupsHTML(id)}${terr.length ? `<section><h3>Disputed territories</h3><p class="chips">${terr.map(n => `<button data-terr="${esc(n)}">${esc(n)}</button>`).join('')}</p></section>` : ''}
    <section><h3>Countries</h3><p class="chips">${c.iso.map(i => `<button data-iso="${i}">${flag(i)} ${esc(name(i))}</button>`).join('')}</p></section>${link(c.src)}`, { t: 'conflict', id });
  M.select(''); paint(); areaDraw(); if (fly) M.fly(c.c, c.zoom);
}
// ---- armed groups
const gConfs = id => { const o = {}; for (const c in SIDE_GROUP) for (const k in SIDE_GROUP[c]) if (SIDE_GROUP[c][k] === id) (o[c] ??= []).push(k); for (const x in AREA_GROUP) if (AREA_GROUP[x].includes(id)) o[x.split(':')[0]] ??= []; for (const c in MORE_GROUPS) if (MORE_GROUPS[c].includes(id)) o[c] ??= []; return o; };
const groupsOf = c => [...new Set([...Object.values(SIDE_GROUP[c] || {}), ...Object.entries(AREA_GROUP).filter(([k]) => k.split(':')[0] === c).flatMap(x => x[1]), ...(MORE_GROUPS[c] || [])])].filter(x => GA[x]);
const gRow = id => { const g = GA[id], s = gScore(g); return `<button class="row slim" data-gr="${id}"><span class="grow"><b>${esc(g.n)}</b><small>${GKIND[g.k]}${g.gone ? ', no longer active' : ''}, ${g.out ? 'outside both blocs' : bandOf(s).name}</small></span>${g.out ? '' : `<i class="sw" style="background:${bandOf(s).fill}"></i><b>${signed(s)}</b>`}</button>`; };
const groupsHTML = c => { const l = groupsOf(c); return l.length ? `<section><h3>Armed groups</h3>${l.map(gRow).join('')}</section>` : ''; };
// here = the area that was clicked: { c conflict, l its name, ids the groups active there }
function group(id, here) {
  const g = GA[id]; if (!g) return; const s = gScore(g), b = bandOf(s), cs = gConfs(id), main = here?.c || Object.keys(cs)[0], conf = CONFLICTS.filter(c => cs[c.id] || c.id === here?.c), first = conf.find(c => c.id === main) || conf[0], as = g.as && C(g.as);
  const col = (sg, h) => { const l = (g.f || []).filter(x => Math.sign(x[0]) === sg).sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])); return l.length ? `<div class="pull ${sg > 0 ? 'b' : 'r'}"><h4>${h} <b>${signed(l.reduce((q, x) => q + x[0], 0))}</b></h4>${l.map(x => `<div class="fac"><i><b style="width:${Math.min(100, Math.abs(x[0]) / 62 * 100)}%"></b></i><p>${esc(x[1])}</p><em>${signed(x[0])}</em></div>`).join('')}</div>` : ''; };
  const others = [...new Set([...(here?.ids || []), ...(first ? groupsOf(first.id) : [])])].filter(x => x !== id);
  open(`<h2>${esc(g.n)}</h2><p class="note">${GKIND[g.k]}, since ${esc(g.y)}${here?.l ? `. The area you clicked: ${esc(here.l)}` : ''}</p>
    ${first ? `<button class="row slim cfl" data-conf="${first.id}"><span class="grow"><small>Part of the conflict</small><b>${esc(first.name)}</b></span><span class="lvl">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= first.level ? 'f' : ''}"></i>`).join('')}</span></button>` : ''}
    ${g.gone ? `<p><b>No longer active.</b> ${esc(g.gone)}</p>` : ''}
    ${g.out ? `<div class="verdict"><span class="badge" style="background:#4c5a65;color:#fff">Outside both blocs</span></div><p>${esc(g.out)}.</p>` : `<div class="verdict"><span class="badge" style="background:${b.fill};color:${['leanred', 'leanblue', 'neutral', 'lightblue'].includes(b.id) ? '#13202b' : '#fff'}">${b.name}</span><b>${signed(s)}</b><span class="note">own estimate</span></div>${scale(s)}`}
    <p>${esc(g.x)}</p>
    ${g.out ? '' : `<section><h3>What pulls it to each side</h3>${as ? `<p>It takes the lean of <button class="lk" data-iso="${g.as}">${esc(as.n)}</button>${g.k === 'reg' ? ', of which it is a part' : ', which stands behind it'}.</p>` : col(1, 'Towards blue') + col(-1, 'Towards red') || '<p class="empty">No lasting tie to either bloc is known.</p>'}</section>`}
    <section><h3>The group</h3><dl class="gdl"><dt>Wants</dt><dd>${esc(g.w)}</dd><dt>Leader</dt><dd>${esc(g.h)}</dd>${g.m ? `<dt>Fighters</dt><dd>${esc(g.m)}</dd>` : ''}<dt>Fights</dt><dd>${esc(g.e)}</dd></dl>${g.b ? `<h4>Support</h4><p class="chips">${g.b.map(x => C(x) ? `<button data-iso="${x}">${flag(x)} ${esc(name(x))}</button>` : `<span>${esc(x)}</span>`).join('')}</p>` : ''}</section>
    ${first ? `<section><h3>The conflict now</h3><p>${esc(first.now)}</p><div class="btns"><button class="pri" data-conf="${first.id}">Open the conflict</button></div>${conf.length > 1 ? `<p class="chips">${conf.filter(c => c !== first).map(c => `<button data-conf="${c.id}">${esc(c.name)}</button>`).join('')}</p>` : ''}</section>` : ''}
    ${others.length ? `<section><h3>${here?.ids?.length > 1 ? 'Also in this area and conflict' : 'Other groups in this conflict'}</h3>${others.map(gRow).join('')}</section>` : ''}
    ${first ? `<section><h3>Countries</h3><p class="chips">${first.iso.map(i => `<button data-iso="${i}">${flag(i)} ${esc(name(i))}</button>`).join('')}</p></section>` : ''}<p class="note">Strength and leaders are estimates that change quickly.</p>${link(g.src)}`, { t: 'group', id });
  M.select('');
}
const sideOpen = (c, who, land) => { const x = SIDE_GROUP[c]?.[who], has = CONFLICTS.some(q => q.id === c); if (x?.[0] === '>') return x === '>RUS' && S.date < '2024-12-08' ? country('SYR', false) : country(x.slice(1), false); if (x) return group(x, { c, l: twName(c, who) }); return has ? conflict(c, false) : country(land, false); };
function election(iso2) { const e = ELECTIONS.filter(x => x.iso === iso2); if (!e.length) return; open(`<div class="ctry"><span class="fl">${flag(iso2)}</span><div><h2>${esc(name(iso2))}</h2><p class="note">Alignment ${signed(score(iso2, S.date))}, ${bandOf(score(iso2, S.date)).name}</p></div></div>${e.map(elBlock).join('')}<section><h3>Election calendar</h3>${calBlock(iso2)}</section><section><button class="row slim" data-iso="${iso2}"><span class="grow"><b>Open the full country profile</b></span></button></section>`, { t: 'election', id: iso2 }); M.select(iso2); M.fly(C(iso2).c, Math.max(3, Math.min(M.map.getZoom(), 4.4))); }

// ---------------------------------------------------------------- places on the map
const ST = { open: 'In operation', disrupted: 'Disrupted', closed: 'Not in operation', planned: 'Planned' };
const POP = {
  bases: i => { const b = BASES[i]; return [b.name, `${flag(b.iso)} ${name(b.iso)}`, b.note]; }, ports: i => [PORTS[i].name, `Port, ${name(PORTS[i].iso)}`, PORTS[i].note], strategic: i => [STRATEGIC[i].name, name(STRATEGIC[i].iso), STRATEGIC[i].note],
  resources: i => [RESOURCES[i].name, RES_TYPES[RESOURCES[i].t][0], RESOURCES[i].note], chokes: i => [CHOKES[i].name, ST[CHOKES[i].status], CHOKES[i].note, CHOKES[i].src], fleets: i => [FLEETS[i].name, 'Position on 28/12/2026, approximate', FLEETS[i].note, FLEETS[i].src],
  route: i => [ROUTES[i].name, `${ROUTE_NAME[ROUTES[i].type]}, ${ST[ROUTES[i].status].toLowerCase()}`, ROUTES[i].note, ROUTES[i].src || RX?.src[ROUTES[i].name] && ['Global Energy Monitor', RX.src[ROUTES[i].name]]]
};
const pop = (k, i, at) => { const [t, sub, x, src] = POP[k](+i); M.popup(at, `<h4>${esc(t)}</h4><p class="note">${esc(sub)}</p>${x ? `<p>${esc(x)}</p>` : ''}${link(src)}`); };
const NETST = { operating: 'in operation', construction: 'under construction', mothballed: 'out of use', idled: 'idle' };
const netPop = (pr, ll) => M.popup(ll, pr.t === 'cable' ? `<h4>${esc(pr.n)}</h4><p class="note">Data cable</p>${link(['TeleGeography', `https://www.submarinecablemap.com/submarine-cable/${pr.w}`])}` : `<h4>${esc(pr.n)}</h4><p class="note">${pr.t === 'gas' ? 'Gas' : 'Oil'} pipeline, ${NETST[pr.s]}</p>${pr.u ? `<p>${esc(pr.u)}</p>` : ''}<p>${pr.cap ? pr.t === 'gas' ? `Capacity ${pr.cap} billion cubic metres a year. ` : `Capacity ${pr.cap} thousand barrels a day. ` : ''}${pr.y ? `In use since ${pr.y}.` : ''}</p>${link(['Global Energy Monitor', `https://www.gem.wiki/${pr.w}`])}`);
const SETS = { bases: BASES, ports: PORTS, strategic: STRATEGIC, chokes: CHOKES, resources: RESOURCES, fleets: FLEETS };
function goPlace(k, i) {
  const o = SETS[k] ? SETS[k][i] : ROUTES[i]; setLayer(k === 'route' ? o.type : k, true); if (k !== 'route') { M.fly(o.c, 5.4); return pop(k, i, o.c); }
  const g = RX?.geo[o.name] || [o.c], l = g.reduce((a, b) => b.length > a.length ? b : a); M.fit(g); pop(k, i, l[Math.floor(l.length / 2)]);
}
const evHTML = e => `<article><h4>${esc(title(e))}</h4><p class="note">${fmt(e.d)}${e.auto && e.topic ? ', ' + esc(e.topic) : ''}</p>${e.h ? `<p>${esc(e.x)}</p>` : ''}${toll(e) ? `<p>${toll(e)}</p>` : ''}${link([e.s, e.u])}</article>`;
const showEvent = e => { if (e.c) { M.fly(e.c, Math.max(M.map.getZoom(), 5)); M.popup(e.c, evHTML(e)); } else window.open(e.u, '_blank', 'noopener'); };

// ---------------------------------------------------------------- what a state claims at sea and on land
const ZC = {}; let ZI = null; const km2 = a => a >= 1e6 ? `${(a / 1e6).toFixed(1)} million km²` : `${(a >= 1e4 ? Math.round(a / 1e3) * 1e3 : a).toLocaleString('en-GB')} km²`;
const loadZones = async base => { ZI ??= await json('data/zones/index.json').catch(() => ({})); if (ZC[base] === undefined) ZC[base] = ZI[base] ? (await json(`data/zones/${base}.json`).catch(() => null))?.features || [] : []; return ZC[base]; };
const others0 = (f, base) => f.properties.w.filter(x => x !== base);
async function showClaims(base, id) {
  const l = await loadZones(base); if (S.sel?.t !== 'country' || S.sel.id !== id || S.story) return;
  const fs = l.map(f => { const q = f.properties, m = q.k === 'l' ? q.w.includes(base) && !(q.h || []).includes(base) ? 'want' : 'hold' : '', o = others0(f, base);
    const t = q.k === 'l' ? m === 'want' ? `${q.n}, claimed` : `${q.n}, claimed by ${q.w.filter(x => x !== base).map(name).join(', ')}` : q.k === 'ov' && q.a > 3000 ? `also claimed by ${o.map(name).join(', ')}` : q.k === 'h' ? q.n : ''; return { ...f, properties: { ...q, m, t } }; });
  const has = k => fs.some(f => k.includes(f.properties.k)); S.zone = { base, eez: has(['eez']), ov: has(['ov', 'xo', 'h', 'an']), jr: has(['jr']), x: has(['x', 'xj']), want: fs.some(f => f.properties.m === 'want'), hold: fs.some(f => f.properties.m === 'hold') };
  const own = base === id && fs.some(f => f.properties.k === 'ol'); S.zone.own = base === id; if (!fs.length) S.zone = null; M.zones(base === id ? fs : fs.filter(f => f.properties.k !== 'ol')); M.outline(own); if ($('clm')) $('clm').innerHTML = claimsHTML(base, id); legend(S.tab !== 'resources' && !roles() && !LAYER.colours);
  loadMin().then(() => { if ($('mnr') && S.sel?.id === id) $('mnr').innerHTML = mineralsHTML(id); });
}
const ZL = { eez: ['z-eez', 'Economic zone'], ts: ['z-ts', 'Own waters, 12 miles and inland'], x: ['z-x', 'Seabed further out'], jr: ['z-jr', 'Shared zone'], ov: ['z-ov', 'Disputed or only claimed'], want: ['z-want', 'Land it claims'], hold: ['z-hold', 'Land others claim'] };
const zoneLegend = () => `<div class="zlg"><b>${esc(name(S.zone.base))}</b>${Object.entries(ZL).filter(([k]) => k === 'ts' ? S.zone.eez || S.zone.ov : S.zone[k]).map(([, [c, t]]) => `<span><i class="${c}"></i>${t}</span>`).join('')}${S.zone.own ? `<small>The outline follows the claims of ${esc(name(S.zone.base))} itself, on land and at sea. Hatched parts are disputed.</small>` : ''}</div>`;
const SEAST = { agreed: 'agreed by treaty', court: 'set by a court', joint: 'shared zone', median: 'not agreed, drawn in the middle', open: 'disputed' };
function claimsHTML(base, id) {
  const l = ZC[base]; if (!l) return '<h3>Borders and claims</h3><p class="empty">Loading.</p>'; const I = ZI[base] || {}, of = ks => l.map((f, i) => [f.properties, i]).filter(([q]) => ks.includes(q.k)), T = SEA[base], sea = I.e || I.o || I.j;
  const go = i => `data-zn="${base}:${i}"`, land = of(['l']), want = land.filter(([q]) => q.w.includes(base) && !(q.h || []).includes(base)), hold = land.filter(([q]) => (q.h || []).includes(base)), ov = of(['ov', 'h']).sort((a, b) => (b[0].a || 9e9) - (a[0].a || 9e9)), shelf = of(['x', 'xj']), an = of(['an'])[0];
  const row = (c, t, v, x) => `<div class="zr"><i class="${c}"></i><span>${t}${x ? `<small>${x}</small>` : ''}</span><b>${v}</b></div>`, conf = shelf.filter(([q]) => q.st === 'confirmed').reduce((s, [q]) => s + (q.a || 0), 0);
  const nb = Object.entries(I.n || {}).map(([w, k]) => [w, k.open ? 'open' : k.court ? 'court' : k.agreed ? 'agreed' : k.joint ? 'joint' : 'median', k]).sort((a, b) => ['open', 'median', 'court', 'joint', 'agreed'].indexOf(a[1]) - ['open', 'median', 'court', 'joint', 'agreed'].indexOf(b[1]));
  return `<h3>Borders and claims</h3>${base !== id ? `<p class="note">Shown for ${esc(name(base))}, which this territory belongs to.</p>` : ''}${T ? `<p>${esc(T[0])} ${link(T[1])}</p>` : !sea ? `<p>${NOSEA}</p>` : ''}
    ${I.e ? row('z-eez', 'Economic zone', km2(I.e), I.r ? `number ${I.r} in the world` : '') : ''}${I.o ? row('z-ov', 'Disputed sea', km2(I.o), 'other states claim it too') : ''}${I.j ? row('z-jr', 'Shared zones', km2(I.j), 'run together with a neighbour') : ''}${I.x + I.xo ? row('z-x', 'Seabed beyond 200 miles', km2(I.x + I.xo), [conf ? `${km2(conf)} confirmed by the UN commission` : 'claimed, not yet confirmed', I.xo ? `${km2(I.xo)} overlaps with other claims` : ''].filter(Boolean).join(', ')) : ''}
    ${ov.length ? `<h4>Where it collides at sea</h4>${ov.slice(0, 9).map(([q, i]) => `<button class="row slim" ${go(i)}><i class="sw z-ov"></i><span class="grow"><b>${esc(q.n.replace(/^.*(?=:)/, m => m) || 'Overlapping zone')}</b><small>${q.w.length > 1 ? `also claimed by ${q.w.filter(x => x !== base).map(name).map(esc).join(', ')}` : 'claimed by this state alone'}</small></span>${q.a ? `<span class="num">${km2(q.a)}</span>` : ''}</button>`).join('')}` : ''}
    ${want.length || an ? `<h4>Land it claims</h4>${want.map(([q, i]) => `<button class="row slim" ${go(i)}><i class="sw z-want"></i><span class="grow"><b>${esc(q.n)}</b><small>${q.h?.length ? `Held by ${q.h.map(name).map(esc).join(', ')}. ` : ''}${esc(q.note)}.</small></span></button>`).join('')}${an ? `<button class="row slim" ${go(an[1])}><i class="sw z-ov"></i><span class="grow"><b>Sector of Antarctica</b><small>Frozen by the Antarctic Treaty of 1959.</small></span></button>` : ''}` : ''}
    ${hold.length ? `<h4>Land it holds and others claim</h4>${hold.map(([q, i]) => `<button class="row slim" ${go(i)}><i class="sw z-hold"></i><span class="grow"><b>${esc(q.n)}</b><small>Claimed by ${q.w.filter(x => x !== base || q.w.length === 1).map(name).map(esc).join(', ')}. ${esc(q.note)}.</small></span></button>`).join('')}` : ''}
    ${nb.length ? `<h4>Sea borders with neighbours</h4><p class="nbs">${nb.map(([w, k, d]) => { const y = d[k]?.[1], u = d[k]?.[2], t = `${SEAST[k]}${y && k !== 'median' ? ` ${y}` : ''}`; return `<span class="n-${k}"><button class="lk" data-iso="${w}">${esc(name(w))}</button> ${u && k !== 'median' ? `<a href="${url(u)}" target="_blank" rel="noopener">${t}</a>` : t}</span>`; }).join('')}</p>` : ''}
    ${!want.length && !hold.length && !ov.length && !T && sea ? '<p class="note">No open claim on land or at sea in the data.</p>' : ''}${sea ? '<p class="note">Zones: Marine Regions. Simplified and without legal force.</p>' : ''}`;
}
const zonePop = (q, ll) => M.popup(ll, `<h4>${esc(q.n || (/^x/.test(q.k) ? 'Overlapping seabed claims' : 'Disputed sea'))}</h4><p>${q.k === 'jr' ? 'Shared by' : 'Claimed by'} ${chips(typeof q.w === 'string' ? JSON.parse(q.w) : q.w)}</p>${q.a ? `<p class="note">${km2(q.a)}</p>` : ''}`);

// ---------------------------------------------------------------- raw materials
for (const k of ['oil', 'gas']) SITES[k] = RESOURCES.filter(r => r.t === k).map(r => [...r.c, r.name, r.note || '']);
let MD = null, mdP = null; const loadMin = () => mdP ??= json('data/minerals.json').then(d => MD = d).catch(() => { mdP = null; }), MCOL = ['#f8ecd0', '#f3cd85', '#e09f3c', '#b8741c', '#8f4f10'], MCOL2 = ['#f3eee1', '#eee4cb', '#e8d8b0', '#dec795', '#d0b278'], MBIN = [0, 1, 5, 15, 35];
const mVal = (m, id) => { const e = MD?.m[m]; return (S.mm === 'r' && e?.r && Object.keys(e.r).length ? e.r : e?.p)?.[id] || 0; }, wealth = id => MD ? Object.keys(MIN).filter(m => mVal(m, id) >= 5) : [];
function minCol(id) { if (!MD) return '#e3e5df'; if (!S.min) { const n = wealth(id).length; return n ? MCOL2[n >= 10 ? 4 : n >= 6 ? 3 : n >= 3 ? 2 : n >= 2 ? 1 : 0] : '#dfe2dc'; } const v = mVal(S.min, id); return v ? MCOL[MBIN.reduce((k, b, i) => v >= b ? i : k, 0)] : '#dfe2dc'; }
const minLegend = () => `<div class="plg">${(S.min ? ['under 1 %', '1 to 5 %', '5 to 15 %', '15 to 35 %', 'over 35 %'] : ['1', '2', '3 to 5', '6 to 9', '10 or more']).map((t, i) => `<span><i style="background:${(S.min ? MCOL : MCOL2)[i]}"></i>${t}</span>`).join('')}</div><small>${S.min ? `Share of the world’s ${minMode(S.min) === 'r' ? 'reserves' : 'production'}, ${esc(MIN[S.min].n.toLowerCase())}. Violet: areas where it occurs, dashed ones are approximate. Large dots: main sites, small dots: other known deposits` : `Number of raw materials of which the country has at least 5 % of the world’s ${S.mm === 'r' ? 'reserves' : 'production'}. Coloured areas: the most important regions of each raw material`}</small><div class="plg">${S.min ? '' : Object.entries(GROUPS).map(([g, t]) => `<span><i style="background:${GCOL[g]}"></i>${t}</span>`).join('')}</div>`;
const minMode = m => S.mm === 'r' && MD?.m[m]?.r && Object.keys(MD.m[m].r).length ? 'r' : 'p';
const bySide = (m, mode) => { const o = { blue: 0, none: 0, red: 0 }; for (const [i, v] of Object.entries(MD.m[m][mode] || {})) o[sideOf(ownScore(i))] += v; const t = o.blue + o.none + o.red; o.rest = Math.max(0, 100 - t); return o; };
const sideBar = o => `<div class="sbar"><i class="b" style="width:${o.blue}%"></i><i class="n" style="width:${o.none}%"></i><i class="r" style="width:${o.red}%"></i></div>`;
// areas in which a raw material occurs: data/areas/<raw material>.json, built by scripts/build_areas.py
const AC = {}, ACOL = '#6a1fb5', GCOL = { fuel: '#3b2f9a', battery: '#00794f', tech: '#c2185b', metal: '#5d2a0c', soil: '#7d8400' }, loadAreas = async k => AC[k] ??= (await json(`data/areas/${k}.json`).catch(() => null))?.features || [], areaOrder = l => [...l].sort((x, y) => (y.properties.s || 0) - (x.properties.s || 0) || y.properties.a - x.properties.a);
const areaKind = a => a.sea === 2 ? 'on the sea floor, approximate outline' : a.sea === 1 ? 'under the sea, approximate outline' : a.k ? a.w ? 'belt in which such deposits can form, mapped by the USGS' : 'mapped by geologists' : a.d ? `our outline around ${a.d} known sites` : 'approximate outline', akm = v => `${v >= 1e4 ? Math.round(v / 1e3).toLocaleString('en-GB') + ',000' : v.toLocaleString('en-GB')} km²`;
const mets = a => a.ms ? a.ms.split(' ').map((k, i) => i ? MIN[k].n.toLowerCase() : MIN[k].n).join(', ') : esc(MIN[a.m || S.min].n);
const newSrc = a => { const l = PROJECTS.filter(q => q.k === 'seabed' && ({ tmc: 'Clarion', cook: 'Cook', minami: 'Minami' })[q.id] && a.n.startsWith({ tmc: 'Clarion', cook: 'Cook', minami: 'Minami' }[q.id])); return l.map(q => `<p><button class="lk" data-pj="${q.id}">Plans to mine it</button></p>`).join(''); };
let arKey = '';
async function areaDraw() { // shown in every section while the layer is on, a little softer outside Resources
  const on = () => (S.tab === 'resources' || LAYER.areas) && !S.story, m = S.min, k = m || 'top', soft = S.tab === 'resources' ? 0 : S.tab === 'conflicts' || S.sel?.t === 'conflict' ? 2 : 1, key = on() ? k + soft : ''; if (key && S.tab === 'resources' && $('arl') && AC[k]) $('arl').innerHTML = areaList(m); if (key === arKey) return; arKey = key; if (!key) return M.areas([]); const l = await loadAreas(k); if (arKey !== key) return;
  M.areas(l.map(f => ({ ...f, properties: { ...f.properties, col: m ? ACOL : GCOL[MIN[f.properties.m].g] } })), soft); if ($('arl')) $('arl').innerHTML = areaList(m);
}
const areaList = m => { const l = areaOrder((AC[m] || []).filter(f => !f.properties.w)); return l.length ? l.slice(0, 12).map(f => { const a = f.properties; return `<button class="row slim" data-area="${a.q}:${a.a}"><span class="fl">${a.c ? flag(a.c) : ''}</span><span class="grow"><b>${esc(a.n)}</b><small>${akm(a.a)}, ${areaKind(a)}</small></span></button>`; }).join('') + (l.length > 12 ? `<p class="note">And ${l.length - 12} more on the map.</p>` : '') : '<p class="empty">Loading.</p>'; };
function minDraw() { areaDraw(); const on = S.tab === 'resources' && MD, m = S.min; M.deposits(!on ? [] : m ? [...MD.d.filter(d => d[2] === (m === 'tantalum' ? 'niobium' : m)).map(d => [d[0], d[1], d[3], '', 0]), ...(SITES[m] || []).map(d => [d[0], d[1], d[2], d[3], 1])] : Object.entries(SITES).flatMap(([k, l]) => l.slice(0, 3).map(d => [d[0], d[1], d[2], MIN[k].n + (d[3] ? `. ${d[3]}` : ''), 1])).filter((d, i, a) => a.findIndex(x => x[2] === d[2]) === i)); }
function mineralsHTML(id) {
  if (!MD) return ''; const l = Object.keys(MIN).map(m => [m, MD.m[m].p?.[id] || 0, MD.m[m].r?.[id] || 0]).filter(x => x[1] >= 1 || x[2] >= 2).sort((a, b) => Math.max(b[1], b[2]) - Math.max(a[1], a[2]));
  return `<h3>Mineral wealth</h3>${l.length ? `<p class="key"><span><i class="mp"></i>production</span><span><i class="mr"></i>reserves</span></p>${l.slice(0, 14).map(([m, a, b]) => `<button class="mrow" data-min="${m}"><span>${esc(MIN[m].n)}</span><span class="mb"><i class="mp" style="width:${Math.min(100, a)}%"></i><i class="mr" style="width:${Math.min(100, b)}%"></i></span><b>${a >= 1 ? `${Math.round(a)} %` : '–'}<small>${b ? `${Math.round(b)} %` : 'not stated'}</small></b></button>`).join('')}<p class="note">Share of the world total. ${l.length > 14 ? `${l.length - 14} smaller ones are left out. ` : ''}Sources: USGS 2026, Our World in Data, World Nuclear Association.</p>` : '<p class="empty">No raw material on this map with at least 1 % of world production or 2 % of reserves.</p>'}`;
}

// ---------------------------------------------------------------- hybrid war
const HYBS = HYB.map((h, i) => ({ ...h, i })).sort((a, b) => b.d.localeCompare(a.d)), hybOf = id => HYBS.filter(h => h.iso.includes(id) && h.d <= S.date);
const hyIc = {}; const hyIcon = k => hyIc[k] ??= iconURL(k, '', 22);
const hybRow = h => `<button class="ev" data-hy="${h.i}"><img class="hyi" src="${hyIcon(h.k)}" alt="" width="22" height="22"><span><b>${esc(h.t)}</b><small>${HK[h.k]} · ${fmt(h.d)} · ${h.sure ? 'attributed' : 'not proven'}</small></span></button>`;
const hybPop = h => M.popup(h.c, `<h4>${esc(h.t)}</h4><p class="note">${HK[h.k]}, ${fmt(h.d)}, ${h.sure ? 'attributed by a government or a court' : 'suspected or not attributed'}</p><p>${esc(h.x)}</p>${h.near ? `<p><button class="lk" data-sc="${h.near}">${esc(sc(h.near).name)}</button></p>` : ''}${link(h.s)}`);
const hybTools = W => `<ul class="hyt">${W.m.map(([k, x]) => `<li><img class="hyi" src="${hyIcon(k)}" alt="" width="22" height="22"><span><b>${HK[k]}.</b> ${esc(x)}.</span></li>`).join('')}</ul>`;
function hybScen(id) { const W = HWAR[id]; if (!W) return ''; const r = HYBS.filter(h => h.near === id).slice(0, 4); return `<h3>The hybrid war around it</h3><p>${esc(W.x)}</p>${hybTools(W)}<p><b>Why at that moment.</b> ${esc(W.when)}</p><p><b>What you would notice.</b> ${esc(W.sign)}</p>${r.length ? `<h4>Already happened</h4>${r.map(hybRow).join('')}` : ''}`; }

// ---------------------------------------------------------------- why one crisis leads to another, and what it does to the blocs
const howHTML = (a, b) => { const h = HOW[`${a}>${b}`]; return h ? `<ol class="how">${h[0].map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="blc"><b>For the blocs.</b> ${esc(h[1])}</p>` : ''; };
function blocRows(sh, why = {}, n = 9) { return Object.entries(sh).filter(([i, v]) => v && C(i)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, n).map(([i, v]) => { const a = ownScore(i), b = after0(i, v), A = bandOf(a), B = bandOf(b); return `<button class="blr" data-iso="${i}"><span class="fl">${flag(i)}</span><span class="grow"><b>${esc(name(i))}</b><small>${esc(why[i] || '')}</small></span><span class="blm"><b class="${v > 0 ? 'bl' : 'rd'}">${signed(Math.round(b - a))}</b><small>${A.id === B.id ? B.name : `${A.name} → ${B.name}`}</small></span></button>`; }).join(''); }
const blocWhy = ids => { const w = {}; for (const id of ids) for (const [i, , t] of BLOCS[id]?.s || []) w[i] = w[i] ? `${w[i]}, ${t.charAt(0).toLowerCase()}${t.slice(1)}` : t; return w; };
const blocText = B => `<dl class="wsh"><dt>Welds together</dt><dd>${esc(B.weld)}</dd><dt>Pulls apart</dt><dd>${esc(B.split)}</dd><dt>Stays in between</dt><dd>${esc(B.hedge)}</dd></dl>`;
const crossed = sh => Object.entries(sh).filter(([i, v]) => C(i) && Math.abs(v) >= 4 && sideOf(ownScore(i)) !== sideOf(after0(i, v))).map(x => x[0]);
function blocScen(id) { const B = BLOCS[id]; if (!B) return ''; const f = [.35, .7, 1][S.phase] ?? 1, sh = shiftOf([id], f); return `<h3>How it shapes the blocs</h3><p>${esc(B.x)}</p>${blocText(B)}<div class="btns"><button data-act="bloc" class="${S.bloc ? 'on pri' : ''}">${S.bloc ? 'Back to the war map' : 'Show the shifted blocs on the map'}</button></div><p class="note">Who would move by the end of phase ${S.phase + 1}, in points of the alignment score. Own estimates.</p>${blocRows(sh, blocWhy([id]), 16)}`; }
// ---- why a step of a story happens at that time
const inSeason = (t, m) => typeof t === 'object' && t ? m < 0 || t.at.includes(+mon(Math.min(47, Math.floor(m))).slice(5)) ? t.y : t.n : t;
function whyNow(id, m, first, run = []) { // first = the reason written for this step
  const o = []; if (first) o.push(inSeason(first, m)); if (m >= 0 && CHANCE[id]) { const w = winAt(id, mon(Math.floor(m))); if (w?.level) o.push(`${w.why.replace(/\.$/, '')}.`); }
  const l = LINKS.filter(x => x[1] === id && run.includes(x[0])).sort((a, b) => b[2] - a[2])[0]; if (l) o.push(`${sc(l[0]).name}: ${l[3]}.`); return o;
}

// ---------------------------------------------------------------- planner
const past = []; const snap = () => { past.push(JSON.stringify(S.plan)); if (past.length > 60) past.shift(); };
function planDraw() { store.set('plan', S.plan); const on = S.tab === 'planner'; M.plan(on ? [...S.plan.arrows, ...(S.from ? [] : [])] : [], on ? S.plan.pins : []); if (on) { paint(); list(); } }
function planClick(layer, pr, ll, land) {
  const t = S.tool, at = [+ll.lng.toFixed(3), +ll.lat.toFixed(3)];
  if (t === 'arrow') { if (!S.from) { S.from = at; hint('Now click where the arrow should end. Esc cancels.'); } else { snap(); S.plan.arrows.push({ side: S.brush.side, kind: S.brush.kind, c: [S.from, at], t: '' }); S.from = null; hint('Click the start of the next arrow.'); planDraw(); } return; }
  if (t === 'pin') { M.popup(at, `<form id="pinf"><label>Note<input id="pint" maxlength="60" autocomplete="off"></label><button class="pri">Place</button></form>`); $('pint').focus(); $('pinf').onsubmit = e => { e.preventDefault(); snap(); S.plan.pins.push({ c: at, t: $('pint').value.trim(), side: S.brush.side }); M.closePopup(); planDraw(); }; return; }
  if (t === 'erase') { snap(); if (layer === 'plan-pts') S.plan.pins.splice(pr.i, 1); else { const near = S.plan.arrows.map((a, i) => [i, Math.min(...a.c.map(p => Math.hypot(...['x', 'y'].map((k) => M.map.project(p)[k] - M.map.project(ll)[k]))))]).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < 40) S.plan.arrows.splice(near[0], 1); else if (land) delete S.plan.sides[SOV[land] || land]; } planDraw(); return; }
  if (t && land) { snap(); const id = SOV[land] || land; if (t === 'neutral') S.plan.sides[id] = ['support', 'none']; else S.plan.sides[id] = [t, S.brush.side]; planDraw(); }
}
const hint = t => { $('hint').hidden = !t; $('hint').textContent = t || ''; };
const TOOLHINT = { fight: 'Click countries that join the war.', treaty: 'Click countries bound by a treaty.', support: 'Click countries that support the side.', neutral: 'Click countries that stay out.', arrow: 'Click where the arrow should start.', pin: 'Click where the note should be.', erase: 'Click an arrow, a note or a country to remove it.' };

// ---------------------------------------------------------------- layers and presets
// Each group can be switched on and off on its own. A layer is visible when at least one active group uses it.
const GROUP = { war: ['front', 'dirs', 'hybrid', 'events', 'conflicts', 'control', 'affected', 'fleets', 'chokes'], military: ['units', 'bases', 'fleets', 'ports', 'strategic', 'chokes'], economy: ['chokes', 'ports', 'sea', 'energy', 'oil', 'gas', 'rail', 'cable', 'projects', 'maritime'], raw: ['areas', 'resources'], politics: ['colours', 'events', 'disputes', 'maritime', 'regions'], terrain: ['depth', 'terrain', 'rivers', 'geonames'] };
const LAYER = {}; LAYERS.forEach(l => LAYER[l[0]] = !!l[2]);
// ---- planned projects: which date is meant, how likely each is finished by then, and what the crises chosen by the reader change
const pjAt = () => S.tab === 'scenarios' && !S.scen ? S.win : S.pm, pjStart = () => S.tab === 'scenarios' && !S.scen && S.picks.length ? sim().start : {};
const lvl3 = v => v >= .5 ? 2 : v >= .2 ? 1 : 0;
let pjKey = '';
function pjDraw() { const i = pjAt(), st = pjStart(), k = i + JSON.stringify(st); if (k === pjKey) return; pjKey = k; M.projects(PROJECTS.map(q => { const v = finished(q, i, st); return { ...q, p: v, lv: lvl3(v) }; }).sort((a, b) => a.lv - b.lv)); }
function setLayer(id, on) { LAYER[id] = on; M.layer(id, on); const b = document.querySelector(`[data-layer="${id}"]`); if (b) b.checked = on; }
function vis() { if (S.story) return; // what the section and the date allow on top of the reader's choice
  const pj = S.tab === 'projects', quiet = ['scenarios', 'planner', 'elections', 'projects', 'resources'].includes(S.tab), sce = S.tab === 'scenarios';
  M.layer('projects', (LAYER.projects || pj || sce && S.pjmap) && S.tab !== 'resources');  pjDraw();
  for (const k of ['front', 'disputes', 'control', 'chokes', 'maritime']) M.layer(k, LAYER[k] && S.tab !== 'resources'); if (S.tab === 'resources') { M.layer('resources', false); M.layer('fleets', false); } M.layer('hybrid', LAYER.hybrid && !quiet); M.hybrid(HYBS.filter(h => h.d <= S.date && h.d >= plus(S.date, -370)));
  if (pj) M.layer('chokes', true); M.layer('areas', LAYER.areas || S.tab === 'resources'); areaDraw();
  M.show(['events', 'events-n'], LAYER.events && !quiet); M.show(['ax-poly', 'ax-line', 'ax-label', 'link-label'], (LAYER.dirs || sce) && !pj && S.tab !== 'resources'); M.show(['conf-ring', 'conf-dot', 'conf-label'], (LAYER.conflicts || sce) && !pj && S.tab !== 'resources'); M.show(['front-arrows'], LAYER.dirs && !pj && S.tab !== 'resources'); if (S.tab !== 'resources') M.layer('resources', LAYER.resources);
  M.controlVisible(LAYER.control && !NOTOWN.has(S.tab) && !quiet && S.date >= '2026-11-15', LAYER.control && !NOTOWN.has(S.tab) && (!quiet || fut())); M.layer('affected', LAYER.affected && !NOTOWN.has(S.tab) && !quiet); M.affected(S.date); M.layer('fleets', LAYER.fleets && S.date >= '2026-12-21' && !pj && S.tab !== 'resources');
}
function groupsOn(l) {
  S.grp = l; store.set('grp2', l); for (const x of LAYERS) if (x[4] !== 'Labels') setLayer(x[0], l.some(g => GROUP[g].includes(x[0])));
  document.querySelectorAll('#presets button').forEach(b => { const on = l.includes(b.dataset.p); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
const areaPick = () => `<p class="arp"><label for="arm">Which raw material</label><select id="arm"><option value="">The most important areas of all</option>${Object.entries(GROUPS).map(([g, t]) => `<optgroup label="${t}">${Object.keys(MIN).filter(k => MIN[k].g === g).map(k => `<option value="${k}" ${S.min === k ? 'selected' : ''}>${esc(MIN[k].n)}</option>`).join('')}</optgroup>`).join('')}</select></p>`;
const layerPanel = () => { let g = '', h = ''; for (const [id, t, , , grp] of LAYERS) { if (grp !== g) { g = grp; h += `<h4>${g}</h4>`; } h += `<label><input type="checkbox" data-layer="${id}" ${LAYER[id] ? 'checked' : ''}>${ROUTE_COL[id] ? `<i class="ln" style="background:${ROUTE_COL[id]}"></i>` : ''}<span>${t}</span></label>`; if (id === 'areas') h += areaPick(); }
  h += `<h4>Sea depth</h4><div class="grad" style="min-width:0;background:linear-gradient(90deg,${DEPTH.map(d => d[1]).reverse().join(',')})"></div><div class="ends"><span>Shore</span><span>2,500 m</span><span>10,000 m</span></div><h4>Symbols</h4><p class="syms">${['strike', 'ground', 'naval', 'attack', 'diplomacy', 'politics'].map(k => `<span><img src="${ic(k, '')}" width="16" height="16" alt="">${KIND[k]}</span>`).join('')}</p><p class="note">Blue and red mark the side that acted, grey means unknown or third parties. Dashed lines of routes: disrupted, dotted: closed or planned.</p><p class="syms">${Object.values(RES_TYPES).map(r => `<span><i class="sw" style="background:${r[1]}"></i>${r[0]}</span>`).join('')}</p>`; $('lbody').innerHTML = h; };

// ---------------------------------------------------------------- navigation
function tab(t) {
  if (S.sel && (small() || S.sel.t !== 'country')) close(); // a profile of a country may stay open beside the new section, everything else belongs to the old one
  S.tab = t;  S.band = null; S.what = null; S.tool = null; S.from = null; hint(''); document.body.dataset.tab = t; document.body.classList.add('left-open'); phoneTab(t);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  { const n = $('tabs'), b = n.querySelector('.on'); if (b) n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }
  M.elections(t === 'elections' ? ELECTIONS.map(e => ({ iso: e.iso, c: C(e.iso).c, d: e.by || fmt(e.d) })) : []);
  simStop(); if (S.story) storyEnd(); if (t !== 'scenarios') S.scen = null; else if (!S.scen) { S.win = 0; worldView(); }
  if (t === 'projects') { const w = small(); M.fly([52, 30], w ? .8 : 1.9, w ? { offset: [0, -innerHeight * .2] } : {}); }
  S.bloc = false; if (t === 'resources') { loadMin().then(() => { if (S.tab === t) { list(); paint(); minDraw(); } }); worldView(); } else minDraw();
  if (t === 'planner') M.plan(S.plan.arrows, S.plan.pins); else M.plan([], []);
  M.closePopup(); list(); refresh();
}
function setDate(d) { S.date = d < START ? START : d > TODAY ? TODAY : d; $('day').value = Math.round((Date.parse(S.date) - Date.parse(START)) / DAY); $('dayText').textContent = atNow() ? 'Today' : fmt(S.date); $('today').disabled = atNow(); refresh(); if (['alliances', 'elections'].includes(S.tab)) list(); }
function scenario(id, ph = 0) { simStop(); if (S.tab !== 'scenarios') tab('scenarios'); S.scen = SCENARIOS.find(x => x.id === id) || null; S.phase = ph; if (!S.scen) worldView(); if (S.scen) { const [x, y, z] = S.scen.view; close(); M.fly([x, y], innerWidth < 820 ? z - 1 : z); } list(); axes(); paint(); vis(); }

let simT = null;
const worldView = () => M.fly([60, 32], small() ? .7 : 1.6, small() ? { offset: [0, -innerHeight * .2] } : {});
function simDraw() { S.win = Math.min(S.win, S.hz - 1); list(); axes(); paint(); pjDraw(); }
// ---- "Play on the map": the months run, the camera goes where something happens, and the land that changes hands stays on the map.
// It uses the steps of the stories without their text. show = seen from close, the others only change the land.
let mvKey = '', mvVal = [];
function moves() {
  const key = JSON.stringify([S.picks, S.man, S.hz, S.likely, S.vf, S.use, mlReady]); if (key === mvKey) return mvVal; mvKey = key; if (!mlReady) return mvVal = [];
  const l = (S.picks.length ? storyCombo() : storyMain()).steps.filter(q => q.m >= 0 && !q.back && (q.cr || /^[ev]-/.test(q.mk || ''))), size = q => (q.land || []).reduce((a, o) => a + o.c.reduce((b, c) => b + c[2] ** 2, 0), 0), group = {};
  l.forEach((q, i) => { const g = q.cr ? `${q.cr}:${q.end3 ? 'end' : q.ch}:${Math.floor(q.m)}` : q.mk; (group[g] ??= []).push([q, i]); });
  const out = l.map(q => ({ ...q, show: false })), pick = [];
  for (const g of Object.values(group)) { const land = g.filter(([q]) => size(q)), act = g.filter(([q]) => q.arrows?.length && !q.big), use = land.length ? land : act.length ? [act[0]] : [g[0]]; for (const [q, i] of use) pick.push([i, size(q) ? 1e6 + size(q) : q.cr ? 10 : q.mk[0] === 'e' ? 9 : 1]); }
  for (const [i] of pick.sort((a, b) => b[1] - a[1]).slice(0, 26)) out[i].show = true;
  return mvVal = out;
}
function landTo(n) { // land in other hands after the first n steps. The end of a war replaces what was taken during it
  const by = {}; moves().slice(0, n).forEach((q, i) => { if (!q.cr) return; if (q.end3) by[q.cr] = []; for (const o of q.land || []) (by[q.cr] ??= []).push({ ...o, i }); }); return Object.values(by).flat().sort((a, b) => a.i - b.i);
}
const landAt = m => landTo(moves().filter(q => q.m < m + 1).length), LANDS = l => [...new Set(l.map(o => o.iso))].map(name);
function simCap(m, t, x, side = 'other') { const el = $('simcap'); el.hidden = m === null; if (m !== null) el.innerHTML = `<span>${esc(shortMon(m))}</span><p class="${side}"><b>${esc(t)}</b>${x ? `<small>${esc(x)}</small>` : ''}</p>`; }
const SIMHUSH = () => [...HUSH.filter(x => !['conf-*', 'tw-*', 'ctl', 'ctl-line', 'capitals'].includes(x)), 'tw-dot', 'tw-name', 'elect'], CONF = ['conf-ring', 'conf-dot', 'conf-label'];
let simOn = false;
function simOver() { simOn = false; document.body.classList.remove('sim-on'); simCap(null); M.stage(null); M.hush(SIMHUSH(), false); for (const l of LAYERS) setLayer(l[0], LAYER[l[0]]); vis(); axes(); }

function pjStep(v) { S.pm = Math.max(0, Math.min(PJM - 1, v)); pjDraw(); list(); paint(); if (S.sel?.t === 'project') project(S.sel.id, false); }
function pjPlay() { if (simT) { simStop(); return list(); } if (S.pm >= PJM - 1) S.pm = 0; simT = setInterval(() => { if (S.pm + 2 >= PJM - 1) simStop(); pjStep(S.pm + 2); }, 260); list(); }
function simStop() { if (simT) { clearInterval(simT); simT = null; } if (simOn) { simN++; simOver(); } }
let simN = 0;
function simPlay() {
  if (simT) { simStop(); return simDraw(); } if (!mlReady) return; close(); M.closePopup(); if (small()) document.body.classList.remove('left-open'); if (S.win >= S.hz - 1) S.win = 0;
  const run = ++simN, all = moves(), L = all.map((q, i) => ({ q, i })).filter(x => x.q.show && x.q.m < S.hz && x.q.m >= S.win), still = calm(), wait = (ms, f) => { simT = setTimeout(() => run === simN && f(), ms); };
  simOn = true; document.body.classList.add('sim-on'); vis(); M.hush(SIMHUSH(), true); worldView(); let k = 0, wide = true; simT = 1; simDraw(); simCap(S.win, 'Today', 'The front in Ukraine and who holds what in the other wars', 'other');
  const world = () => { if (!wide) { wide = true; worldView(); } M.show(CONF, true); };
  const next = () => {
    const x = L[k], to = x ? Math.floor(x.q.m) : S.hz - 1;
    if (S.win < to) { if (!x || to - S.win > 2) world(); S.win++; simDraw(); if (wide) simCap(S.win, 'The months go by', LANDS(landAt(S.win)).length ? `Land in other hands: ${LANDS(landAt(S.win)).join(', ')}` : ''); return wait(S.hz > 24 ? 330 : 460, next); }
    if (!x) { world(); const l = LANDS(landAt(S.win)); simCap(S.win, 'This is how it stands', l.length ? `Land has changed hands in ${l.join(', ')}` : 'No land has changed hands'); return wait(4200, () => { simStop(); simDraw(); }); }
    k++; const { q, i } = x, vote = !q.cr && q.mk[0] === 'v', nm = q.cr ? sc(q.cr).name : ''; simCap(S.win, q.cr ? nm : vote ? `${name(q.mk.slice(2))}: ${q.t}` : q.t, q.cr ? q.who && q.act ? `${q.t}. ${whoName(q.who)} ${q.act}.` : q.t : vote ? 'election, most likely result' : q.x.split('. ')[0] + '.', q.side);
    if (vote) { M.stage(null); M.ground(landTo(i)); return wait(1500, next); }
    M.stage(null); M.ground(landTo(i)); M.show(CONF, false); wide = false; const pts = [...q.pins.map(p => [p[0], p[1]]), ...q.arrows.map(a => a.c[a.c.length - 1]), ...(q.land || []).flatMap(o => o.c.flatMap(([a, b, r]) => [[a - r / 80, b - r / 111], [a + r / 80, b + r / 111]]))], sm = small(), cam = M.view(q.v, pts, sm ? { left: 30, right: 80, top: 260, bottom: 60 } : { left: 90, right: 190, top: 190, bottom: 90 }), fly = still ? 0 : 1150;
    M.map.flyTo({ ...cam, duration: fly, essential: true });
    wait(fly + 60, () => {
      const n = Math.max(0, ...(q.land || []).map((o, j) => j * 1.2 + o.c.length * 1.5)), hold = still ? 2600 : n ? Math.min(7200, (n + 3.4) / 1.6 * 1000 + 500) : 3000, st = q.st || [];
      M.stage({ pins: q.pins.slice(0, 3), arrows: q.arrows, zone: q.zone, side: q.side, still, ring: q.ring, extra: q.extra || [], flows: q.flows, land: q.land, land0: landTo(i).filter(o => !q.end3 || !(all[o.i].cr === q.cr)), st: st.slice(0, 3), cls: st.slice(0, 3).map(mood), when: q.pins.map((_, j) => (1.2 + j * .5).toFixed(1)), z0: cam.zoom, free: 0, rate: 1.6 });
      wait(hold, () => { M.stage(null); M.ground(landTo(i + 1)); next(); });
    });
  };
  wait(1500, next);
}
const PJM = 168; // months on the time bar of the projects, 2027 to 2040
let barMode = '';
function timebar() { // the bar under the map runs through the past, or through the chosen horizon in the overview of crises
  const q = S.tab === 'projects', f = fut() || q, H = q ? PJM : S.hz, k = f ? 'f' + H : 'p';
  if (k !== barMode) { barMode = k; if (f && timer) play(); $('day').min = 0; $('day').max = f ? H - 1 : DAYS; $('day').value = f ? q ? S.pm : S.win : Math.round((Date.parse(S.date) - Date.parse(START)) / DAY); $('span').hidden = f; $('today').hidden = f; $('dayText').textContent = atNow() ? 'Today' : fmt(S.date);
    $('years').innerHTML = f ? Array.from({ length: Math.ceil(H / 12) - 1 }, (_, i) => `<span style="left:${(i + 1) * 12 / (H - 1) * 100}%">${q && i % 2 ? '' : 2028 + i}</span>`).join('') : YEARS; }
  if (f) { $('day').value = q ? S.pm : S.win; $('dayText').textContent = shortMon(q ? S.pm : S.win); } if (!timer) $('play').textContent = simT ? '❚❚' : '▶';
}
let timer = null;
function play() { if (timer) { clearInterval(timer); timer = null; $('play').textContent = '▶'; return; } if (atNow()) setDate(START); $('play').textContent = '❚❚'; timer = setInterval(() => { const step = S.date < '2022-04-10' ? 4 : S.date < '2022-12-01' ? 7 : S.date < '2025-12-25' ? 21 : 4; setDate(plus(S.date, step)); if (atNow()) play(); }, 420); }

const LN = new Map();
function search(q) {
  const n = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), k = n(q.trim()), o = [], L = x => LN.get(x) ?? (LN.set(x, lang === 'en' ? [n(x)] : [n(x), n(tr(x))]), LN.get(x)), has = x => L(x).some(y => y.includes(k)), first = x => L(x).some(y => y.startsWith(k)); // finds the English and the translated name
  if (!k) { $('found').hidden = true; return; }
  for (const id in countries) if (has(countries[id].n) || id.toLowerCase() === k) o.push([first(countries[id].n) ? 0 : 1, `data-iso="${id}"`, `${flag(id)} ${tr(countries[id].n)}`.trim(), bandOf(score(id, S.date)).name]);
  Object.keys(TERR).forEach(t => has(t) && o.push([1, `data-terr="${esc(t)}"`, t, 'Disputed territory']));
  CONFLICTS.forEach(c => has(c.name) && o.push([1, `data-conf="${c.id}"`, c.name, 'Conflict'])); PACTS.forEach(p => has(p.name) && o.push([1, `data-pi="${p.id}"`, p.name, 'Alliance']));
  for (const [i, g] of Object.entries(GA)) if (has(g.n) || n(decodeURIComponent(g.u).replaceAll('_', ' ')).includes(k)) o.push([1, `data-gr="${i}"`, g.n, GKIND[g.k]]);
  for (const q of PROJECTS) if (has(q.n) || has(q.s)) o.push([2, `data-pj="${q.id}"`, q.s, 'Project']);
  for (const [key, arr] of [...Object.entries(SETS), ['route', ROUTES]]) arr.forEach((x, i) => has(x.name) && o.push([2, `data-go="${key}:${i}"`, x.name, key === 'route' ? ROUTE_NAME[x.type] : { bases: 'Base', ports: 'Port', strategic: 'Strategic site', chokes: 'Strait', resources: 'Resource', fleets: 'Fleet' }[key]]));
  for (const m in MIN) if (has(MIN[m].n)) o.push([1, `data-min="${m}"`, MIN[m].n, 'Raw material']);
  HYBS.forEach(h => has(h.t) && o.push([2, `data-hy="${h.i}"`, h.t, 'Hybrid attack']));
  cities.forEach(c => first(c[2]) && o.push([3 + c[3] / 10, `data-at="${c[0]},${c[1]}"`, c[2], c[4] ? 'Capital' : 'City']));
  o.sort((a, b) => a[0] - b[0]); $('found').innerHTML = o.slice(0, 14).map(x => `<button ${x[1]}><span>${esc(x[2])}</span><small>${esc(x[3])}</small></button>`).join('') || '<p class="empty">Nothing found.</p>'; $('found').hidden = false;
}
function about() {
  $('about').innerHTML = `<button class="x" data-act="closeabout" aria-label="Close">×</button><h2>Data and method</h2>
  <h3>How fresh it is</h3><ul><li>Ukrainian front: ${front ? `${fmt(front.updated)} ${when(front.updated)}` : 'not available'}${S.frontLive ? ', loaded live from DeepStateMap' : ', saved copy'}</li><li>Election calendar: ${fmt(calendar.updated)}</li><li>Headlines: ${feed.updated ? `${fmt(feed.updated)} ${when(feed.updated)}` : 'not available'}</li><li>Events: automatic archive from ${monName(months[0])}, ${months.length} months</li><li>Towns in the other wars: ${Object.keys(TW).length ? `${Object.keys(TW).length} maps, each read again when it changes, the newest from ${fmt(Object.values(TW).map(w => w.edited).sort().at(-1))}` : 'loading'}</li><li>Conflict summaries, alignment, elections and scenarios: written on ${fmt(AS_OF)}</li></ul>
  <h3>Alignment score</h3><p>Each country gets the sum of dated components: treaties and partnerships, three indicators that are the same for everyone (the UN vote of 2 March 2022, sanctions on Russia, foreign bases), and written adjustments with a reason. The total runs from −100 to +100 and is divided into seven bands. −100 is reserved for states openly at war with Ukraine or a NATO member. The weights are an editorial judgement. The score describes political and military proximity, it does not predict who would fight.</p>
  <h3>Limits</h3><ul><li>Control in wars other than Ukraine is drawn from single towns. Colours follow the same scale as the countries: a government keeps the colour of its country, others take the colour of their bloc, groups outside the blocs stay white. Patterns tell groups apart. Every spot takes the colour of the nearest known town, so the edges are only approximate. Volunteers keep these maps up to date at different speeds, the date is stated at each war.</li><li>Eastern Congo is drawn from dated reports about towns, because no map of it may be reused. Where nobody maps control at all, whole provinces are hatched.</li><li>Deaths: a figure counts as independent only if it does not come from a party to the war. Numbers from armies, ministries, armed groups such as Hamas and media run by a state are marked as claims. Automatic events follow the same rule by key words and can miss a case.</li><li>The history of the Ukrainian front uses DeepStateMap from 3 April 2022 and Wikipedia maps for the weeks before. It has a step of five to fourteen days.</li><li>Pipelines and data cables follow published courses. Sea lanes are the shortest ways for ships, arrows and most planned projects are schematic. Fleet positions are sea areas published by USNI News.</li><li>Zones at sea come from Marine Regions and are simplified. A few claims, for example the Turkish one and the sea off Essequibo, are drawn approximately.</li><li>Areas of raw materials: solid outlines come from geological maps, dashed ones are drawn around known mines and deposits by this site. They show where a raw material occurs, not how much of it is there.</li><li>Shares of raw materials are estimates of the US Geological Survey for 2025. Fuel reserves are older, the year is stated.</li><li>Hybrid attacks are selected cases. “Not proven” means that no government or court has blamed anybody.</li><li>Reasons for the timing, links between crises and shifts of the blocs are editorial reasoning, not forecasts.</li><li>Automatic events are sorted by a script that reads place, type and casualties from text. Follow the source before relying on them.</li><li>Borders and hatching do not express a view on sovereignty. Crimea is shown as Ukrainian territory under Russian occupation.</li><li>All translations are made by AI and can contain mistakes. Names of cables, pipelines and units and the headlines stay in the original. The English text is the one that counts.</li></ul>
  <h3>Sources</h3><p>DeepStateMap, ISW and Critical Threats, International Crisis Group, USNI News, Wikipedia with its town-by-town war maps and its portal of current events (CC BY-SA 4.0), Global Energy Monitor for oil and gas pipelines (CC BY 4.0), TeleGeography for data cables (CC BY-NC-SA 3.0), OCHA for the lines in Gaza, searoute for sea lanes, Natural Earth, Marine Regions (CC BY 4.0), USGS Mineral Commodity Summaries 2026, Professional Paper 1802, assessments of copper and potash and compilations of coalfields and mineral industries, PRIO Petroleum Dataset 1.2 (Lujala, Rød and Thieme 2007), Open database on global coal and metal mine production (Jasansky et al., CC BY 4.0), Our World in Data (Energy Institute, EIA), World Nuclear Association, SIPRI spending data via Wikipedia, FAS warhead estimates via Wikipedia, OpenStreetMap through OpenFreeMap, elevation and sea depth from Terrain Tiles (SRTM, GEBCO, ETOPO1 and others), plus the services named at each item.</p>`;
  $('about').showModal();
}

// ---------------------------------------------------------------- start
const DAYS = Math.round((Date.parse(TODAY) - Date.parse(START)) / DAY), YEARS = Array.from({ length: +TODAY.slice(0, 4) - 2022 }, (_, i) => `<span style="left:${(Date.parse(`${2023 + i}-01-01`) - Date.parse(START)) / DAY / DAYS * 100}%">${2023 + i}</span>`).join('');
const small = () => innerWidth < 820;
const HOV = { bases: i => BASES[i].name, ports: i => PORTS[i].name, strategic: i => STRATEGIC[i].name, resources: i => RESOURCES[i].name, chokes: i => CHOKES[i].name, fleets: i => FLEETS[i].name };
weigh();
const M = await createMap('map', { data: { world, control, countries, cities, defacto, geonames }, view: { c: small() ? [35, 38] : [32, 34], z: small() ? 1.6 : 2.15 }, on: {
  cursor: () => S.tab === 'planner' && S.tool ? 'crosshair' : '',
  hover(top, land, p) {
    const tip = $('tip'); if (S.story || !top || matchMedia('(hover:none)').matches) { tip.hidden = true; return; }
    const area = top.layer.id === 'ar-fill' && S.tab !== 'resources' ? top.properties : null, l = area && land ? 'land' : top.layer.id, pr = top.properties; let h = '';
    if (HOV[l]) h = `<b>${esc(HOV[l](pr.i))}</b>`; else if (l.startsWith('pj')) h = `<b>${esc(pr.n)}</b><small>${pct(pr.p)} finished by ${shortMon(pjAt())}</small>`; else if (l.startsWith('rt-')) h = `<b>${esc(pr.name)}</b><small>${ROUTE_NAME[pr.type]}, ${ST[pr.status].toLowerCase()}</small>`;
    else if (l === 'tw-dot') { const p = TW[pr.c].pts[pr.i]; h = `<b>${esc(p[4] || TKIND[p[3]])}</b><small>${esc(twName(pr.c, holder(p, S.date)))}</small>`; } else if (l === 'tw-fill' || l === 'tw-mix') h = `<b>${pr.who === 'mix' ? pr.c === 'gaza' ? 'Between the Yellow and the Orange Line' : 'Contested or shared' : esc(twName(pr.c, pr.who))}</b><small>${flag(land)} ${esc(name(land))}, area of the nearest known town</small>`; else if (l === 'occ-ukr') h = '<b>Held by Ukraine</b><small>Kursk region</small>'; else if (l === 'af-fill') h = `<b>${esc(pr.l)}</b><small>${flag(land)} ${esc(name(land))}, ${AFF[pr.k][0].toLowerCase()}</small>`;
    else if (l.startsWith('nt-')) h = `<b>${esc(pr.n)}</b><small>${{ gas: 'Gas pipeline', oil: 'Oil pipeline', cable: 'Data cable' }[pr.t]}${pr.s && pr.s !== 'operating' ? ', ' + esc(NETST[pr.s]) : ''}</small>`;
    else if (l === 'hybrid') h = `<b>${esc(pr.n)}</b><small>${HK[pr.kind]}</small>`; else if (l === 'dep') h = `<b>${esc(pr.n)}</b>${pr.note ? `<small>${esc(pr.note)}</small>` : ''}`; else if (l === 'zn-ov' || l === 'zn-jr' || l === 'sea-cont') h = `<b>${l === 'zn-jr' ? 'Shared by' : 'Claimed by'} ${JSON.parse(pr.w).map(name).map(esc).join(', ')}</b>`;
    else if (l === 'events') { const g = groups[pr.i]; if (!g) return; h = `<b>${esc(title(g.items[0]))}</b>${g.items.length > 1 ? `<small>and ${g.items.length - 1} more</small>` : `<small>${fmt(g.items[0].d)}</small>`}`; }
    else if (l.startsWith('conf') && fut()) h = `<b>${esc(pr.name)}</b><small>Click to open the scenario</small>`; else if (l.startsWith('conf')) h = `<b>${esc(pr.name)}</b><small>${atNow() ? `Intensity ${pr.level} of 5` : `Since ${CONFLICTS.find(c => c.id === pr.id)?.since}`}</small>`; else if (l === 'ax-poly') h = `<b>${esc(pr.t)}</b><small>${esc(pr.d)}</small>`;
    else if (l === 'units' || l === 'airfields') h = `<b>${esc(pr.n)}</b><small>Russian, DeepStateMap</small>`; else if (l === 'elect') h = `<b>${esc(name(pr.iso))}</b><small>${esc(pr.d)}</small>`;
    else if (l.startsWith('disp')) h = `<b>${esc(pr.name)}</b><small>${esc(pr.note)}</small>`; else if (l === 'dfc') h = `<b>${esc(name(pr.id))}</b><small>${bandOf(ownScore(pr.id)).name}, ${esc(DEFACTO[pr.id].rec)}</small>`; else if (l === 'occ' || l === 'pre') h = '<b>Occupied by Russia</b><small>Internationally part of Ukraine</small>';
    else if (l === 'ar-fill') h = `<b>${esc(pr.n)}</b><small>${pr.m ? `${mets(pr)}, ` : ''}${akm(pr.a)}, ${areaKind(pr)}${land ? `<br>${flag(land)} ${esc(name(land))}${S.min && MD ? `, ${mVal(S.min, land) || 'under .1'} % of the world` : ''}` : ''}</small>`;
    else if (land && S.tab === 'resources' && MD) { const v = S.min ? mVal(S.min, land) : 0, w = S.min ? [] : wealth(land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${S.min ? v ? `${v} % of the world’s ${minMode(S.min) === 'r' ? 'reserves' : 'production'}` : 'No figure' : w.length ? w.slice(0, 9).map(m => MIN[m].n).join(', ') : 'Under 5 % of everything'}</small>`; }
    else if (land && S.tab === 'alliances' && S.pacts.length) { const ks = memberOf(SOV[land] || land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${ks.length ? ks.map(k => esc(PACTS.find(p => p.id === k).name)).join('<br>') : 'In none of the selected treaties'}</small>`; }
    else if (land && S.tab === 'elections' && S.elv === 'all') { const n = calNext(land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${n ? `${esc(elType(n))}, ${calFmt(n[0])}` : esc(calendar.c[land]?.note || 'No date set')}</small>`; }
    else if (land && fut()) { const q = pulled(S.win)[SOV[land] || land] || []; h = `<b>${flag(land)} ${esc(name(land))}</b><small>${q.length ? q.map(k => `${esc(sc(k.id).name)}, ${{ fight: 'at war', treaty: 'bound by treaty', support: 'support' }[k.k]}`).join('<br>') : 'Not drawn in'}</small>`; }
    else if (land) { const s = ownScore(land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${DISPUTED[land] ? 'Disputed status' : `${bandOf(s).name}, ${signed(s)}`}</small>`; }
    if (area && land && h) h += `<small class="ta">${esc(MIN[area.m || S.min].n)}: ${esc(area.n)}</small>`;
    if (!h) { tip.hidden = true; return; } tip.innerHTML = h; tip.hidden = false; const w = $('map').clientWidth; tip.style.left = Math.min(p.x + 14, w - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(6, p.y - tip.offsetHeight - 10) + 'px';
  },
  click(l, pr, ll, land) {
    $('tip').hidden = true; if (S.story) return; if (S.tab === 'planner' && S.tool) return planClick(l, pr, ll, land); if (!l) return;
    if (l === 'events') { const g = groups[pr.i]; return M.popup(g.c, `<div class="many">${g.items.slice(0, 12).map(evHTML).join('')}</div>`); }
    if (l === 'hybrid') return hybPop(HYBS.find(h => h.i === pr.i)); if (l === 'dep') return M.popup(ll, `<h4>${esc(pr.n)}</h4>${pr.note ? `<p>${esc(pr.note)}</p>` : ''}`); if (l === 'zn-ov' || l === 'zn-jr' || l === 'sea-cont') return zonePop(pr, ll);
    if (l.startsWith('conf')) return fut() ? scenario(pr.id) : conflict(pr.id); if (l === 'elect') return election(pr.iso); if (l.startsWith('pj')) return project(pr.id, false); if (l === 'tw-dot') return townPop(pr, ll); if (l.startsWith('nt-')) return netPop(pr, ll); if (POP[l]) return pop(l, pr.i, SETS[l][pr.i].c); if (l.startsWith('rt-')) return pop('route', pr.i, ll);
    if (l === 'ax-poly') { if (pr.conf) return conflict(pr.conf, false); return M.popup(ll, `<h4>${esc(pr.t)}</h4>`); }
    if (l === 'units' || l === 'airfields') return M.popup(ll, `<h4>${esc(pr.n)}</h4><p class="note">Position published by DeepStateMap</p>`);
    if (l === 'dfc') return country(pr.id, false); if (l.startsWith('disp')) return territory(pr.name, false);
    if (l === 'af-fill') { const ids = AREA_GROUP[`${pr.c}:${pr.k}`]; return ids ? group(ids[0], { c: pr.c, l: pr.l, ids }) : conflict(pr.c, false); } if (l === 'tw-fill' || l === 'tw-mix') return pr.who === 'mix' ? CONFLICTS.some(c => c.id === pr.c) ? conflict(pr.c, false) : country(land, false) : sideOpen(pr.c, pr.who, land); if (l === 'occ-ukr') return M.popup(ll, '<h4>Held by Ukraine</h4><p>The Ukrainian incursion into the Kursk region began on 6 August 2024. Russia had retaken almost all of it by the end of April 2025.</p>');
    if (l === 'occ' || l === 'pre') return territory(l === 'pre' && ll.lat < 46.3 ? 'Crimea' : 'Occupied regions of Ukraine', false);
    if (l === 'plan-pts') return; if (land) return country(land, false); if (l === 'ar-fill') return M.popup(ll, `<h4>${esc(pr.n)}</h4><p>${mets(pr)}, ${akm(pr.a)}, ${areaKind(pr)}</p>${pr.x ? `<p>${esc(pr.x)}.</p>` : ''}${newSrc(pr)}<p><button class="lk" data-min="${pr.m || S.min}">Who has it and who needs it</button></p>`);
  }
} });
$('loading').remove();
layerPanel(); timebar();
groupsOn(S.grp);
const fresh = () => { $('freshText').textContent = front ? `Front ${fmt(front.updated).slice(0, 5)}, news ${feed.updated ? (feed.updated.slice(0, 10) === TODAY ? when(feed.updated) : fmt(feed.updated).slice(0, 5)) : '–'}` : 'Data and method'; $('fresh').classList.toggle('live', S.frontLive); };
phone(); fresh(); setDate(TODAY); languages(); list(); setTimeout(() => { sim(); mlReady = true; warm(); if (['live', 'scenarios'].includes(S.tab) && !S.story) list(); $('predict').disabled = false; }, 350); if (!small()) document.body.classList.add('left-open');

document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-iso]'); if (!e.target.closest('.find')) $('found').hidden = true; if (!b) return; const d = b.dataset; if (b.closest('#found')) $('q').value = '';
  if (d.fold) return document.body.classList.remove('left-open'); if (d.tab) return b.classList.contains('on') && small() ? document.body.classList.toggle('left-open') : tab(d.tab);
  if (d.v && b.parentElement.dataset.seg) { S[b.parentElement.dataset.seg] = d.v; if (b.parentElement.dataset.seg === 'shade') { store.set('shade', d.v); S.band = null; paint(); } return list(); }
  if (d.ev) { showEvent(shown[d.ev]); if (small()) document.body.classList.remove('left-open'); return; }
  if (d.terr) { $('found').hidden = true; return territory(d.terr, true); } if (d.iso) { $('found').hidden = true; return country(d.iso); } if (d.conf) { $('found').hidden = true; return conflict(d.conf); } if (d.el) return election(d.el);
  if (d.pact) { $('found').hidden = true; const y = $('list').scrollTop, was = S.pacts.length, inList = b.closest('#list'); if (S.tab !== 'alliances') tab('alliances'); if (!inList && small()) close(); S.pacts = inList ? (S.pacts.includes(d.pact) ? S.pacts.filter(x => x !== d.pact) : [...S.pacts, d.pact]) : [d.pact]; list(); paint(); $('list').scrollTop = inList && was ? y : 0; return; }
  if (d.pset) { S.pacts = [...PSET[d.pset][1]()]; list(); paint(); $('list').scrollTop = 0; return; }
  if (d.elv) { S.elv = d.elv; list(); paint(); $('list').scrollTop = 0; return; }
  if (d.pi) { $('found').hidden = true; return pactInfo(d.pi); } if (d.padd) { S.pacts.push(d.padd); list(); return pactInfo(d.padd); }
  if (d.zn) { const [b0, i] = d.zn.split(':'), q = ZC[b0][+i].properties; if (small()) document.body.classList.add('peek'); return M.fly(q.k === 'an' ? [q.c[0], -72] : q.c, q.small ? 7 : q.k === 'l' ? 5.2 : q.a > 4e5 || q.k === 'an' ? 3 : 4.4); }
  if (d.min !== undefined) { $('found').hidden = true; S.min = d.min; if (S.tab !== 'resources') { close(); tab('resources'); } else { list(); paint(); minDraw(); $('list').scrollTop = 0; } return; } if (d.mm) { S.mm = d.mm; list(); return paint(); } if (d.area) { const [c, a] = d.area.split(':'), [x, y] = c.split(',').map(Number); if (small()) document.body.classList.remove('left-open'); return M.fly([x, y], Math.max(2.2, Math.min(6.5, 9.6 - Math.log2(Math.sqrt(+a)) * .75))); }
  if (d.dep) { const [x, y] = d.dep.split(',').map(Number); if (small()) document.body.classList.remove('left-open'); return M.fly([x, y], 6); }
  if (d.hy) { $('found').hidden = true; const h = HYBS.find(x => x.i === +d.hy); if (small()) document.body.classList.remove('left-open'); setLayer('hybrid', true); M.fly(h.c, Math.max(M.map.getZoom(), 4.6)); return hybPop(h); }
  if (d.gr) { $('found').hidden = true; M.closePopup(); if (small()) document.body.classList.remove('left-open'); return group(d.gr); }
  if (d.pj) { $('found').hidden = true; if (small()) document.body.classList.remove('left-open'); return project(d.pj); } if (d.use) { S.use = { ...S.use, [d.use]: S.use[d.use] === false }; store.set('use', S.use); weigh(); return simDraw(); } if (d.pk) { S.pk = d.pk; return list(); } if (d.totab) return tab(d.totab);
  if (d.vf !== undefined) { const [i, k] = d.vf.split(':'); if (k) S.vf = { ...S.vf, [i]: +k }; else S.vf = {}; const at = S.story?.steps[S.story.i]?.mk; return playMain(at || (k ? 'v-' + i : undefined)); }
  if (d.act === 'vfoff') { S.vf = {}; return list(); }
  if (d.mlg) { if (S.story) { const i = S.story.steps.findIndex(q => q.mk === d.mlg); return i > 0 ? storyTo(i) : undefined; } return playMain(d.mlg); }
  if (d.st) return storyAct(d.st); if (d.pl) { const q = S.story.steps[S.story.i], p = q.pins[+d.pl], on = S.story.at !== +d.pl + ':' + S.story.i; S.story.at = on ? +d.pl + ':' + S.story.i : null; if (!on) return M.map.flyTo({ ...storyCam(q), duration: 1000, essential: true }); return M.map.flyTo({ center: [p[0], p[1]], zoom: closeZ(q), offset: small() ? [0, -$('map').clientHeight * .23] : [Math.min(224, innerWidth * .19), -40], duration: 1100, essential: true }); } if (d.nx) return storyOn(d.nx); if (d.sg) return storyTo(+d.sg); if (d.cr) { const y = storyChain(S.story.chain.slice(0, +d.cr + 1)); return storyGo(y.steps, y); } if (d.sch) return storyTo(S.story.steps.findIndex(x => x.ch === d.sch));
  if (d.hz) { simStop(); S.hz = +d.hz; return simDraw(); } if (d.combo !== undefined) { simStop(); S.picks = d.combo ? d.combo.split(',') : []; S.man = {}; S.win = 0; simDraw(); $('list').scrollTop = 0; return; } if (d.sm) { delete S.man[d.sm]; return simDraw(); }
  if (d.wm) { simStop(); S.win = +d.wm; return simDraw(); }
  if (d.so) { S.picks = S.picks.includes(d.so) ? S.picks.filter(x => x !== d.so) : [...S.picks, d.so]; delete S.man[d.so]; return simDraw(); }
  if (d.band) { S.band = S.band === d.band ? null : d.band; return paint(); }
  if (d.sc) { S.bloc = false; return scenario(d.sc); } if (d.ph !== undefined) { S.phase = +d.ph; list(); if (!S.bloc) axes(); return paint(); }
  if (d.what) { const [n, k] = d.what.split(':').map(Number), i = ELECTIONS[n].iso, on = S.what?.e === n && S.what.i === k; S.what = on ? null : { iso: i, e: n, i: k, v: ELECTIONS[n].whatIf[k][1] }; const y = $('detail').scrollTop; S.sel.t === 'country' ? country(i, false).then(() => $('detail').scrollTop = y) : election(i); return paint(); }
  if (d.go) { const [k, i] = d.go.split(':'); $('found').hidden = true; return goPlace(k, +i); } if (d.at) { $('found').hidden = true; return M.fly(d.at.split(',').map(Number), 7); }
  if (d.p) { groupsOn(S.grp.includes(d.p) ? S.grp.filter(x => x !== d.p) : [...S.grp, d.p]); return refresh(); } if (d.ga) { groupsOn(d.ga === 'all' ? Object.keys(GROUP) : []); return refresh(); }
  if (d.tool !== undefined) { S.tool = d.tool || null; S.from = null; hint(TOOLHINT[d.tool] || ''); if (small()) document.body.classList.remove('left-open'); return list(); } if (d.brush) { const [k, v] = d.brush.split(':'); S.brush[k] = v; return list(); }
  const act = { bloc() { S.bloc = !S.bloc; if (S.bloc) { worldView(); M.axes([]); if (small()) document.body.classList.remove('left-open'); } else { const [x, y, z] = S.scen.view; M.fly([x, y], small() ? z - 1 : z); axes(); } list(); paint(); }, simplay: simPlay, pjplay: pjPlay, main() { playMain(); }, story() { if (!S.scen && !S.picks.length) return playMain(); const y = S.scen ? storyScenario(S.scen) : storyCombo(); storyGo(y.steps, y); }, simthis() { S.picks = [S.scen.id]; S.man = {}; S.scen = null; S.win = 0; simDraw(); simPlay(); }, nopact() { S.pacts = []; list(); paint(); }, scback() { scenario(null); }, closeabout() { $('about').close(); }, undo() { if (past.length) { S.plan = JSON.parse(past.pop()); planDraw(); } }, clear() { snap(); S.plan = { sides: {}, arrows: [], pins: [] }; planDraw(); },
    fill() { snap(); for (const id in countries) if (!SOV[id] && !DISPUTED[id]) { const q = bandOf(ownScore(id)).id; if (q === 'blue' || q === 'red') S.plan.sides[id] = ['treaty', q]; else if (/light/.test(q)) S.plan.sides[id] = ['support', q.replace('light', '')]; } planDraw(); },
    toplan() { snap(); const p = S.scen.phases[S.phase], q = { sides: {}, arrows: p.arrows.map(a => ({ ...a })), pins: [] }; for (const r of ['support', 'treaty', 'fight']) for (const s of ['blue', 'red']) for (const i of p.roles[r]?.[s] || []) q.sides[i] = [r, s]; S.plan = q; tab('planner'); planDraw(); },
    export() { $('io').value = JSON.stringify(S.plan); $('io').select(); navigator.clipboard?.writeText($('io').value).then(() => hint('Copied to the clipboard.'), () => {}); },
    import() { try { const p = JSON.parse($('io').value); if (!p.sides || !Array.isArray(p.arrows) || !Array.isArray(p.pins)) throw 0; snap(); S.plan = p; planDraw(); } catch { hint('This is not an exported plan.'); } },
    ownreset() { delete S.own[SOV[S.sel.id] || S.sel.id]; delete MOVED[S.sel.id]; store.set('own', S.own); country(S.sel.id, false); paint(); } }[d.act]; if (act) act();
});
$('list').addEventListener('input', e => { if (e.target.id === 'wm') { simStop(); S.win = +e.target.value; simDraw(); $('wm').focus(); } });
$('list').addEventListener('change', e => { if (e.target.dataset.ss) { S.man[e.target.dataset.ss] = +e.target.value; return simDraw(); } if (e.target.id === 'pjmap') { S.pjmap = e.target.checked; return vis(); } if (e.target.id === 'chain') { S.likely = e.target.checked; return simDraw(); } if (e.target.id === 'elf') { S.elf = e.target.value; list(); return; } if (e.target.id === 'region') { S.region = e.target.value; list(); if (S.region) { const b = REG[S.region][1]; M.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 20 }); } } });
$('detail').addEventListener('input', e => { const q = e.target.dataset.ix; if (q) { const [c, k] = q.split(':'), ix = INDEX[c].find(x => x.id === k), v = +e.target.value; (MOVED[c] ??= {})[k] = v; $('gv-' + k).textContent = v; $('ge-' + k).textContent = `${ixNote(ix, v)} ${name(c)} is now at ${signed(ownScore(c))}, ${bandOf(ownScore(c)).name}.`; return paint(); } if (e.target.id === 'own') { S.own[SOV[S.sel.id] || S.sel.id] = +e.target.value; store.set('own', S.own); e.target.parentElement.querySelector('output').textContent = signed(+e.target.value); paint(); } });
const cvAt = (e, c) => Math.max(0, Math.min(S.hz - 1, Math.round((e.clientX - c.getBoundingClientRect().left) / c.clientWidth * (S.hz - 1))));
$('list').addEventListener('pointermove', e => { const c = e.target.closest('[data-cv]'); if (!c || !$('cvt')) return; const k = cvAt(e, c), id = c.dataset.cv, R = sim(), x = k / (S.hz - 1) * 320, l = c.querySelector('.cu'); l.setAttribute('x1', x); l.setAttribute('x2', x); c.parentElement.querySelector('.cp b')?.replaceChildren(pct(R.now.flare(id, k + 1))); c.parentElement.querySelector('.cp small')?.replaceChildren(`by ${shortMon(k)}`); });
$('list').addEventListener('click', e => { const c = e.target.closest('[data-cv]'); if (c) { simStop(); S.win = cvAt(e, c); simDraw(); } });
$('list').addEventListener('pointerout', e => { const c = e.target.closest('[data-cv]'); if (c && !c.contains(e.relatedTarget) && fut()) { const id = c.dataset.cv, R = sim(), H = S.hz, a = R.base.flare(id, H), b = R.now.flare(id, H); c.parentElement.querySelector('.cp b')?.replaceChildren(pct(b)); c.parentElement.querySelector('.cp small')?.replaceChildren(b - a >= .03 ? `was ${n100(a)} %` : word(b)); } });
$('detail').addEventListener('pointermove', e => { const c = e.target.closest('.chart'); if (!c) return; const p = JSON.parse(c.dataset.pts), r = c.querySelector('svg').getBoundingClientRect(), i = Math.max(0, Math.min(p.length - 1, Math.round((e.clientX - r.left) / r.width * (p.length - 1)))), l = c.querySelector('.cur'), x = 4 + i / (p.length - 1) * 312; l.setAttribute('x1', x); l.setAttribute('x2', x); l.removeAttribute('hidden'); c.querySelector('output').textContent = `${fmt(p[i][0]).slice(3)}: ${p[i][1]}`; });
$('detail').addEventListener('change', e => { if (e.target.dataset.ix && S.sel?.t === 'country') { const y = $('detail').scrollTop; country(S.sel.id, false).then(() => $('detail').scrollTop = y); } });
$('layers').addEventListener('change', e => { if (e.target.id === 'arm') { S.min = e.target.value; if (S.min && !LAYER.areas) setLayer('areas', true); if (S.tab === 'resources') { list(); minDraw(); } vis(); paint(); return; } if (e.target.dataset.layer) { setLayer(e.target.dataset.layer, e.target.checked); vis(); paint(); } });
$('layersBtn').onclick = () => { const o = $('layers').hidden; $('layers').hidden = !o; $('layersBtn').setAttribute('aria-expanded', o); };
$('closeRight').onclick = close; $('story').onclick = e => { if (S.story && !S.story.ready && !e.target.closest('button')) storyNext(); }; $('play').onclick = () => S.tab === 'projects' ? pjPlay() : fut() ? simPlay() : play(); $('today').onclick = () => { if (timer) play(); setDate(TODAY); }; $('fresh').onclick = about;
$('day').oninput = e => { if (S.tab === 'projects') { simStop(); return pjStep(+e.target.value); } if (fut()) { simStop(); S.win = +e.target.value; return simDraw(); } setDate(plus(START, +e.target.value)); }; $('span').onchange = e => { S.span = +e.target.value; refresh(); };
$('q').oninput = e => search(e.target.value); $('q').onfocus = e => search(e.target.value); $('q').onkeydown = e => { if (e.key === 'Enter') $('found').querySelector('button')?.click(); if (e.key === 'Escape') $('found').hidden = true; };
$('home').onclick = e => { e.preventDefault(); close(); M.closePopup(); M.fly([32, 34], small() ? 1.6 : 2.15); };
addEventListener('keydown', e => { if (S.story) { if (e.key === 'Escape') return storyEnd(); if (['ArrowRight', ' ', 'Enter'].includes(e.key) && !e.target.closest?.('button')) { e.preventDefault(); return storyNext(); } if (e.key === 'ArrowLeft' && S.story.i) return storyTo(S.story.i - 1); return; } if (e.key === 'Escape') { if (S.from) { S.from = null; hint(TOOLHINT.arrow); } else if (!$('right').hidden) close(); } });

// ---------------------------------------------------------------- live data while the page is open
function fromDeepState(d) { // same reading of the map as scripts/update.py, straight from the source
  const o = { occupied: [], pre2022: [], contested: [], other: [], arrows: [], units: [], airfields: [], changes: front?.changes || [], id: d.id, updated: new Date(d.id * 1000).toISOString() };
  for (const f of d.map.features) for (const g of f.geometry.geometries || [f.geometry]) { const p = f.properties, n = p.name || '';
    if (g.type === 'Polygon') { const c = (p.fill || '').toLowerCase(), r = g.coordinates.map(q => q.map(x => [x[0], x[1]])), l = n.toLowerCase(); if (c === '#a52714') o.occupied.push(r); else if (c === '#880e4f') o.pre2022.push(r); else if (c === '#bcaaa4' || c === '#bdbdbd') o.contested.push(r); else for (const [k, t] of [['transnistria', 'Transnistria'], ['tskhinvali', 'South Ossetia'], ['abkhazia', 'Abkhazia']]) if (l.includes(k)) o.other.push({ name: t, c: r }); }
    else if (g.type === 'Point') { const i = /icon=([\w-]+)/.exec(p.description || '')?.[1] || '', q = n.split('///').map(x => x.replace(/\s+/g, ' ').trim()), en = q.slice(1).find(x => x && !x.startsWith('geoJSON')) || q[0], [x, y] = g.coordinates; if (i.startsWith('arrow_')) o.arrows.push([x, y, +i.slice(6) * 22.5 % 360]); else if (i === 'enemy' || i === 'headquarter') o.units.push([x, y, i === 'enemy' ? 'unit' : 'hq', en]); else if (i === 'airport') o.airfields.push([x, y, en.split(/\.|\(/)[0].trim()]); } }
  return o;
}
async function live() {
  try { const r = await fetch('https://deepstatemap.live/api/history/last', { signal: AbortSignal.timeout(20000) }), d = await r.json(), f = fromDeepState(d); if (f.occupied.length > 2) { const change = !front || d.id !== front.id; front = f; S.frontLive = true; if (atNow() && change) refresh(); } } catch { /* the saved copy stays */ }
  try { const n = await json('data/feed.json?' + Math.floor(Date.now() / 3e5)); if (n.updated !== feed.updated) { feed = n; if (S.tab === 'live') list(); } } catch { /* offline */ }
  fresh();
}
// ---- the choice of language. The page starts again in the new language and opens what was open.
const OPENER = { country: 'iso', conflict: 'conf', group: 'gr', project: 'pj', territory: 'terr', pact: 'pi' };
function languages() {
  const s = $('lang'); s.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}" lang="${k}"${k === lang ? ' selected' : ''}>${v}</option>`).join(''); $('langNow').innerHTML = `<i>${lang.toUpperCase()}</i><i>${LANGS[lang]}</i>`;
  s.onchange = () => { store.set('lang', s.value); try { sessionStorage.setItem('ww3-back', JSON.stringify({ tab: S.tab, t: OPENER[S.sel?.t], id: S.sel?.id })); } catch { /* private mode */ } location.replace(location.pathname); };
  const box = $('langBox'), home = box.parentElement, place = () => (small() ? document.querySelector('#tabs .mo') : home).append(box); addEventListener('resize', place); place(); box.addEventListener('click', e => e.stopPropagation());
  try { const b = JSON.parse(sessionStorage.getItem('ww3-back')); sessionStorage.removeItem('ww3-back'); if (b) setTimeout(() => { if (b.tab !== 'live') tab(b.tab); if (b.t && b.id) { const x = document.createElement('button'); x.dataset[b.t] = b.id; $('list').append(x); x.click(); x.remove(); } }, 60); } catch { /* private mode */ }
}
// a new version of the page replaces an old one that the browser still holds
async function version() { try { const { v } = await (await fetch('version.json', { cache: 'no-store' })).json(), mine = document.documentElement.dataset.v; if (v && mine && v !== mine && !S.story && new URLSearchParams(location.search).get('v') !== v) location.replace(`${location.pathname}?v=${v}`); } catch { /* offline */ } }
moreData();
version(); setInterval(version, 5 * 60e3);
live(); setInterval(live, 10 * 60e3);
