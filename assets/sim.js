// Model of how crises influence each other. Pure functions, no drawing.
// tension = level of the risk window in that month + pressure from every crisis already under way
// chance  = 2,000 random runs whose monthly odds are calibrated to the chance of a flare-up in 2027 (content/outlook.js and prediction markets)
import { WINDOWS, WIN_START, WIN_MONTHS, LINKS } from './content/windows.js';
import { PROJECTS } from './content/projects.js';
export const IDS = Object.keys(WINDOWS), PHASE = 3;
// elections: k = key, m = month from which the result counts, p = chances of the results, e = [crisis, points, why] for each result
let VOTE = []; export const setVotes = l => { VOTE = l; };
export const setNow = i => { for (const id of IDS) TEN[id].fill(0, 0, Math.max(0, Math.min(WIN_MONTHS - 1, i))); }; // months that have passed: nothing can start there any more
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
// 30 points of pressure multiply the monthly odds of an outbreak by 2.7
export function calibrate(chance, phases) { // monthly factor for each crisis so that the undisturbed model gives the stated chance for 2027, mutual influence included
  const c = Object.fromEntries(IDS.map(id => [id, -Math.log(1 - chance[id].p) / TEN[id].slice(0, 12).reduce((s, t) => s + (t / 50) ** .8, 0)]));
  for (let k = 0; k < 7; k++) { const r = run({}, c, chance, phases); for (const id of IDS) { const o = q => q / (1 - q); c[id] *= o(chance[id].p) / o(Math.min(.99, Math.max(.004, r.flare(id, 12)))); } }
  return c;
}
const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function run(force, cal, chance, phases, res = {}) { // force: crises that surely start in the given month and run their full course. res: election results that are taken as given
  const rnd = dice(20270101), rv = dice(20280115), K = IDS.length, D = drift(force), T = {}, G = {}, X = {}, ix = Object.fromEntries(IDS.map((id, k) => [id, k])); // elections have their own random numbers, so that they do not shuffle those of the crises
  for (const id of IDS) for (const o of [T, G, X]) o[id] = new Int16Array(N).fill(NEVER); // months in which a crisis starts, escalates and reaches its third phase
  const aT = IDS.map(id => T[id]), aG = IDS.map(id => G[id]), aX = IDS.map(id => X[id]), F = IDS.map(id => force[id] ?? -1), np = IDS.map(id => phases[id]), gr = IDS.map(id => chance[id].grow), inF = IDS.map(id => INTO[id].map(l => ix[l[0]])), inV = IDS.map(id => INTO[id].map(l => l[2]));
  const B = new Float64Array(K * WIN_MONTHS); IDS.forEach((id, k) => { for (let i = 0; i < WIN_MONTHS; i++) B[k * WIN_MONTHS + i] = cal[id] * (TEN[id][i] / 50) ** .8 * Math.exp(D[id][i] / 30); }); // odds of a month without the influence of other crises
  const on = new Uint8Array(K), ph = new Uint8Array(K), st = new Int16Array(K), z = new Float64Array(K), pull = new Float64Array(K * WIN_MONTHS), V = VOTE.map(q => ({ ...q, e: q.e.map(l => l.filter(x => ix[x[0]] !== undefined).map(x => [ix[x[0]], x[1]])) }));
  const O = new Uint8Array(N * V.length); // result of each election in each run
  for (let n = 0; n < N; n++) {
    pull.fill(0); V.forEach((q, a) => { let u = rv(), i = 0; while (i < q.p.length - 1 && (u -= q.p[i]) >= 0) i++; i = res[q.k] ?? i; O[n * V.length + a] = i; for (const [k, x] of q.e[i]) for (let m = Math.max(0, q.m); m < WIN_MONTHS; m++) pull[k * WIN_MONTHS + m] += x; });
    for (let k = 0; k < K; k++) { on[k] = ph[k] = 0; st[k] = 0; z[k] = -Math.log(1 - rnd() * .999); } // z: how prone this version of the world is, so that a quiet first year also says something about the next
    for (let i = 0; i < WIN_MONTHS; i++) for (let k = 0; k < K; k++) {
      const r1 = rnd(), r2 = rnd(), a = inF[k]; let push = pull[k * WIN_MONTHS + i]; for (let q = 0; q < a.length; q++) if (on[a[q]]) push += inV[k][q] * GAIN[ph[a[q]]]; // the same random numbers in every run keep comparisons stable
      if (aT[k][n] === NEVER) { if (F[k] >= 0 ? i >= F[k] : r1 < Math.min(.9, B[k * WIN_MONTHS + i] * z[k] * (push ? Math.exp(push / 30) : 1))) { aT[k][n] = i; on[k] = 1; st[k] = i; } }
      else if (on[k] && (i - st[k]) % PHASE === 0) {
        if (F[k] >= 0) ph[k] = phaseAt(st[k], i, np[k]);
        else { const adv = Math.min(.8, gr[k] * (1 + push / 50)); if (r2 < adv && ph[k] < np[k] - 1) ph[k]++; else if (r2 > 1 - END) on[k] = 0; }
        if (ph[k] > 0 && aG[k][n] === NEVER) aG[k][n] = i; if (ph[k] > 1 && aX[k][n] === NEVER) aX[k][n] = i;
      }
    }
  }
  const upTo = (a, H) => { let k = 0; for (let n = 0; n < N; n++) if (a[n] < H) k++; return k / N; };
  return { flare: (id, H) => upTo(T[id], H), wide: (id, H) => upTo(G[id], H),
    median(id, H) { let k = 0; for (let i = 0; i < H; i++) { k = upTo(T[id], i + 1); if (k >= .5) return i; } return null; },
    any(H, m = 1, skip = []) { let k = 0; for (let n = 0; n < N; n++) { let q = 0; for (const id of IDS) if (G[id][n] < H && !skip.includes(id)) q++; if (q >= m) k++; } return k / N; },
    // The most likely course: at every fork the way that more of the remaining runs take. A step looks at runs in which the earlier steps came true, as long as enough of them are left to count.
    path(H) {
      const FEW = 350, all = Array.from({ length: N }, (_, n) => n); let set = all; const steps = [], left = new Set(IDS), share = (a, l = set) => l.length ? l.filter(n => a[n] < H).length / l.length : 0, med = (a, l) => { const v = l.map(n => a[n]).filter(x => x < H).sort((x, y) => x - y); return v[v.length >> 1]; }, keep = f => { const q = set.filter(f); if (q.length >= FEW) set = q; }, tests = [];
      for (;;) { const c = [...left].map(id => [id, share(T[id])]).filter(x => x[1] >= .5).map(([id, q]) => [id, q, med(T[id], set)]).sort((a, b) => a[2] - b[2])[0]; if (!c) break;
        const [id, q, m] = c; left.delete(id); const own = set.filter(n => T[id][n] < H), w = share(G[id], own), up = w >= .5, own2 = own.filter(n => G[id][n] < H === up), x = up ? share(X[id], own2) : 0, top = x >= .5, t = n => T[id][n] < H && G[id][n] < H === up && (!up || X[id][n] < H === top);
        tests.push(t); steps.push({ id, m, p: q, w, up, g: up ? med(G[id], own2) : null, x, top, xm: top ? med(X[id], own2) : null }); keep(n => T[id][n] < H); keep(t); }
      return { steps: steps.sort((a, b) => a.m - b.m), all: all.filter(n => tests.every(t => t(n))).length / N, not: [...left].map(id => ({ id, p: share(T[id]), w: share(G[id]) })).sort((a, b) => b.p - a.p) };
    },
    // The way to one or more crises and what follows, read from the runs in which all of them start. base = how often the same would have happened anyway.
    around(ids, H = WIN_MONTHS) {
      const set = []; for (let n = 0; n < N; n++) if (ids.every(id => T[id][n] < H)) set.push(n); const R = set.length; if (R < 40) return { runs: R, of: N };
      const at = set.map(n => Math.max(...ids.map(id => T[id][n]))), q = (l, s) => [...l].sort((x, y) => x - y)[Math.floor((l.length - 1) * s)], cum = Object.fromEntries(IDS.map(o => { const c = new Float64Array(H + 1); for (let n = 0; n < N; n++) for (let i = T[o][n] + 1; i <= H; i++) c[i]++; return [o, c]; })); // cum[o][i] = runs in which o has started before month i
      const rest = IDS.filter(o => !ids.includes(o)), before = rest.map(o => { const h = set.filter((n, j) => T[o][n] < at[j]); return { id: o, p: h.length / R, base: at.reduce((s, t) => s + cum[o][t], 0) / N / R, m: h.length ? q(h.map(n => T[o][n]), .5) : null }; }).sort((x, y) => y.p - x.p);
      const next = rest.map(o => { let k = 0, r = 0, b = 0; const d = []; set.forEach((n, j) => { const t = at[j], e = Math.min(H, t + 13); if (T[o][n] >= t) { r++; if (T[o][n] < e) { k++; d.push(T[o][n]); } const w = N - cum[o][t]; b += w ? (cum[o][e] - cum[o][t]) / w : 0; } }); return { id: o, p: r ? k / r : 0, base: r ? b / r : 0, free: r / R, m: d.length ? q(d, .5) : null }; }).filter(x => x.free > .1).sort((x, y) => y.p - x.p);
      const votes = V.map((v, a) => { const c = new Array(v.p.length).fill(0); let r = 0; set.forEach((n, j) => { if (v.m <= at[j]) { r++; c[O[n * V.length + a]]++; } }); return { k: v.k, share: r / R, p: c.map(x => r ? x / r : 0), base: v.p }; }), one = ids[0];
      return { runs: R, of: N, m: q(at, .5), lo: q(at, .25), hi: q(at, .75), own: ids.map(id => ({ id, m: q(set.map(n => T[id][n]), .5) })).sort((x, y) => x.m - y.m), before, next, votes, alone: set.filter((n, j) => !INTO[one].some(l => !ids.includes(l[0]) && T[l[0]][n] < at[j])).length / R, grow: set.filter(n => G[one][n] < H).length / set.length };
    },
    outcomes(H) { const by = {}; for (let n = 0; n < N; n++) { const k = IDS.filter(id => G[id][n] < H).join(); by[k] = (by[k] || 0) + 1; } return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k ? k.split(',') : [], v / N]); } };
}
