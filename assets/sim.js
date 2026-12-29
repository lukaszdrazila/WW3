// Model of how crises influence each other. Pure functions, no drawing.
// tension = level of the risk window in that month + pressure from every crisis already under way
// chance  = 2,000 random runs whose monthly odds are calibrated to the chance of a flare-up in 2027 (content/outlook.js and prediction markets)
import { WINDOWS, WIN_START, WIN_MONTHS, LINKS } from './content/windows.js';
import { PROJECTS } from './content/projects.js';
export const IDS = Object.keys(WINDOWS), PHASE = 3;
// elections: k = key, m = month from which the result counts, p = chances of the results, e = [crisis, points, why] for each result
let VOTE = []; export const setVotes = l => { VOTE = l; };
const BASE = [8, 20, 35, 50], GAIN = [.5, .8, 1], END = .3, N = 2000, NEVER = 999; // points by window level, share of the influence by phase, chance per quarter that a crisis calms down
export const mon = i => { const [y, m] = WIN_START.split('-').map(Number), t = y * 12 + m - 1 + Math.floor(i + .001); return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
export const winAt = (id, m) => (WINDOWS[id] || []).find(w => w.from <= m && w.to >= m);
export const phaseAt = (start, i, n) => Math.min(n - 1, Math.floor((i - start) / PHASE));
const TEN = Object.fromEntries(IDS.map(id => [id, Array.from({ length: WIN_MONTHS }, (_, i) => BASE[winAt(id, mon(i))?.level || 0])]));
const INTO = Object.fromEntries(IDS.map(id => [id, LINKS.filter(l => l[1] === id)]));

// pressure on one crisis in month i from crises with a fixed start
export const pressure = (id, i, start, phases) => INTO[id].filter(l => start[l[0]] !== undefined && i >= start[l[0]]).map(l => ({ from: l[0], v: l[2] * GAIN[phaseAt(start[l[0]], i, phases[l[0]])], why: l[3] })).sort((a, b) => b.v - a.v);
export const tension = (id, i, start, phases) => TEN[id][i] + pressure(id, i, start, phases).reduce((s, x) => s + x.v, 0);

// best month for a crisis within the horizon: the first acute one, otherwise the tensest
function best(id, start, phases, H) { let top = -1, at = 0; for (let i = 0; i < H; i++) { const t = tension(id, i, start, phases); if (t >= 50) return [i, true]; if (t > top + .5) { top = t; at = i; } } return [at, false]; }
export const alone = (id, phases, H) => best(id, {}, phases, H)[0];
export function schedule(ids, manual, phases, H) { // months for a combination: each crisis reacts to those that came before it
  const start = {}; for (const id of ids) if (manual[id] !== undefined) start[id] = Math.min(manual[id], H - 1);
  const rest = ids.filter(id => start[id] === undefined).map(id => [id, best(id, {}, phases, H)]).sort((a, b) => b[1][1] - a[1][1] || a[1][0] - b[1][0]);
  for (const [id] of rest) start[id] = best(id, start, phases, H)[0];
  return start; // the order of the keys is the order in which they were placed, so a crisis can only be explained by those before it
}

// chance that a project is in service by the end of month i. start: crises that break out, each of them stops the clock for some months
const lgs = z => 1 / (1 + Math.exp(-1.7 * z)), built = (p, y) => lgs((y - p.est[1]) / ((y < p.est[1] ? p.est[1] - p.est[0] : p.est[2] - p.est[1]) / 1.28));
export function finished(p, i, start = {}) {
  let y = 2027 + (i + 1) / 12; const hits = Object.entries(p.hit).filter(([k]) => start[k] !== undefined).map(([k, d]) => [2027 + start[k] / 12, d / 12]).sort((a, b) => a[0] - b[0]);
  for (const [s, d] of hits) if (y > s) y = d > 0 ? Math.max(s, y - d) : y + Math.min(-d, y - s);
  const z = built(p, 2027); return Math.max(0, (1 - p.never) * (built(p, y) - z) / (1 - z));
}
// what finished projects add to or take from the pressure on each crisis, month by month
const drift = start => Object.fromEntries(IDS.map(id => { const l = PROJECTS.flatMap(p => p.eff.filter(e => e[0] === id).map(e => [p, e[1]])); return [id, Array.from({ length: WIN_MONTHS }, (_, i) => l.reduce((s, [p, v]) => s + v * finished(p, i, start), 0))]; }));
const odds = (c, t, push, z) => Math.min(.9, c * (t / 50) ** .8 * Math.exp(push / 30) * z); // 30 points of pressure multiply the monthly odds by 2.7
export function calibrate(chance, phases) { // monthly factor for each crisis so that the undisturbed model gives the stated chance for 2027, mutual influence included
  const c = Object.fromEntries(IDS.map(id => [id, -Math.log(1 - chance[id].p) / TEN[id].slice(0, 12).reduce((s, t) => s + (t / 50) ** .8, 0)]));
  for (let k = 0; k < 7; k++) { const r = run({}, c, chance, phases); for (const id of IDS) { const o = q => q / (1 - q); c[id] *= o(chance[id].p) / o(Math.min(.99, Math.max(.004, r.flare(id, 12)))); } }
  return c;
}
const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function run(force, cal, chance, phases, res = {}) { // force: crises that surely start in the given month and run their full course. res: election results that are taken as given
  const rnd = dice(20270101);
  const D = drift(force), T = {}, G = {}, X = {}; for (const id of IDS) for (const o of [T, G, X]) o[id] = new Int16Array(N).fill(NEVER); // months in which a crisis starts, escalates and reaches its third phase
  const rv = dice(20280115); // elections have their own random numbers, so that they do not shuffle those of the crises
  for (let n = 0; n < N; n++) {
    const P = {}; for (const q of VOTE) { let u = rv(), i = 0; while (i < q.p.length - 1 && (u -= q.p[i]) >= 0) i++; for (const [id, x] of q.e[res[q.k] ?? i]) (P[id] ??= []).push([q.m, x]); }
    const st = {}, z = {}; for (const id of IDS) { st[id] = { on: false, p: 0, t: 0 }; z[id] = -Math.log(1 - rnd() * .999); } // z: how prone this version of the world is, so that a quiet first year also says something about the next
    for (let i = 0; i < WIN_MONTHS; i++) for (const id of IDS) {
      const c = st[id], r1 = rnd(), r2 = rnd(); let push = 0; for (const l of INTO[id]) { const o = st[l[0]]; if (o.on) push += l[2] * GAIN[o.p]; } if (P[id]) for (const [m, x] of P[id]) if (i >= m) push += x; // the same random numbers in every run keep comparisons stable
      if (T[id][n] === NEVER) { if (force[id] !== undefined ? i >= force[id] : r1 < odds(cal[id], TEN[id][i], push + D[id][i], z[id])) { T[id][n] = i; c.on = true; c.t = i; } }
      else if (c.on && (i - c.t) % PHASE === 0) {
        if (force[id] !== undefined) c.p = phaseAt(c.t, i, phases[id]);
        else { const adv = Math.min(.8, chance[id].grow * (1 + push / 50)); if (r2 < adv && c.p < phases[id] - 1) c.p++; else if (r2 > 1 - END) c.on = false; }
        if (c.p > 0 && G[id][n] === NEVER) G[id][n] = i; if (c.p > 1 && X[id][n] === NEVER) X[id][n] = i;
      }
    }
  }
  const upTo = (a, H) => { let k = 0; for (let n = 0; n < N; n++) if (a[n] < H) k++; return k / N; };
  return { flare: (id, H) => upTo(T[id], H), wide: (id, H) => upTo(G[id], H),
    median(id, H) { let k = 0; for (let i = 0; i < H; i++) { k = upTo(T[id], i + 1); if (k >= .5) return i; } return null; },
    any(H, m = 1, skip = []) { let k = 0; for (let n = 0; n < N; n++) { let q = 0; for (const id of IDS) if (G[id][n] < H && !skip.includes(id)) q++; if (q >= m) k++; } return k / N; },
    // The most likely course: at every fork the way that more of the remaining runs take. Each step only looks at runs in which all earlier steps came true.
    path(H) {
      let set = Array.from({ length: N }, (_, n) => n); const steps = [], left = new Set(IDS), share = (a, l = set) => l.filter(n => a[n] < H).length / l.length, med = a => { const v = set.map(n => a[n]).filter(x => x < H).sort((x, y) => x - y); return v[v.length >> 1]; };
      for (;;) { const c = [...left].map(id => [id, share(T[id])]).filter(x => x[1] >= .5).map(([id, q]) => [id, q, med(T[id])]).sort((a, b) => a[2] - b[2])[0]; if (!c) break;
        const [id, q, m] = c; left.delete(id); set = set.filter(n => T[id][n] < H); const w = share(G[id]), up = w >= .5; set = set.filter(n => G[id][n] < H === up); const x = up ? share(X[id]) : 0, top = x >= .5; if (up) set = set.filter(n => X[id][n] < H === top);
        steps.push({ id, m, p: q, w, up, g: up ? med(G[id]) : null, x, top, xm: top ? med(X[id]) : null }); }
      return { steps: steps.sort((a, b) => a.m - b.m), all: set.length / N, not: [...left].map(id => ({ id, p: share(T[id]), w: share(G[id]) })).sort((a, b) => b.p - a.p) };
    },
    outcomes(H) { const by = {}; for (let n = 0; n < N; n++) { const k = IDS.filter(id => G[id][n] < H).join(); by[k] = (by[k] || 0) + 1; } return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k ? k.split(',') : [], v / N]); } };
}
