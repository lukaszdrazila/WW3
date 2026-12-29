import { PACTS, INDICATORS, ADJ, SOV, DISPUTED, NOT_UN, BANDS, bandOf, INDEX, AT_WAR, RED_LIMIT } from './content/alignment.js';
import { DEFACTO } from './content/disputed.js';
export { PACTS, BANDS, bandOf, SOV, DISPUTED, INDEX, DEFACTO };
export const MOVED = {}; // index values changed by the reader, for example { CHN: { taiwan: 80 } }
export const indexValue = (id, ix, date) => MOVED[id]?.[ix.id] ?? Math.max(0, Math.min(100, ix.items.reduce((s, i) => s + (!i[0] || i[0] <= date ? i[1] : 0), 0)));
const atWar = (id, date) => AT_WAR[SOV[id] || id] && AT_WAR[SOV[id] || id] <= date;

export const inPact = (p, id, date) => p.members.includes(id)
  && (!p.from || p.from <= date) && (!p.joined?.[id] || p.joined[id] <= date) && (!p.left?.[id] || p.left[id] > date);

// All components of a country's score on a given day (ISO date).
export function factors(id, date) {
  id = SOV[id] || id; const out = [];
  if (DISPUTED[id]) return out;
  for (const p of PACTS) if (inPact(p, id, date)) {
    const v = p.weights?.[id] ?? p.w;
    if (v) out.push({ v, t: p.name, sub: p.kind, type: 'pact', pact: p.id, from: p.joined?.[id] || p.from || null });
  }
  for (const i of INDICATORS) {
    if (i.from && i.from > date) continue;
    const hit = i.rest ? !NOT_UN.includes(id) && !INDICATORS.slice(0, 3).some(x => x.list.includes(id)) : i.list.includes(id);
    if (hit) out.push({ v: i.w, t: i.text, type: 'indicator', from: i.from || null });
  }
  for (const ix of INDEX[id] || []) { const x = indexValue(id, ix, date), v = Math.round(x * ix.w); if (v) out.push({ v, t: ix.name, sub: `index ${x} of 100`, type: 'index', index: ix.id }); }
  for (const [from, v, t, src] of [...(ADJ[id] || []), ...(DEFACTO[id]?.f || [])]) if (!from || from <= date) out.push({ v, t, type: 'context', from, src });
  return out;
}
export const score = (id, date) => Math.max(atWar(id, date) ? -100 : RED_LIMIT, Math.min(100, factors(id, date).reduce((s, f) => s + f.v, 0)));
export const yearBefore = d => (+d.slice(0, 4) - 1) + d.slice(4).replace('02-29', '02-28');
export const trend = (id, date) => score(id, date) - score(id, yearBefore(date));

// Distance to the neighbouring bands, for "how close is it".
export function nextBands(s) {
  const i = BANDS.indexOf(bandOf(s));
  return { up: BANDS[i + 1] ? { band: BANDS[i + 1], by: BANDS[i + 1].min - s } : null, down: i > 0 ? { band: BANDS[i - 1], by: s - BANDS[i].min + 1 } : null };
}
// Continuous colour between the band colours.
const STOPS = [[-100, '#8f1f2c'], [-60, '#b63a43'], [-35, '#d9807a'], [-15, '#f0c8be'], [0, '#f4f4ef'], [15, '#c6dcef'], [38, '#7aacdd'], [65, '#3568b6'], [100, '#1c468c']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function gradient(s) {
  let i = 1; while (i < STOPS.length - 1 && s > STOPS[i][0]) i++;
  const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], t = (s - a) / (b - a), A = rgb(ca), B = rgb(cb);
  return '#' + A.map((v, k) => Math.round(v + (B[k] - v) * t).toString(16).padStart(2, '0')).join('');
}
