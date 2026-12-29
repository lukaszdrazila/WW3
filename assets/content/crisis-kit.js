// A crisis written in one place. crises-*.js hold the texts, this file cuts them into the shapes that the rest of the site uses.
// step(side, who, what it does, camera, title, text, places [lon, lat, name, note, result], arrows [kind, [from, to], unit, side?], why now, forces, economy, extra {x, w, o} as in forces.js)
export const L = s => s.trim().split(/\s+/), W = 'https://en.wikipedia.org/wiki/';
export const q = (at, y, n) => ({ at, y, n });
export const ar = (side, kind, c, t) => ({ side, kind, c, t });
export const step = (side, who, act, v, t, x, p, a, y, f, e, more = {}) => ({ y, m: { side, who, act, v, t, x, p: p.map(k => k.slice(0, 4)), a: a.map(k => k[3] ? [k[0], k[1], k[3]] : [k[0], k[1]]), z: null }, F: { f, e, ...(a.length ? { u: a.map(k => k[2]) } : {}), ...more, s: p.map(k => k[4]) } });
export const ending = (t, p, d, win, x, v, s, c, o = []) => ({ t, p, d, win, x, v, s, o, c });
// what one crisis object becomes in each of the content files
export const cut = c => ({
  scenario: { id: c.id, name: c.name, ...(c.sides ? { sides: c.sides } : {}), view: c.view, risk: c.risk, trigger: c.trigger, treaty: c.treaty, phases: c.phases.map(p => ({ t: p.t, x: p.x, roles: p.roles, arrows: p.arrows })), signs: c.signs },
  story: { open: { w: 'Before it starts', t: c.open[0], x: c.open[1], v: c.open[2] }, beats: c.phases.map((p, i) => ({ w: ['First weeks', 'A few months later', 'Half a year in'][i], t: p.b[0], x: p.b[1], v: p.b[2] })), end: { w: 'Way out', t: c.end[0], x: c.end[1], v: c.end[2] } },
  moments: c.phases.map(p => p.m.map(s => s.m)), forces: c.phases.map(p => p.m.map(s => s.F)), wars: { war: c.war.map(s => ({ ...s.m, F: s.F })), ends: c.ends },
  when: { p: c.phases.map(p => p.y), s: c.phases.map(p => p.m.map(s => s.y)), w: c.war.map(s => s.y) }, pace: c.pace, windows: c.windows.map(([from, to, level, why]) => ({ from, to, level, why })),
  chance: { p: 0, grow: c.grow, see: c.see || [], what: c.what }, est: c.est, bloc: c.bloc, hyb: c.hyb, limited: c.limited
});
