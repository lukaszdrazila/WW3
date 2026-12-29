import { createMap, LAYERS, ROUTE_COL, ROUTE_NAME, DEPTH } from './map.js';
import { iconURL, SIDE } from './icons.js';
import { PACTS, BANDS, bandOf, SOV, DISPUTED, factors, score, trend, nextBands, gradient, inPact, yearBefore, INDEX, DEFACTO, MOVED, indexValue } from './score.js';
import { TERR } from './content/disputed.js';
import { CONFLICTS, AXES, TOP, AS_OF } from './content/conflicts.js';
import { BASES, FLEETS, CHOKES, ROUTES, RES_TYPES, RESOURCES, PORTS, STRATEGIC } from './content/places.js';
import { ELECTIONS } from './content/elections.js';
import { SCENARIOS } from './content/scenarios.js';
import { WINDOWS, WIN_START, WIN_MONTHS, WIN_SRC, LINKS } from './content/windows.js';
import { PINFO, BIND } from './content/pacts-info.js';
import { simulate, mon, winAt, phaseAt, SPREAD } from './sim.js';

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

const [world, control, countries, cities, hist, months, disputes, geonames, calendar] = await Promise.all(['data/world.json', 'data/control.json', 'data/countries.json', 'data/cities.json', 'data/front-history.json', 'data/events/index.json', 'data/disputes.json', 'data/geonames.json', 'data/calendar.json'].map(json))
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

const S = { tab: 'live', date: TODAY, span: 7, feedKind: 'key', region: '', elv: 'key', elf: 'all', shade: store.get('shade', 'bands'), pacts: [], win: null, start: {}, chain: true, grp: store.get('grp', ['war', 'politics', 'terrain']), sel: null, scen: null, phase: 0, what: null, frontLive: false,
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
  if (S.tab === 'scenarios' && !S.scen && S.win !== null) { const n = pulled(S.win), hot = running(S.win).length; return Object.fromEntries(Object.keys(countries).map(i => { const l = n[i] || []; if (!hot) return [i, WCOL[Math.min(5, l.length)]]; const x = [...l].sort((a, b) => RANK[b.k] - RANK[a.k])[0]; return [i, x ? ROLE[x.k][x.q] : '#e6e7e1']; })); }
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
const sc = id => SCENARIOS.find(x => x.id === id), WCOL = ['#ecebe4', '#f6d58a', '#eda63f', '#d96a1b', '#a83410', '#6d1a08'];
const fut = () => S.tab === 'scenarios' && S.win !== null && !S.scen; // the view that runs into the future
let simKey = '', simVal = null; const NPH = Object.fromEntries(SCENARIOS.map(s => [s.id, s.phases.length]));
const sim = () => { const k = JSON.stringify([S.start, S.chain]); if (k !== simKey) { simKey = k; simVal = simulate(S.start, S.chain, NPH); } return simVal; };
const openAt = m => Object.keys(WINDOWS).filter(id => winAt(id, m));
const running = i => { const R = sim(); return R.ids.filter(id => R.start[id] !== undefined && i >= R.start[id]).map(id => ({ id, s: sc(id), p: phaseAt(R.start[id], i, NPH[id]) })); }; // crises under way and their phase
const defStart = id => { const top = Math.max(...WINDOWS[id].map(w => w.level)), f = WINDOWS[id].find(w => w.level === top).from; let i = 0; while (mon(i) < f) i++; return i; };
const RANK = { support: 1, treaty: 2, fight: 3 };
function pulled(i) { // country -> crises that draw it in, with the strongest role
  const n = {}, run = running(i), src = run.length ? run.map(r => [r.id, r.s.phases[r.p].roles, ['fight', 'treaty', 'support']]) : openAt(mon(i)).map(id => [id, sc(id).phases[1].roles, ['fight', 'treaty']]);
  for (const [id, r, ks] of src) for (const k of ks) for (const q of ['blue', 'red']) for (const c of r[k]?.[q] || []) { const l = (n[c] ??= []), old = l.find(x => x.id === id); if (!old) l.push({ id, k, q }); }
  return n;
}
function paint() {
  const ro = roles(), by = {}, pact = S.tab === 'alliances' && S.pacts.length, strip = {}, plain = !ro && !pact && !LAYER.colours && !S.what; let used = false;
  for (const id in countries) {
    const base = SOV[id] || id;
    if (plain) { by[id] = '#d9dcd3'; continue; }
    if (DISPUTED[id]) { by[id] = id === 'ATA' ? '#dfe5e6' : '#d5d2c6'; continue; }
    if (ro) { by[id] = ro[base] || '#e6e7e1'; continue; }
    if (pact) { const m = memberOf(base); by[id] = m.length === 1 ? PCOL[m[0]] : '#e3e5df'; if (m.length > 1) { strip[id] = m.map(x => PCOL[x]); used = true; } continue; }
    const s = ownScore(id); let col = S.shade === 'gradient' ? gradient(s) : S.shade === 'trend' ? TREND(trend(id, S.date)) : bandOf(s).fill;
    if (S.band && bandOf(s).id !== S.band) col = '#c5cac8';
    by[id] = col;
  }
  M.colors(by); M.land(plain && LAYER.depth ? 0 : 1); M.stripes(used ? strip : null); M.members(S.what ? [S.what.iso] : S.sel?.t === 'pact' ? PACTS.find(x => x.id === S.sel.id).members.filter(i => inPact(PACTS.find(x => x.id === S.sel.id), i, S.date)) : []); legend(plain);
}
function legend(plain) {
  const ro = roles(); let h = ''; $('legend').hidden = !!plain; if (plain) return;
  if (ro && S.tab === 'elections') h = `<div class="plg">${ECOL.map(x => `<span><i style="background:${x[1]}"></i>${x[2]}</span>`).join('')}<span><i style="background:#8f98a0"></i>no date</span></div><small>Time to the next national election</small>`;
  else if (ro && fut() && running(S.win).length) h = `<div class="lg3">${['fight', 'treaty', 'support'].map(r => `<span><i style="background:${ROLE[r].blue}"></i><i style="background:${ROLE[r].red}"></i>${{ fight: 'At war', treaty: 'Bound by treaty', support: 'Support' }[r]}</span>`).join('')}</div><small><i class="ln" style="background:#b45f06"></i> Raises the risk elsewhere. Rings: risk index, red once broken out</small>`;
  else if (ro && S.tab === 'scenarios' && !S.scen) h = `<div class="scale">${WCOL.slice(0, 6).map(c => `<span style="background:${c}"></span>`).join('')}</div><div class="ends"><span>0 crises</span><span>5 or more</span></div><small>Crises that would pull the country in, ${monName(mon(S.win))}</small>`;
  else if (ro) { const n = S.scen?.sides && S.tab === 'scenarios' ? S.scen.sides : ['Blue side', 'Red side']; h = `<div class="lg3">${['fight', 'treaty', 'support'].map(r => `<span><i style="background:${ROLE[r].blue}"></i><i style="background:${ROLE[r].red}"></i>${{ fight: 'At war', treaty: 'Bound by treaty', support: 'Support' }[r]}</span>`).join('')}</div><small>${esc(n[0])} and ${esc(n[1])}</small>`; }
  else if (S.tab === 'alliances' && S.pacts.length) h = `<div class="plg">${S.pacts.slice(0, 8).map(k => `<button data-pi="${k}"><i style="background:${PCOL[k]}"></i>${esc(PACTS.find(p => p.id === k).name)}</button>`).join('')}${S.pacts.length > 8 ? `<span>and ${S.pacts.length - 8} more</span>` : ''}</div><small>Stripes mark countries in several of them. </small><button class="lk" data-act="nopact">Back to alignment</button>`;
  else if (S.shade === 'trend') h = `<div class="scale">${[-20, -8, -2, 0, 2, 8, 20].map(v => `<span style="background:${TREND(v)}"></span>`).join('')}</div><div class="ends"><span>Moved towards red</span><span>12 months</span><span>Moved towards blue</span></div>`;
  else if (S.shade === 'gradient') h = `<div class="grad" style="background:linear-gradient(90deg,${[-100, -60, -35, -15, 0, 15, 38, 65, 100].map(gradient).join(',')})"></div><div class="ends"><span>−100 red</span><span>0</span><span>+100 blue</span></div>`;
  else h = `<div class="bands">${BANDS.map(b => `<button data-band="${b.id}" class="${S.band === b.id ? 'on' : ''}" title="${esc(b.text)}"><i style="background:${b.fill}"></i>${b.name.replace(' ', '<br>')}</button>`).join('')}</div>`;
  $('legend').innerHTML = h;
}

// ---------------------------------------------------------------- events
const cache = {}; const KIND = { strike: 'Strike', ground: 'Ground fighting', naval: 'Naval incident', attack: 'Attack', diplomacy: 'Diplomacy', politics: 'Politics', other: 'Other', news: 'Headline', front: 'Front line' };
async function month(m) { if (!months.includes(m)) return []; return cache[m] ??= json(`data/events/${m}.json`).then(a => a.map(e => ({ d: e[0], k: e[1], c: [e[2], e[3]], p: e[4], iso: e[5] ? [e[5]] : [], topic: e[6], kill: e[7], inj: e[8], side: e[9], s: e[10], u: e[11], auto: 1 }))).catch(() => []); }
async function eventsBetween(a, b) { const ms = new Set(); for (let t = a.slice(0, 7); t <= b.slice(0, 7);) { ms.add(t); const [y, m] = t.split('-').map(Number); t = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`; } return (await Promise.all([...ms].map(month))).flat().filter(e => e.d >= a && e.d <= b); }
const REG = { eu: ['Europe', [-25, 34, 60, 82]], me: ['Middle East', [25, 11, 64, 42]], as: ['Asia and Pacific', [60, -50, 180, 60]], af: ['Africa', [-20, -36, 52, 24]], am: ['Americas', [-170, -57, -32, 75]] };
const inReg = c => { if (!S.region) return true; const b = REG[S.region][1]; return c && c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3]; };
const toll = e => [e.kill && `${e.kill} killed`, e.inj && `${e.inj} injured`].filter(Boolean).join(', ');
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
  const live = atNow(), h = [...hist].reverse().find(x => x.d <= S.date);
  M.front(live && front ? front : h ? { pre2022: h.p, occupied: h.o } : null);
  M.conflicts(S.date >= '2026-12-01' && !['scenarios', 'planner', 'elections'].includes(S.tab) ? CONFLICTS : []);
  axes(); vis(); paint(); if (S.tab === 'live') list(); if (S.sel?.t === 'country') country(S.sel.id, false);
}
function axes() {
  if (S.tab === 'scenarios' && S.scen) { M.conflicts([]); return M.axes(S.scen.phases[S.phase].arrows); }
  if (fut()) {
    const R = sim(), i = S.win, run = running(i), at = id => sc(id).view.slice(0, 2);
    M.conflicts(R.ids.map(id => ({ id, name: `${sc(id).name}, ${R.risk[id][i] === 100 ? 'under way' : R.risk[id][i]}`, c: at(id), level: 1 + R.risk[id][i] / 22, col: R.risk[id][i] === 100 ? '#d01525' : '#c77400' })));
    return M.axes([...(run.length ? run.flatMap(r => r.s.phases[r.p].arrows.map(a => ({ ...a, t: '' }))) : openAt(mon(i)).flatMap(id => sc(id).phases[1].arrows)), ...R.ids.flatMap(id => R.add[id][i].filter(x => x.v >= 5).map(x => ({ side: 'link', kind: 'air', c: [at(x.from), at(id)], t: `+${x.v}` })))]);
  }
  if (S.tab === 'scenarios') M.conflicts([]);
  if (['planner', 'elections'].includes(S.tab)) return M.axes([]);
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
    return `<div class="head"><h2>What is happening</h2><div class="seg wide" data-seg="feedKind">${[['key', 'Key events'], ['all', 'All events'], ['news', 'Headlines'], ['front', 'Front']].map(([k, t]) => `<button data-v="${k}" class="${S.feedKind === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <select id="region" aria-label="Region"><option value="">Whole world</option>${Object.entries(REG).map(([k, v]) => `<option value="${k}" ${S.region === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
      <p class="note">${{ key: (S.top || []).length ? 'Hand-written summaries with a source.' : 'Largest events of the period, sorted automatically.', all: 'Machine-sorted from Wikipedia’s daily events portal. Place, type and casualties are read automatically and can be wrong.', news: `Latest headlines from ${feed.sources.length} news services, updated ${feed.updated ? fmt(feed.updated) + ' ' + when(feed.updated) : ''}.`, front: 'Changes of the front line as reported by DeepStateMap.' }[S.feedKind]}</p></div>${h || `<p class="empty">Nothing recorded for this period. ${S.date < '2026-01-01' ? 'The event archive starts in January 2026. For earlier dates the map shows the Ukrainian front and alliances.' : 'Try a longer period or another region.'}</p>`}`;
  },
  conflicts() {
    return `<div class="head"><h2>Conflicts and flashpoints</h2><p class="note">State of play on ${fmt(AS_OF)}. The bars show intensity, the arrow the direction of the last weeks.</p></div>` + [...CONFLICTS].sort((a, b) => b.level - a.level).map(c => `<button class="row" data-conf="${c.id}"><span class="lvl" aria-label="Intensity ${c.level} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= c.level ? 'f' : ''}"></i>`).join('')}</span><span class="grow"><b>${esc(c.name)}</b><small>${esc(c.now.split('. ')[0])}.</small></span><span class="tr ${c.trend}">${c.trend === 'up' ? '↗' : '→'}</span></button>`).join('');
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
  scenarios() {
    const s = S.scen;
    const sw = `<div class="seg wide">${[['list', 'Scenarios'], ['win', 'Risk windows and overlaps']].map(([k, t]) => `<button data-wv="${k}" class="${(S.win !== null) === (k === 'win') ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    if (!s && S.win !== null) {
      const i = S.win, m = mon(i), R = sim(), W = 100 / WIN_MONTHS, run = running(i), at = x => { const [y, q] = x.split('-').map(Number), [y0, q0] = WIN_START.split('-').map(Number); return (y - y0) * 12 + q - q0; };
      const load = Array.from({ length: WIN_MONTHS }, (_, k) => R.ids.reduce((t, id) => t + R.risk[id][k], 0)), top = Math.max(...load), peak = load.indexOf(top), pl = Object.entries(pulled(i)).filter(x => x[1].length > 1).sort((a, b) => b[1].length - a[1].length), picked = Object.keys(S.start).length;
      const log = R.ids.filter(id => R.start[id] !== undefined).sort((a, b) => R.start[a] - R.start[b]), phaseBar = id => { const st = R.start[id]; if (st === undefined) return ''; return Array.from({ length: NPH[id] }, (_, k) => { const f = st + k * 3, t = k === NPH[id] - 1 ? WIN_MONTHS : Math.min(WIN_MONTHS, f + 3); return f < WIN_MONTHS ? `<i class="run p${k + 1}" style="left:${f * W}%;width:${(t - f) * W}%"></i>` : ''; }).join(''); };
      return `<div class="head"><h2>When crises could overlap</h2>${sw}<p class="note">Tick the crises that should break out, set their month and press play. Bars show periods when an attack would be easier. An editorial estimate, not a forecast.</p></div>
        <div class="simbar"><button class="pri" data-act="simplay">${simT ? '❚❚ Pause' : '▶ Play forward'}</button><b>${MN[+m.slice(5) - 1].slice(0, 3)} ${m.slice(0, 4)}</b><button data-act="simreset" ${picked || i ? '' : 'disabled'}>Reset</button></div><input type="range" id="wm" min="0" max="${WIN_MONTHS - 1}" value="${i}" aria-label="Month">
        <div class="gantt"><div class="gy">${[0, 12, 24, 36].map(k => `<span style="left:${k * W}%">${mon(k).slice(0, 4)}</span>`).join('')}</div>
        ${R.ids.map(id => { const r = R.risk[id][i], me = S.start[id] !== undefined; return `<div class="gr"><div class="gl"><button data-so="${id}" class="tick" style="${me ? 'background:#e0453f;border-color:#e0453f' : ''}" aria-label="${esc(sc(id).name)} breaks out" aria-pressed="${me}"></button><button class="lk" data-sc="${id}">${esc(sc(id).name)}</button>${me ? `<select data-ss="${id}" aria-label="Month when it breaks out">${Array.from({ length: WIN_MONTHS }, (_, k) => `<option value="${k}" ${k === S.start[id] ? 'selected' : ''}>${MN[+mon(k).slice(5) - 1].slice(0, 3)} ${mon(k).slice(0, 4)}</option>`).join('')}</select>` : ''}<b class="rk ${r === 100 ? 'hot' : r >= SPREAD ? 'hi' : ''}">${r === 100 ? 'war' : r}</b></div><div class="gt">${WINDOWS[id].map(w => `<button class="l${w.level}" data-wm="${Math.max(at(w.from), Math.min(at(w.to), i))}" style="left:${at(w.from) * W}%;width:${(at(w.to) - at(w.from) + 1) * W}%" title="${monName(w.from)} to ${monName(w.to)}: ${esc(w.why)}" aria-label="${esc(sc(id).name)}, ${monName(w.from)} to ${monName(w.to)}"></button>`).join('')}${phaseBar(id)}</div></div>`; }).join('')}
        <div class="gr"><div class="gl"><b>All risks together</b></div><div class="go">${load.map((v, k) => `<button data-wm="${k}" class="${k === i ? 'on' : ''}" style="height:${v / top * 100}%" title="${monName(mon(k))}" aria-label="${monName(mon(k))}"></button>`).join('')}</div></div><i class="gc" style="left:${(i + .5) * W}%"></i></div>
        <p class="lgw"><span><i class="l1"></i>raised</span><span><i class="l2"></i>high</span><span><i class="l3"></i>acute</span><span><i class="p3"></i>under way</span></p>
        <label class="ck"><input type="checkbox" id="chain" ${S.chain ? 'checked' : ''}><span>Let one crisis set off another when its risk reaches ${SPREAD}</span></label>
        ${log.length ? `<h3>How it unfolds</h3>${log.map(id => `<button class="row slim ${i >= R.start[id] ? '' : 'later'}" data-wm="${R.start[id]}"><span class="when">${MN[+mon(R.start[id]).slice(5) - 1].slice(0, 3)} ${mon(R.start[id]).slice(0, 4)}</span><span class="grow"><b>${esc(sc(id).name)}</b><small>${R.by[id] ? `Set off mainly by ${esc(sc(R.by[id]).name)}` : 'Your choice'}</small></span></button>`).join('')}` : `<p><b>Strongest overlap:</b> <button class="lk" data-wm="${peak}">${monName(mon(peak))}</button></p>`}
        <h3>Risk in ${monName(m)}</h3>${[...R.ids].sort((a, b) => R.risk[b][i] - R.risk[a][i]).map(id => { const r = R.risk[id][i], x = R.add[id][i], more = Math.min(r, x.reduce((t, q) => t + q.v, 0)), z = run.find(q => q.id === id), w = winAt(id, m); return `<div class="rr"><div class="rl"><button class="lk" data-sc="${id}">${esc(sc(id).name)}</button><b>${z ? 'under way' : r}</b></div><div class="rb">${z ? '<i class="p3" style="width:100%"></i>' : `<i class="b" style="width:${r - more}%"></i><i class="m" style="width:${more}%"></i>`}</div>${z ? `<p>Phase ${z.p + 1}: ${esc(z.s.phases[z.p].t)}</p>` : `${w ? `<p>${esc(w.why)}</p>` : ''}${x.map(q => `<p><b class="rd">+${q.v}</b> ${esc(sc(q.from).name)}: ${esc(q.why)}</p>`).join('')}`}</div>`; }).join('')}
        <h3>Drawn into several crises at once</h3>${pl.length ? pl.slice(0, 14).map(([c, q]) => `<button class="row slim" data-iso="${c}"><span class="fl">${flag(c)}</span><span class="grow">${esc(name(c))}<small>${q.map(k => esc(sc(k.id).name)).join(', ')}</small></span><b>${q.length}</b></button>`).join('') : '<p class="empty">No country in this month.</p>'}
        <p class="note">The index is not a probability. It adds the risk window of the month and the pressure from crises already under way, and each crisis moves to its next phase after three months. Sources of the timing: ${WIN_SRC.map(link).join(', ')}, election calendars and seasonal weather.</p>`;
    }
    if (!s) return `<div class="head"><h2>How a wider war could start</h2>${sw}<p class="note">Thought experiments based on public analysis and existing treaties. They show who would be drawn in, not what will happen.</p></div>` + SCENARIOS.map(x => `<button class="row" data-sc="${x.id}"><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.trigger)}</small></span><span class="tag">${esc(x.risk)}</span></button>`).join('');
    const p = s.phases[S.phase], n = s.sides || ['Blue', 'Red'], who = (r, t) => ['blue', 'red'].map(q => { const l = (p.roles[r]?.[q] || []).filter(i => r === 'fight' || !p.roles.fight?.[q]?.includes(i)); return l.length ? `<p class="side"><i style="background:${ROLE[r][q]}"></i><b>${t}, ${esc(n[q === 'blue' ? 0 : 1])}</b> ${l.length > 12 ? `${l.slice(0, 10).map(name).map(esc).join(', ')} and ${l.length - 10} more` : l.map(name).map(esc).join(', ')}</p>` : ''; }).join('');
    return `<div class="head"><button class="lk" data-act="scback">${S.win !== null ? 'Back to risk windows' : 'All scenarios'}</button><h2>${esc(s.name)}</h2><p><b>Trigger.</b> ${esc(s.trigger)}</p><p><b>Treaties in play.</b> ${esc(s.treaty)}</p></div>
      <div class="steps">${s.phases.map((q, i) => `<button data-ph="${i}" class="${i === S.phase ? 'on' : i < S.phase ? 'past' : ''}">${i + 1}</button>`).join('')}</div>
      <div class="box"><b>${esc(p.t)}</b><p>${esc(p.x)}</p>${who('fight', 'At war')}${who('treaty', 'Bound by treaty')}${who('support', 'Support')}</div>
      <div class="btns"><button data-ph="${S.phase - 1}" ${S.phase ? '' : 'disabled'}>Previous</button><button class="pri" data-ph="${S.phase + 1}" ${S.phase < s.phases.length - 1 ? '' : 'disabled'}>Next phase</button><button data-act="toplan">Edit in planner</button>${WINDOWS[s.id] ? `<button data-act="simthis">Play it in time</button>` : ''}</div>
      ${[['What it would raise', 0, 1], ['What makes it more likely', 1, 0]].map(([h, a, b]) => { const l = LINKS.filter(x => x[a] === s.id).sort((x, y) => y[2] - x[2]); return l.length ? `<h3>${h}</h3>${l.map(x => `<div class="mini"><b class="rd">+${x[2]}</b><p><button class="lk" data-sc="${x[b]}">${esc(sc(x[b]).name)}</button><br>${esc(x[3])}</p></div>`).join('')}` : ''; }).join('')}
      ${WINDOWS[s.id] ? `<h3>Windows of heightened risk</h3>${WINDOWS[s.id].map(w => `<div class="mini"><i class="sw l${w.level}"></i><p><b>${monName(w.from)} to ${monName(w.to)}</b><br>${esc(w.why)}</p></div>`).join('')}` : ''}<h3>Warning signs</h3><ul>${s.signs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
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
const list = () => { const el = $('list'), y = el.dataset.tab === S.tab ? el.scrollTop : 0; el.innerHTML = VIEW[S.tab](); el.dataset.tab = S.tab; el.scrollTop = y; timebar(); };

// ---------------------------------------------------------------- right panel
function open(html, sel) { S.sel = sel; $('detail').innerHTML = html; $('detail').scrollTop = 0; $('right').hidden = false; document.body.classList.add('has-right'); }
function close() { S.sel = null; S.what = null; $('right').hidden = true; document.body.classList.remove('has-right'); M.select(''); paint(); }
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
    ${e.how ? `<p class="note">${esc(e.how)}</p>` : ''}<p>${esc(e.impact)}</p>${e.whatIf.length ? `<h4>What a result would change</h4>${e.whatIf.map((w, i) => `<button class="what ${S.what?.e === ELECTIONS.indexOf(e) && S.what.i === i ? 'on' : ''}" data-what="${ELECTIONS.indexOf(e)}:${i}"><span><b>${esc(w[0])}</b><small>${esc(w[2])}</small></span><em class="${w[1] > 0 ? 'bl' : w[1] < 0 ? 'rd' : ''}">${signed(w[1])}</em></button>`).join('')}<p class="note">Points are an editorial estimate. Click to preview the colour on the map.</p>` : ''}${link(e.src)}`;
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
  const rec = [...top.map(e => ({ ...e })), ...ev.filter(e => e.k !== 'other' && !top.some(z => z.d === e.d && z.k === e.k))].sort((x, y) => y.d.localeCompare(x.d)).slice(0, 14), conf = CONFLICTS.filter(x => x.iso.includes(id));
  const pts = monthsList.map(d => [d, score(id, d)]);
  open(`<div class="ctry"><span class="fl">${flag(id)}</span><div><h2>${esc(c.n)}</h2><p class="note">${SOV[id] ? `Territory of ${esc(name(SOV[id]))}. ` : ''}${esc(c.r || '')}</p></div></div>
    ${DISPUTED[id] ? `<p>${esc(DISPUTED[id])}. This map assigns it to neither side.</p>` : `
    <div class="verdict"><span class="badge" style="background:${b.fill};color:${['leanred', 'leanblue', 'neutral', 'lightblue'].includes(b.id) ? '#13202b' : '#fff'}">${b.name}</span><b>${signed(s)}</b><span class="note">${t ? `${t > 0 ? 'Moved towards blue' : 'Moved towards red'} by ${Math.abs(t)} in 12 months` : 'No shift in 12 months'}</span></div>
    ${scale(s)}<p class="note">${[nb.up && `${nb.up.by} points from ${nb.up.band.name}`, nb.down && `${nb.down.by} points from ${nb.down.band.name}`].filter(Boolean).join(', ')}. ${esc(b.text)}.${S.own[base] !== undefined ? ' Your own assessment is applied.' : ''}</p>
    <section><h3>What pulls it to each side</h3>${col(1, 'Towards blue')}${col(-1, 'Towards red')}</section>
    <section><h3>Alignment since 2022</h3>${chart(pts, { min: -100, max: 100, zero: 0, label: `Alignment score of ${c.n} since 2022`, fmtY: signed })}</section>`}
    ${statusBlock(id)}${(INDEX[id] || []).map(ix => indexBlock(id, ix)).join('')}${id === 'TWN' ? indexBlock('CHN', INDEX.CHN[1]) : ''}
    <section><h3>${els.length ? 'Elections and what could change' : 'Elections'}</h3>${els.map(elBlock).join('')}${els.length ? '<h4>Election calendar</h4>' : ''}${calBlock(id)}</section>
    <section><h3>Government and military</h3>${c.l?.length ? `<dl>${c.l.map(x => { const i = x.indexOf(': '); return `<dt>${esc(x.slice(0, i))}</dt><dd>${esc(x.slice(i + 2))}</dd>`; }).join('')}</dl>` : ''}${c.m || c.nw ? `<dl>${c.m ? `<dt>Military spending 2025</dt><dd>${c.m[0]} bn USD, ${c.m[1]} % of GDP</dd>` : ''}${c.nw ? `<dt>Nuclear warheads</dt><dd>about ${c.nw.toLocaleString('en-GB')}</dd>` : ''}</dl>` : ''}
    ${pacts.length ? `<p class="chips">${pacts.map(p => `<button data-pi="${p.id}">${esc(p.name)}</button>`).join('')}</p>` : '<p class="note">No military or political alliance tracked on this map.</p>'}</section>
    ${conf.length ? `<section><h3>Conflicts</h3>${conf.map(x => `<button class="row slim" data-conf="${x.id}"><span class="grow">${esc(x.name)}</span><span class="lvl">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= x.level ? 'f' : ''}"></i>`).join('')}</span></button>`).join('')}</section>` : ''}
    <section><h3>Recent events</h3>${rec.map(e => `<div class="mini"><img src="${ic(e.k, e.side)}" alt="" width="18" height="18"><p>${esc(title(e))}${toll(e) ? `, ${toll(e)}` : ''} <small>${fmt(e.d)}</small> ${link([e.s, e.u])}</p></div>`).join('') || '<p class="empty">No event in the last 30 days.</p>'}${news.length ? `<h4>Headlines</h4>${news.map(n => `<div class="mini"><p><a href="${url(n.u)}" target="_blank" rel="noopener">${esc(n.x)}</a> <small>${esc(n.s)}</small></p></div>`).join('')}` : ''}</section>
    ${local.length ? `<section><h3>Strategic places</h3>${local.map(([k, x]) => `<button class="row slim" data-go="${k}:${(k === 'bases' ? BASES : k === 'ports' ? PORTS : STRATEGIC).indexOf(x)}"><span class="grow"><b>${esc(x.name)}</b><small>${esc(x.note)}</small></span></button>`).join('')}</section>` : ''}
    ${DISPUTED[id] ? '' : `<section><h3>Your own assessment</h3><label class="own"><span>Red</span><input type="range" id="own" min="-100" max="100" value="${s}" aria-label="Your own score"><span>Blue</span><output>${signed(s)}</output></label><button class="lk" data-act="ownreset">Back to the calculated score</button></section>`}`, { t: 'country', id });
  M.select(id); if (fly) M.fly(c.c, c.k <= 2 ? 2.4 : c.k <= 3 ? 3.4 : c.k <= 5 ? 4.6 : ({ RSF: 4.6, LNA: 4.4, HOU: 5.6, ESH: 4.8, SLD: 5.6 })[id] || (c.k === 8 ? 7 : 6));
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
const CSC = { nato: 'baltic', taiwan: 'taiwan', iran: 'hormuz', yemen: 'yemen', caucasus: 'georgia', cuba: 'cuba', korea: 'korea', kashmir: 'kashmir' }; // conflict -> scenario
function conflict(id, fly = true) {
  const c = CONFLICTS.find(x => x.id === id); if (!c) return;
  const ch = id === 'ukraine' ? `<section><h3>Territory occupied by Russia</h3>${chart(hist.filter(h => h.d >= '2022-05').map(h => [h.d, Math.round((h.a + h.b) / 100) / 10]), { min: 100, max: 130, label: 'Occupied territory in thousand square kilometres', fmtY: v => v.toFixed(1) + ' thousand km²' })}<p class="note">Including Crimea and the areas held before February 2022. Calculated from DeepStateMap data.</p></section>` : '';
  const ax = AXES.filter(a => a.conf === id), terr = Object.keys(TERR).filter(n => TERR[n].conf === id);
  open(`<h2>${esc(c.name)}</h2><p class="note">Since ${c.since}. Intensity ${c.level} of 5, ${c.trend === 'up' ? 'escalating' : 'steady'}.</p><p>${esc(c.now)}</p>${c.points.length ? `<ul>${c.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <section><h3>What to watch</h3><p>${esc(c.watch)}</p>${CSC[id] ? `<div class="btns"><button class="pri" data-sc="${CSC[id]}">How it could escalate</button></div>` : ''}</section>${ax.length ? `<section><h3>Directions of attack</h3>${ax.map(a => `<div class="mini"><i class="sw" style="background:${SIDE[a.side]}"></i><p>${esc(a.t)} <small>${esc(a.d)}</small></p></div>`).join('')}</section>` : ''}${ch}
    ${id === 'taiwan' ? INDEX.CHN.slice().reverse().map(ix => indexBlock('CHN', ix)).join('') : ''}${terr.length ? `<section><h3>Disputed territories</h3><p class="chips">${terr.map(n => `<button data-terr="${esc(n)}">${esc(n)}</button>`).join('')}</p></section>` : ''}
    <section><h3>Countries</h3><p class="chips">${c.iso.map(i => `<button data-iso="${i}">${flag(i)} ${esc(name(i))}</button>`).join('')}</p></section>${link(c.src)}`, { t: 'conflict', id });
  M.select(''); if (fly) M.fly(c.c, c.zoom);
}
function election(iso2) { const e = ELECTIONS.filter(x => x.iso === iso2); if (!e.length) return; open(`<div class="ctry"><span class="fl">${flag(iso2)}</span><div><h2>${esc(name(iso2))}</h2><p class="note">Alignment ${signed(score(iso2, S.date))}, ${bandOf(score(iso2, S.date)).name}</p></div></div>${e.map(elBlock).join('')}<section><h3>Election calendar</h3>${calBlock(iso2)}</section><section><button class="row slim" data-iso="${iso2}"><span class="grow"><b>Open the full country profile</b></span></button></section>`, { t: 'election', id: iso2 }); M.select(iso2); M.fly(C(iso2).c, Math.max(3, Math.min(M.map.getZoom(), 4.4))); }

// ---------------------------------------------------------------- places on the map
const ST = { open: 'In operation', disrupted: 'Disrupted', closed: 'Not in operation', planned: 'Planned' };
const POP = {
  bases: i => { const b = BASES[i]; return [b.name, `${flag(b.iso)} ${name(b.iso)}`, b.note]; }, ports: i => [PORTS[i].name, `Port, ${name(PORTS[i].iso)}`, PORTS[i].note], strategic: i => [STRATEGIC[i].name, name(STRATEGIC[i].iso), STRATEGIC[i].note],
  resources: i => [RESOURCES[i].name, RES_TYPES[RESOURCES[i].t][0], RESOURCES[i].note], chokes: i => [CHOKES[i].name, ST[CHOKES[i].status], CHOKES[i].note, CHOKES[i].src], fleets: i => [FLEETS[i].name, 'Position on 28/12/2026, approximate', FLEETS[i].note, FLEETS[i].src],
  route: i => [ROUTES[i].name, `${ROUTE_NAME[ROUTES[i].type]}, ${ST[ROUTES[i].status].toLowerCase()}`, ROUTES[i].note, ROUTES[i].src]
};
const pop = (k, i, at) => { const [t, sub, x, src] = POP[k](+i); M.popup(at, `<h4>${esc(t)}</h4><p class="note">${esc(sub)}</p>${x ? `<p>${esc(x)}</p>` : ''}${link(src)}`); };
const SETS = { bases: BASES, ports: PORTS, strategic: STRATEGIC, chokes: CHOKES, resources: RESOURCES, fleets: FLEETS };
function goPlace(k, i) { const o = SETS[k] ? SETS[k][i] : ROUTES[i], at = o.c[0]?.length ? o.c[Math.floor(o.c.length / 2)] : o.c; setLayer(k === 'route' ? o.type : k, true); M.fly(at, k === 'route' ? 2.8 : 5.4); pop(k, i, at); }
const evHTML = e => `<article><h4>${esc(title(e))}</h4><p class="note">${fmt(e.d)}${e.auto && e.topic ? ', ' + esc(e.topic) : ''}</p>${e.h ? `<p>${esc(e.x)}</p>` : ''}${toll(e) ? `<p>${toll(e)}</p>` : ''}${link([e.s, e.u])}</article>`;
const showEvent = e => { if (e.c) { M.fly(e.c, Math.max(M.map.getZoom(), 5)); M.popup(e.c, evHTML(e)); } else window.open(e.u, '_blank', 'noopener'); };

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
const GROUP = { war: ['front', 'dirs', 'events', 'conflicts', 'control', 'fleets', 'chokes'], military: ['units', 'bases', 'fleets', 'ports', 'strategic', 'chokes'], economy: ['chokes', 'ports', 'sea', 'energy', 'oil', 'gas', 'rail', 'cable', 'resources', 'maritime'], politics: ['colours', 'events', 'disputes', 'maritime', 'regions'], terrain: ['depth', 'terrain', 'rivers', 'geonames'] };
const LAYER = {}; LAYERS.forEach(l => LAYER[l[0]] = !!l[2]);
function setLayer(id, on) { LAYER[id] = on; M.layer(id, on); const b = document.querySelector(`[data-layer="${id}"]`); if (b) b.checked = on; }
function vis() { // what the section and the date allow on top of the reader's choice
  const quiet = ['scenarios', 'planner', 'elections'].includes(S.tab), sce = S.tab === 'scenarios';
  M.show(['events', 'events-n'], LAYER.events && !quiet); M.show(['ax-poly', 'ax-line', 'ax-label', 'link-label'], LAYER.dirs || sce); M.show(['conf-ring', 'conf-dot', 'conf-label'], LAYER.conflicts || sce);
  M.controlVisible(LAYER.control && S.date >= '2026-11-15'); M.layer('fleets', LAYER.fleets && S.date >= '2026-12-21');
}
function groupsOn(l) {
  S.grp = l; store.set('grp', l); for (const x of LAYERS) if (x[4] !== 'Labels') setLayer(x[0], l.some(g => GROUP[g].includes(x[0])));
  document.querySelectorAll('#presets button').forEach(b => { const on = l.includes(b.dataset.p); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
const layerPanel = () => { let g = '', h = ''; for (const [id, t, , , grp] of LAYERS) { if (grp !== g) { g = grp; h += `<h4>${g}</h4>`; } h += `<label><input type="checkbox" data-layer="${id}" ${LAYER[id] ? 'checked' : ''}>${ROUTE_COL[id] ? `<i class="ln" style="background:${ROUTE_COL[id]}"></i>` : ''}<span>${t}</span></label>`; }
  h += `<h4>Sea depth</h4><div class="grad" style="min-width:0;background:linear-gradient(90deg,${DEPTH.map(d => d[1]).reverse().join(',')})"></div><div class="ends"><span>Shore</span><span>2,500 m</span><span>10,000 m</span></div><h4>Symbols</h4><p class="syms">${['strike', 'ground', 'naval', 'attack', 'diplomacy', 'politics'].map(k => `<span><img src="${ic(k, '')}" width="16" height="16" alt="">${KIND[k]}</span>`).join('')}</p><p class="note">Blue and red mark the side that acted, grey means unknown or third parties. Dashed lines of routes: disrupted, dotted: closed or planned.</p><p class="syms">${Object.values(RES_TYPES).map(r => `<span><i class="sw" style="background:${r[1]}"></i>${r[0]}</span>`).join('')}</p>`; $('layers').innerHTML = h; };

// ---------------------------------------------------------------- navigation
function tab(t) {
  S.tab = t;  S.band = null; S.what = null; S.tool = null; S.from = null; hint(''); document.body.dataset.tab = t; document.body.classList.add('left-open');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  M.elections(t === 'elections' ? ELECTIONS.map(e => ({ iso: e.iso, c: C(e.iso).c, d: e.by || fmt(e.d) })) : []);
  simStop();
  if (t === 'planner') M.plan(S.plan.arrows, S.plan.pins); else M.plan([], []);
  M.closePopup(); list(); refresh();
}
function setDate(d) { S.date = d < START ? START : d > TODAY ? TODAY : d; $('day').value = Math.round((Date.parse(S.date) - Date.parse(START)) / DAY); $('dayText').textContent = atNow() ? 'Today' : fmt(S.date); $('today').disabled = atNow(); refresh(); if (['alliances', 'elections'].includes(S.tab)) list(); }
function scenario(id, ph = 0) { simStop(); if (S.tab !== 'scenarios') tab('scenarios'); S.scen = SCENARIOS.find(x => x.id === id) || null; S.phase = ph; if (!S.scen && S.win !== null) M.fly([60, 32], 1.6); if (S.scen) { const [x, y, z] = S.scen.view; close(); M.fly([x, y], innerWidth < 820 ? z - 1 : z); } list(); axes(); paint(); }

let simT = null;
function simDraw() { list(); axes(); paint(); }
function simStop() { if (simT) { clearInterval(simT); simT = null; } }
function simPlay() { if (simT) { simStop(); return list(); } if (S.win >= WIN_MONTHS - 1) S.win = 0; M.fly([70, 34], small() ? .7 : 1.5, small() ? { offset: [0, -innerHeight * .2] } : {}); simT = setInterval(() => { S.win++; if (S.win >= WIN_MONTHS - 1) simStop(); simDraw(); }, 850); list(); }
let barMode = '';
function timebar() { // the bar under the map runs through the past, or through 2027 to 2030 in the risk view
  const f = fut(), k = f ? 'f' : 'p';
  if (k !== barMode) { barMode = k; if (f && timer) play(); $('day').min = 0; $('day').max = f ? WIN_MONTHS - 1 : DAYS; $('day').value = f ? S.win : Math.round((Date.parse(S.date) - Date.parse(START)) / DAY); $('span').hidden = f; $('today').hidden = f; $('dayText').textContent = atNow() ? 'Today' : fmt(S.date);
    $('years').innerHTML = f ? [12, 24, 36].map(i => `<span style="left:${i / (WIN_MONTHS - 1) * 100}%">${mon(i).slice(0, 4)}</span>`).join('') : YEARS; }
  if (f) { $('day').value = S.win; $('dayText').textContent = `${MN[+mon(S.win).slice(5) - 1].slice(0, 3)} ${mon(S.win).slice(0, 4)}`; } if (!timer) $('play').textContent = simT ? '❚❚' : '▶';
}
let timer = null;
function play() { if (timer) { clearInterval(timer); timer = null; $('play').textContent = '▶'; return; } if (atNow()) setDate(START); $('play').textContent = '❚❚'; timer = setInterval(() => { const step = S.date < '2025-12-25' ? 30 : 3; setDate(plus(S.date, step)); if (atNow()) play(); }, 420); }

function search(q) {
  const n = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), k = n(q.trim()), o = [];
  if (!k) { $('found').hidden = true; return; }
  for (const id in countries) if (n(countries[id].n).includes(k) || id.toLowerCase() === k) o.push([n(countries[id].n).startsWith(k) ? 0 : 1, `data-iso="${id}"`, `${flag(id)} ${countries[id].n}`.trim(), bandOf(score(id, S.date)).name]);
  Object.keys(TERR).forEach(t => n(t).includes(k) && o.push([1, `data-terr="${esc(t)}"`, t, 'Disputed territory']));
  CONFLICTS.forEach(c => n(c.name).includes(k) && o.push([1, `data-conf="${c.id}"`, c.name, 'Conflict'])); PACTS.forEach(p => n(p.name).includes(k) && o.push([1, `data-pi="${p.id}"`, p.name, 'Alliance']));
  for (const [key, arr] of [...Object.entries(SETS), ['route', ROUTES]]) arr.forEach((x, i) => n(x.name).includes(k) && o.push([2, `data-go="${key}:${i}"`, x.name, key === 'route' ? ROUTE_NAME[x.type] : { bases: 'Base', ports: 'Port', strategic: 'Strategic site', chokes: 'Strait', resources: 'Resource', fleets: 'Fleet' }[key]]));
  cities.forEach(c => n(c[2]).startsWith(k) && o.push([3 + c[3] / 10, `data-at="${c[0]},${c[1]}"`, c[2], c[4] ? 'Capital' : 'City']));
  o.sort((a, b) => a[0] - b[0]); $('found').innerHTML = o.slice(0, 14).map(x => `<button ${x[1]}><span>${esc(x[2])}</span><small>${esc(x[3])}</small></button>`).join('') || '<p class="empty">Nothing found.</p>'; $('found').hidden = false;
}
function about() {
  $('about').innerHTML = `<button class="x" data-act="closeabout" aria-label="Close">×</button><h2>Data and method</h2>
  <h3>How fresh it is</h3><ul><li>Ukrainian front: ${front ? `${fmt(front.updated)} ${when(front.updated)}` : 'not available'}${S.frontLive ? ', loaded live from DeepStateMap' : ', saved copy'}</li><li>Election calendar: ${fmt(calendar.updated)}</li><li>Headlines: ${feed.updated ? `${fmt(feed.updated)} ${when(feed.updated)}` : 'not available'}</li><li>Events: automatic archive from January 2026, ${months.length} months</li><li>Conflict summaries, alignment, elections and scenarios: written on ${fmt(AS_OF)}</li></ul>
  <h3>Alignment score</h3><p>Each country gets the sum of dated components: treaties and partnerships, three indicators that are the same for everyone (the UN vote of 2 March 2022, sanctions on Russia, foreign bases), and written adjustments with a reason. The total runs from −100 to +100 and is divided into seven bands. −100 is reserved for states openly at war with Ukraine or a NATO member. The weights are an editorial judgement. The score describes political and military proximity, it does not predict who would fight.</p>
  <h3>Limits</h3><ul><li>Control in wars other than Ukraine is drawn on whole regions, so it is only approximate.</li><li>Pipelines, sea lanes and arrows are schematic. Fleet positions are sea areas published by USNI News.</li><li>Automatic events are sorted by a script that reads place, type and casualties from text. Follow the source before relying on them.</li><li>Borders and hatching do not express a view on sovereignty. Crimea is shown as Ukrainian territory under Russian occupation.</li></ul>
  <h3>Sources</h3><p>DeepStateMap, ISW and Critical Threats, USNI News, Wikipedia (CC BY-SA 4.0), Natural Earth, Marine Regions (CC BY 4.0), SIPRI spending data via Wikipedia, FAS warhead estimates via Wikipedia, OpenStreetMap through OpenFreeMap, elevation and sea depth from Terrain Tiles (SRTM, GEBCO, ETOPO1 and others), plus the services named at each item.</p>`;
  $('about').showModal();
}

// ---------------------------------------------------------------- start
const DAYS = Math.round((Date.parse(TODAY) - Date.parse(START)) / DAY), YEARS = Array.from({ length: +TODAY.slice(0, 4) - 2022 }, (_, i) => `<span style="left:${(Date.parse(`${2023 + i}-01-01`) - Date.parse(START)) / DAY / DAYS * 100}%">${2023 + i}</span>`).join('');
const small = () => innerWidth < 820;
const HOV = { bases: i => BASES[i].name, ports: i => PORTS[i].name, strategic: i => STRATEGIC[i].name, resources: i => RESOURCES[i].name, chokes: i => CHOKES[i].name, fleets: i => FLEETS[i].name };
const M = await createMap('map', { data: { world, control, countries, cities, defacto, geonames }, view: { c: small() ? [35, 38] : [32, 34], z: small() ? 1.6 : 2.15 }, on: {
  cursor: () => S.tab === 'planner' && S.tool ? 'crosshair' : '',
  hover(top, land, p) {
    const tip = $('tip'); if (!top || matchMedia('(hover:none)').matches) { tip.hidden = true; return; }
    const l = top.layer.id, pr = top.properties; let h = '';
    if (HOV[l]) h = `<b>${esc(HOV[l](pr.i))}</b>`; else if (l.startsWith('rt-')) h = `<b>${esc(pr.name)}</b><small>${ROUTE_NAME[pr.type]}, ${ST[pr.status].toLowerCase()}</small>`;
    else if (l === 'events') { const g = groups[pr.i]; if (!g) return; h = `<b>${esc(title(g.items[0]))}</b>${g.items.length > 1 ? `<small>and ${g.items.length - 1} more</small>` : `<small>${fmt(g.items[0].d)}</small>`}`; }
    else if (l.startsWith('conf') && fut()) h = `<b>${esc(pr.name)}</b><small>Click to open the scenario</small>`; else if (l.startsWith('conf')) h = `<b>${esc(pr.name)}</b><small>Intensity ${pr.level} of 5</small>`; else if (l === 'ax-poly') h = `<b>${esc(pr.t)}</b><small>${esc(pr.d)}</small>`;
    else if (l === 'units' || l === 'airfields') h = `<b>${esc(pr.n)}</b><small>Russian, DeepStateMap</small>`; else if (l === 'elect') h = `<b>${esc(name(pr.iso))}</b><small>${esc(pr.d)}</small>`;
    else if (l.startsWith('disp')) h = `<b>${esc(pr.name)}</b><small>${esc(pr.note)}</small>`; else if (l === 'dfc') h = `<b>${esc(name(pr.id))}</b><small>${bandOf(ownScore(pr.id)).name}, ${esc(DEFACTO[pr.id].rec)}</small>`; else if (l === 'occ' || l === 'pre') h = '<b>Occupied by Russia</b><small>Internationally part of Ukraine</small>';
    else if (land && S.tab === 'alliances' && S.pacts.length) { const ks = memberOf(SOV[land] || land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${ks.length ? ks.map(k => esc(PACTS.find(p => p.id === k).name)).join('<br>') : 'In none of the selected treaties'}</small>`; }
    else if (land && S.tab === 'elections' && S.elv === 'all') { const n = calNext(land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${n ? `${esc(elType(n))}, ${calFmt(n[0])}` : esc(calendar.c[land]?.note || 'No date set')}</small>`; }
    else if (land && S.tab === 'scenarios' && !S.scen && S.win !== null) { const q = pulled(S.win)[SOV[land] || land] || [], hot = running(S.win).length; h = `<b>${flag(land)} ${esc(name(land))}</b><small>${q.length ? q.map(k => esc(sc(k.id).name) + (hot ? `, ${{ fight: 'at war', treaty: 'bound by treaty', support: 'support' }[k.k]}` : '')).join('<br>') : 'Not pulled in directly'}</small>`; }
    else if (land) { const s = ownScore(land); h = `<b>${flag(land)} ${esc(name(land))}</b><small>${DISPUTED[land] ? 'Disputed status' : `${bandOf(s).name}, ${signed(s)}`}</small>`; }
    if (!h) { tip.hidden = true; return; } tip.innerHTML = h; tip.hidden = false; const w = $('map').clientWidth; tip.style.left = Math.min(p.x + 14, w - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.max(6, p.y - tip.offsetHeight - 10) + 'px';
  },
  click(l, pr, ll, land) {
    $('tip').hidden = true; if (S.tab === 'planner' && S.tool) return planClick(l, pr, ll, land); if (!l) return;
    if (l === 'events') { const g = groups[pr.i]; return M.popup(g.c, `<div class="many">${g.items.slice(0, 12).map(evHTML).join('')}</div>`); }
    if (l.startsWith('conf')) return fut() ? scenario(pr.id) : conflict(pr.id); if (l === 'elect') return election(pr.iso); if (POP[l]) return pop(l, pr.i, SETS[l][pr.i].c); if (l.startsWith('rt-')) return pop('route', pr.i, ll);
    if (l === 'ax-poly') { if (pr.conf) return conflict(pr.conf, false); return M.popup(ll, `<h4>${esc(pr.t)}</h4>`); }
    if (l === 'units' || l === 'airfields') return M.popup(ll, `<h4>${esc(pr.n)}</h4><p class="note">Position published by DeepStateMap</p>`);
    if (l === 'dfc') return country(pr.id, false); if (l.startsWith('disp')) return territory(pr.name, false);
    if (l === 'occ' || l === 'pre') return territory(l === 'pre' && ll.lat < 46.3 ? 'Crimea' : 'Occupied regions of Ukraine', false);
    if (l === 'plan-pts') return; if (land) country(land, false);
  }
} });
$('loading').remove();
layerPanel(); timebar();
groupsOn(S.grp);
const fresh = () => { $('freshText').textContent = front ? `Front ${fmt(front.updated).slice(0, 5)}, news ${feed.updated ? (feed.updated.slice(0, 10) === TODAY ? when(feed.updated) : fmt(feed.updated).slice(0, 5)) : '–'}` : 'Data and method'; $('fresh').classList.toggle('live', S.frontLive); };
fresh(); setDate(TODAY); list(); if (!small()) document.body.classList.add('left-open');

document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-iso]'); if (!e.target.closest('.find')) $('found').hidden = true; if (!b) return; const d = b.dataset; if (b.closest('#found')) $('q').value = '';
  if (d.tab) return b.classList.contains('on') && small() ? document.body.classList.toggle('left-open') : tab(d.tab);
  if (d.v && b.parentElement.dataset.seg) { S[b.parentElement.dataset.seg] = d.v; if (b.parentElement.dataset.seg === 'shade') { store.set('shade', d.v); S.band = null; paint(); } return list(); }
  if (d.ev) { showEvent(shown[d.ev]); if (small()) document.body.classList.remove('left-open'); return; }
  if (d.terr) { $('found').hidden = true; return territory(d.terr, true); } if (d.iso) { $('found').hidden = true; return country(d.iso); } if (d.conf) { $('found').hidden = true; return conflict(d.conf); } if (d.el) return election(d.el);
  if (d.pact) { $('found').hidden = true; const y = $('list').scrollTop, was = S.pacts.length, inList = b.closest('#list'); if (S.tab !== 'alliances') tab('alliances'); if (!inList && small()) close(); S.pacts = inList ? (S.pacts.includes(d.pact) ? S.pacts.filter(x => x !== d.pact) : [...S.pacts, d.pact]) : [d.pact]; list(); paint(); $('list').scrollTop = inList && was ? y : 0; return; }
  if (d.pset) { S.pacts = [...PSET[d.pset][1]()]; list(); paint(); $('list').scrollTop = 0; return; }
  if (d.elv) { S.elv = d.elv; list(); paint(); $('list').scrollTop = 0; return; }
  if (d.pi) { $('found').hidden = true; return pactInfo(d.pi); } if (d.padd) { S.pacts.push(d.padd); list(); return pactInfo(d.padd); }
  if (d.wv) { simStop(); S.win = d.wv === 'win' ? (S.win ?? 0) : null; if (d.wv === 'win') M.fly([60, 32], small() ? .7 : 1.6, small() ? { offset: [0, -innerHeight * .2] } : {}); return simDraw(); } if (d.wm) { simStop(); S.win = +d.wm; return simDraw(); }
  if (d.so) { if (S.start[d.so] !== undefined) delete S.start[d.so]; else S.start[d.so] = defStart(d.so); return simDraw(); }
  if (d.band) { S.band = S.band === d.band ? null : d.band; return paint(); }
  if (d.sc) return scenario(d.sc); if (d.ph !== undefined) { S.phase = +d.ph; list(); axes(); return paint(); }
  if (d.what) { const [n, k] = d.what.split(':').map(Number), i = ELECTIONS[n].iso, on = S.what?.e === n && S.what.i === k; S.what = on ? null : { iso: i, e: n, i: k, v: ELECTIONS[n].whatIf[k][1] }; const y = $('detail').scrollTop; S.sel.t === 'country' ? country(i, false).then(() => $('detail').scrollTop = y) : election(i); return paint(); }
  if (d.go) { const [k, i] = d.go.split(':'); $('found').hidden = true; return goPlace(k, +i); } if (d.at) { $('found').hidden = true; return M.fly(d.at.split(',').map(Number), 7); }
  if (d.p) { groupsOn(S.grp.includes(d.p) ? S.grp.filter(x => x !== d.p) : [...S.grp, d.p]); return refresh(); } if (d.ga) { groupsOn(d.ga === 'all' ? Object.keys(GROUP) : []); return refresh(); }
  if (d.tool !== undefined) { S.tool = d.tool || null; S.from = null; hint(TOOLHINT[d.tool] || ''); if (small()) document.body.classList.remove('left-open'); return list(); } if (d.brush) { const [k, v] = d.brush.split(':'); S.brush[k] = v; return list(); }
  const act = { simplay: simPlay, simreset() { simStop(); S.start = {}; S.win = 0; simDraw(); }, simthis() { const id = S.scen.id; S.start = { [id]: defStart(id) }; S.scen = null; S.win = Math.max(0, S.start[id] - 1); simDraw(); simPlay(); }, nopact() { S.pacts = []; list(); paint(); }, scback() { scenario(null); }, closeabout() { $('about').close(); }, undo() { if (past.length) { S.plan = JSON.parse(past.pop()); planDraw(); } }, clear() { snap(); S.plan = { sides: {}, arrows: [], pins: [] }; planDraw(); },
    fill() { snap(); for (const id in countries) if (!SOV[id] && !DISPUTED[id]) { const q = bandOf(ownScore(id)).id; if (q === 'blue' || q === 'red') S.plan.sides[id] = ['treaty', q]; else if (/light/.test(q)) S.plan.sides[id] = ['support', q.replace('light', '')]; } planDraw(); },
    toplan() { snap(); const p = S.scen.phases[S.phase], q = { sides: {}, arrows: p.arrows.map(a => ({ ...a })), pins: [] }; for (const r of ['support', 'treaty', 'fight']) for (const s of ['blue', 'red']) for (const i of p.roles[r]?.[s] || []) q.sides[i] = [r, s]; S.plan = q; tab('planner'); planDraw(); },
    export() { $('io').value = JSON.stringify(S.plan); $('io').select(); navigator.clipboard?.writeText($('io').value).then(() => hint('Copied to the clipboard.'), () => {}); },
    import() { try { const p = JSON.parse($('io').value); if (!p.sides || !Array.isArray(p.arrows) || !Array.isArray(p.pins)) throw 0; snap(); S.plan = p; planDraw(); } catch { hint('This is not an exported plan.'); } },
    ownreset() { delete S.own[SOV[S.sel.id] || S.sel.id]; delete MOVED[S.sel.id]; store.set('own', S.own); country(S.sel.id, false); paint(); } }[d.act]; if (act) act();
});
$('list').addEventListener('input', e => { if (e.target.id === 'wm') { simStop(); S.win = +e.target.value; simDraw(); $('wm').focus(); } });
$('list').addEventListener('change', e => { if (e.target.dataset.ss) { S.start[e.target.dataset.ss] = +e.target.value; return simDraw(); } if (e.target.id === 'chain') { S.chain = e.target.checked; return simDraw(); } if (e.target.id === 'elf') { S.elf = e.target.value; list(); return; } if (e.target.id === 'region') { S.region = e.target.value; list(); if (S.region) { const b = REG[S.region][1]; M.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 20 }); } } });
$('detail').addEventListener('input', e => { const q = e.target.dataset.ix; if (q) { const [c, k] = q.split(':'), ix = INDEX[c].find(x => x.id === k), v = +e.target.value; (MOVED[c] ??= {})[k] = v; $('gv-' + k).textContent = v; $('ge-' + k).textContent = `${ixNote(ix, v)} ${name(c)} is now at ${signed(ownScore(c))}, ${bandOf(ownScore(c)).name}.`; return paint(); } if (e.target.id === 'own') { S.own[SOV[S.sel.id] || S.sel.id] = +e.target.value; store.set('own', S.own); e.target.parentElement.querySelector('output').textContent = signed(+e.target.value); paint(); } });
$('detail').addEventListener('pointermove', e => { const c = e.target.closest('.chart'); if (!c) return; const p = JSON.parse(c.dataset.pts), r = c.querySelector('svg').getBoundingClientRect(), i = Math.max(0, Math.min(p.length - 1, Math.round((e.clientX - r.left) / r.width * (p.length - 1)))), l = c.querySelector('.cur'), x = 4 + i / (p.length - 1) * 312; l.setAttribute('x1', x); l.setAttribute('x2', x); l.removeAttribute('hidden'); c.querySelector('output').textContent = `${fmt(p[i][0]).slice(3)}: ${p[i][1]}`; });
$('detail').addEventListener('change', e => { if (e.target.dataset.ix && S.sel?.t === 'country') { const y = $('detail').scrollTop; country(S.sel.id, false).then(() => $('detail').scrollTop = y); } });
$('layers').addEventListener('change', e => { if (e.target.dataset.layer) { setLayer(e.target.dataset.layer, e.target.checked); vis(); paint(); } });
$('layersBtn').onclick = () => { const o = $('layers').hidden; $('layers').hidden = !o; $('layersBtn').setAttribute('aria-expanded', o); };
$('closeRight').onclick = close; $('play').onclick = () => fut() ? simPlay() : play(); $('today').onclick = () => { if (timer) play(); setDate(TODAY); }; $('fresh').onclick = about;
$('day').oninput = e => { if (fut()) { simStop(); S.win = +e.target.value; return simDraw(); } setDate(plus(START, +e.target.value)); }; $('span').onchange = e => { S.span = +e.target.value; refresh(); };
$('q').oninput = e => search(e.target.value); $('q').onfocus = e => search(e.target.value); $('q').onkeydown = e => { if (e.key === 'Enter') $('found').querySelector('button')?.click(); if (e.key === 'Escape') $('found').hidden = true; };
$('home').onclick = e => { e.preventDefault(); close(); M.closePopup(); M.fly([32, 34], small() ? 1.6 : 2.15); };
addEventListener('keydown', e => { if (e.key === 'Escape') { if (S.from) { S.from = null; hint(TOOLHINT.arrow); } else if (!$('right').hidden) close(); } });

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
live(); setInterval(live, 10 * 60e3);
