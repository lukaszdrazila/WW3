// Month-by-month model of how crises influence each other. Pure functions, no drawing.
// risk = level of the risk window in that month + pressure from every crisis already under way, 100 = broken out
import { WINDOWS, WIN_START, WIN_MONTHS, LINKS } from './content/windows.js';
export const BASE = [8, 20, 35, 50], SPREAD = 70, PHASE = 3, GAIN = [.5, .8, 1]; // points by window level, threshold, months per phase, share of the influence by phase
export const mon = i => { const [y, m] = WIN_START.split('-').map(Number), t = y * 12 + m - 1 + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
export const winAt = (id, m) => (WINDOWS[id] || []).find(w => w.from <= m && w.to >= m);
export const phaseAt = (start, i, n) => Math.min(n - 1, Math.floor((i - start) / PHASE));
export function simulate(chosen, chain, phases) {
  const ids = Object.keys(WINDOWS), start = { ...chosen }, by = {}, risk = {}, add = {}; for (const id of ids) { risk[id] = []; add[id] = []; }
  for (let i = 0; i < WIN_MONTHS; i++) for (const id of ids) {
    const on = start[id] !== undefined && i >= start[id];
    const a = on ? [] : LINKS.filter(l => l[1] === id && start[l[0]] !== undefined && i >= start[l[0]]).map(l => ({ from: l[0], v: Math.round(l[2] * GAIN[Math.min(2, phaseAt(start[l[0]], i, phases[l[0]]))]), why: l[3] })).sort((x, y) => y.v - x.v);
    const r = on ? 100 : Math.min(99, BASE[winAt(id, mon(i))?.level || 0] + a.reduce((s, x) => s + x.v, 0));
    risk[id][i] = r; add[id][i] = a;
    if (chain && !on && a.length && r >= SPREAD && (start[id] === undefined || start[id] > i + 1) && i + 1 < WIN_MONTHS) { start[id] = i + 1; by[id] = a[0].from; }
  }
  return { ids, risk, add, start, by };
}
