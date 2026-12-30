import { theatre, siteOf } from './units.js';
import * as ml from '../vendor/maplibre-gl.js';
import { addIcons, AFF, SIDE } from './icons.js';
import { lang, locData, locField, rtl } from './i18n.js';
import { BASES, FLEETS, CHOKES, ROUTES, RES_TYPES, RESOURCES, PORTS, STRATEGIC } from './content/places.js';
ml.setWorkerUrl(new URL('../vendor/maplibre-gl-worker.js', import.meta.url).href);

const FC = f => ({ type: 'FeatureCollection', features: f });
const pt = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: c } });
const line = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: c } });
const side = s => s === 'blue' || s === 'red' ? s : 'none';

// ---- arrows in the style of a staff map: tapered body, curved, with a head
const merc = ([x, y]) => [x, Math.log(Math.tan(Math.PI / 4 + y * Math.PI / 360)) * 180 / Math.PI];
const inv = ([x, y]) => [x, Math.atan(Math.exp(y * Math.PI / 180)) * 360 / Math.PI - 90];
export function arrow(a, kind, where = .45) {
  const p = a.map(merc), s = p[0], e = p[p.length - 1], dx = e[0] - s[0], dy = e[1] - s[1], len = Math.hypot(dx, dy) || 1e-6;
  const m = p.length > 2 ? p[1] : [(s[0] + e[0]) / 2 - dy * .16, (s[1] + e[1]) / 2 + dx * .16], N = 26, mid = [];
  for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; mid.push([u * u * s[0] + 2 * u * t * m[0] + t * t * e[0], u * u * s[1] + 2 * u * t * m[1] + t * t * e[1]]); }
  const n = i => { const A = mid[Math.max(0, i - 1)], B = mid[Math.min(N, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [-(B[1] - A[1]) / l, (B[0] - A[0]) / l]; };
  const k = kind === 'ground' ? 1 : kind === 'naval' ? .62 : .3, hi = Math.round(N * (kind === 'air' ? .95 : .72)), L = [], R = [];
  const off = (i, w) => { const q = n(i); L.push([mid[i][0] + q[0] * w, mid[i][1] + q[1] * w]); R.push([mid[i][0] - q[0] * w, mid[i][1] - q[1] * w]); };
  if (kind !== 'air') for (let i = 0; i <= hi; i++) off(i, len * k * (.075 - .035 * i / hi));
  off(hi, len * (kind === 'ground' ? .115 : kind === 'naval' ? .09 : .02));
  const ring = [...L, mid[N], ...R.reverse()]; ring.push(ring[0]);
  return { poly: [ring.map(inv)], mid: mid.slice(0, hi + 1).map(inv), label: inv(mid[Math.round(N * where)]) };
}
// the first part of an arrow (k from 0 to 1) and a point on its way, for animation
const curve = c => { const p = c.map(merc), s = p[0], e = p[p.length - 1]; return [s, p.length > 2 ? p[1] : [(s[0] + e[0]) / 2 - (e[1] - s[1]) * .16, (s[1] + e[1]) / 2 + (e[0] - s[0]) * .16], e]; };
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const along = (c, k) => { const [s, m, e] = curve(c); return inv(mix(mix(s, m, k), mix(m, e, k), k)); };
const part = (c, k) => { const [s, m, e] = curve(c); return [inv(s), inv(mix(s, m, k)), inv(mix(mix(s, m, k), mix(m, e, k), k))]; };
const oval = ([x, y, w, h]) => [Array.from({ length: 73 }, (_, i) => { const a = i / 36 * Math.PI; return [x + w / 111.3 / Math.cos(y * Math.PI / 180) * Math.cos(a), y + h / 111.3 * Math.sin(a)]; })];
export function arrowFeatures(list) {
  const f = [];
  for (const a of list) { const g = arrow(a.c, a.kind, a.side === 'link' ? .62 : .45), p = { side: a.side === 'link' ? 'link' : side(a.side), kind: a.kind, t: a.t || '', d: a.d || '', conf: a.conf || '', id: a.id ?? '', len: Math.round(Math.hypot(a.c.at(-1)[0] - a.c[0][0], a.c.at(-1)[1] - a.c[0][1])) };
    if (a.side !== 'link') f.push({ type: 'Feature', properties: { ...p, g: 'poly' }, geometry: { type: 'Polygon', coordinates: g.poly } });
    if (a.kind === 'air') f.push({ ...line(g.mid, { ...p, g: 'line' }) });
    f.push(pt(g.label, { ...p, g: 'label' })); }
  return FC(f);
}

// the head of an arrow across an ocean would cover a whole country once the reader comes close, so it fades
const FAR = ['interpolate', ['linear'], ['zoom'], 4.8, ['match', ['get', 'kind'], 'naval', .78, .92], 6.6, ['case', ['>', ['get', 'len'], 7], .1, ['match', ['get', 'kind'], 'naval', .78, .92]]];
const SCOL = ['match', ['get', 'side'], 'blue', SIDE.blue, 'red', SIDE.red, 'link', '#b45f06', '#46525e'];
const RCOL = ['match', ['get', 'type'], 'sea', '#d7e6ef', 'energy', '#f0a63a', 'oil', '#1d1d1d', 'gas', '#d9700e', 'rail', '#7a4a2b', 'cable', '#a968d6', '#888'];
export const PJ = ['#5f6e79', '#c26a00', '#0b8a4a']; // probably not finished, could be, probably finished
const PJCOL = ['match', ['get', 'lv'], 2, PJ[2], 1, PJ[1], PJ[0]];
export const ROUTE_COL = { sea: '#d7e6ef', energy: '#f0a63a', oil: '#1d1d1d', gas: '#d9700e', rail: '#7a4a2b', cable: '#a968d6' };
export const ROUTE_NAME = { sea: 'Sea lane', energy: 'Tanker route', oil: 'Oil pipeline', gas: 'Gas pipeline', rail: 'Rail corridor', cable: 'Data cable' };

export const LAYERS = [ // id, label, default, style layers, group
  ['front', 'Ukrainian front and occupied areas', 1, ['occ', 'pre', 'cont', 'front-other', 'occ-line', 'pre-line', 'occ-ukr'], 'War'],
  ['dirs', 'Directions of attack', 1, ['ax-poly', 'ax-line', 'ax-label', 'link-label', 'front-arrows'], 'War'],
  ['events', 'Events', 1, ['events', 'events-n'], 'War'],
  ['conflicts', 'Conflict zones', 1, ['conf-ring', 'conf-dot', 'conf-label'], 'War'],
  ['control', 'Who holds what in the other wars', 1, ['ctl', 'ctl-line', 'tw-own', 'tw-fill', 'tw-mix', 'tw-line', 'tw-dot', 'tw-name'], 'War'],
  ['affected', 'Regions hit by violence', 1, ['af-fill', 'af-line'], 'War'],
  ['hybrid', 'Hybrid attacks: hacking, sabotage, cables', 1, ['hybrid'], 'War'],
  ['units', 'Russian units and airfields', 0, ['units', 'airfields'], 'War'],
  ['colours', 'Colours of alignment', 1, [], 'Politics and borders'],
  ['disputes', 'Disputed territories and claim lines', 1, ['disp', 'disp-line', 'claims', 'disp-pt', 'disp-label'], 'Politics and borders'],
  ['maritime', 'Maritime boundaries (EEZ)', 1, ['sea-eez', 'sea-agreed', 'sea-unset', 'dash', 'sea-cont'], 'Politics and borders'],
  ['regions', 'Regions inside countries', 1, ['regions'], 'Politics and borders'],
  ['depth', 'Sea depth', 1, ['base', 'sea-live'], 'Geography'],
  ['terrain', 'Mountains and hill shading', 1, ['relief', 'hill'], 'Geography'],
  ['rivers', 'Rivers and lakes', 1, ['rivers', 'lakes', 'lakes-line', 'river-names'], 'Geography'],
  ['geonames', 'Names of seas and landforms', 1, ['sea-names', 'geo-names'], 'Geography'],
  ['bases', 'Military bases', 0, ['bases'], 'Strategic places'],
  ['fleets', 'Carriers at sea', 1, ['fleets'], 'Strategic places'],
  ['ports', 'Ports', 0, ['ports'], 'Strategic places'],
  ['strategic', 'Strategic cities and sites', 0, ['strategic'], 'Strategic places'],
  ['chokes', 'Straits and chokepoints', 1, ['chokes'], 'Strategic places'],
  ['sea', 'Trade routes at sea', 0, ['rt-sea'], 'Economy'],
  ['energy', 'Tanker routes', 0, ['rt-energy'], 'Economy'],
  ['oil', 'Oil pipelines', 0, ['nt-oil', 'rt-oil'], 'Economy'],
  ['gas', 'Gas pipelines', 0, ['nt-gas', 'rt-gas'], 'Economy'],
  ['rail', 'Rail corridors', 0, ['rt-rail'], 'Economy'],
  ['cable', 'Data cables', 0, ['nt-cable', 'rt-cable'], 'Economy'],
  ['projects', 'Planned and under construction', 0, ['pj-case', 'pj', 'pj-done', 'pj-dot', 'pj-label', 'pj-name'], 'Economy'],
  ['resources', 'Mines, oil fields, chips and grain', 0, ['resources'], 'Raw materials'],
  ['areas', 'Areas where raw materials occur', 1, ['ar-fill', 'ar-case', 'ar-line', 'ar-dash', 'ar-label'], 'Raw materials'],
  ['cities', 'Capitals and cities', 1, ['capitals', 'cities'], 'Labels'],
  ['names', 'Country names', 1, ['names'], 'Labels'],
  ['detail', 'Roads, rivers and towns when zoomed in', 1, ['d-urban', 'd-water', 'd-ocean', 'd-river', 'd-road', 'd-rail', 'd-place'], 'Labels']
];

// depth colours, the same as in scripts/build_relief.py
export const DEPTH = [[-10000, '#04121f'], [-7000, '#071b2c'], [-5500, '#0b2538'], [-4000, '#113247'], [-2500, '#184158'], [-1000, '#22546d'], [-200, '#2f6b85'], [-60, '#3b7d97'], [-1, '#4c91a9']];
const HERE = document.baseURI.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

export async function createMap(el, { data, on, view }) {
  const empty = FC([]), routes = FC(ROUTES.map((r, i) => line(r.c, { i, type: r.type, status: r.status, name: r.name })));
  const T = (field, size, extra = {}) => ({ 'text-field': field, 'text-size': size, 'text-optional': true, ...extra });
  const HALO = { 'text-color': '#13202b', 'text-halo-color': 'rgba(255,255,255,.88)', 'text-halo-width': 1.4 };
  const src = d => ({ type: 'geojson', data: d });
  const cn = FC(Object.entries(data.countries).filter(([i, c]) => c.k <= 7 && i !== 'ATA' && !c.nolabel).map(([id, c]) => pt(c.c, { id, n: c.n, k: c.k })));
  const top = {}; for (const [, , n, r] of data.cities) top[n] = Math.min(top[n] ?? 99, r); // Athens in Georgia keeps its English name, only the largest city of a name is translated
  const cities = data.cities.map(([x, y, n, r, cap]) => pt([x, y], { n, r, cap, ...(r > top[n] && { 'n~': n }) }));
  const rt = (type, w, dash) => ({ id: 'rt-' + type, type: 'line', source: 'routes', filter: ['==', ['get', 'type'], type], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': RCOL, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, w * .8, 6, w * 1.8], 'line-opacity': ['match', ['get', 'status'], 'closed', .55, 'planned', .6, .95], ...(dash ? { 'line-dasharray': dash } : { 'line-dasharray': ['match', ['get', 'status'], 'open', ['literal', [1, 0]], 'disrupted', ['literal', [3, 1.6]], 'closed', ['literal', [.6, 2.2]], ['literal', [1.4, 2]]] }) } });
  const nt = (t, col) => ({ id: 'nt-' + t, type: 'line', source: 'net', filter: ['==', ['get', 't'], t], layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': col, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .35, 4, .9, 8, 2], 'line-opacity': ['match', ['get', 's'], ['operating', ''], .62, .4] } });
  const style = {
    version: 8, sources: {
      world: { ...src(data.world), promoteId: 'id', attribution: 'Natural Earth' }, control: src(data.control), affected: src('data/affected.json'), regions: src('data/regions.json'),
      bounds: { ...src('data/boundaries.json'), attribution: '<a href="https://www.marineregions.org/">Marine Regions</a> (CC BY 4.0)' }, disputes: src('data/disputes.json'),
      front: { ...src(empty), attribution: '<a href="https://deepstatemap.live/en">DeepStateMap</a>' }, fpts: src(empty), axes: src(empty), events: src(empty), plan: src(empty), planpts: src(empty),
      conflicts: src(empty), routes: src(routes), net: { ...src(empty), attribution: '<a href="https://globalenergymonitor.org/">Global Energy Monitor</a> (CC BY 4.0), <a href="https://www.submarinecablemap.com/">TeleGeography</a>' }, towns: { ...src(empty), attribution: 'War maps: <a href="https://en.wikipedia.org/wiki/User:Tradedia">Wikipedia</a> (CC BY-SA 4.0)' }, townz: src(empty), names: src(cn), cities: src(FC(cities)),
      bases: src(FC(BASES.map((b, i) => pt(b.c, { i, icon: `base-${b.type}-${side(b.side)}`, n: b.name })))), fleets: src(FC(FLEETS.map((b, i) => pt(b.c, { i, icon: 'fleet-' + side(b.side), n: b.name })))),
      ports: src(FC(PORTS.map((b, i) => pt(b.c, { i, s: b.s, n: b.name })))), strategic: src(FC(STRATEGIC.map((b, i) => pt(b.c, { i, s: b.s, n: b.name })))),
      chokes: src(FC(CHOKES.map((b, i) => pt(b.c, { i, icon: 'choke-' + b.status, n: b.name })))), resources: src(FC(RESOURCES.map((b, i) => pt(b.c, { i, icon: 'res-' + b.t, s: b.s, n: b.name })))), elect: src(empty), zones: src(empty), znpts: src(empty), hybrid: src(empty), deps: src(empty), areas: src(empty), apts: src(empty), contested: src('data/contested.json'), zone: src(empty), fx: src(empty), proj: src(empty),
      base: { type: 'raster', tiles: [HERE + 'tiles/base/{z}/{x}/{y}.webp'], tileSize: 1024, maxzoom: 3 }, relief: { type: 'raster', tiles: [HERE + 'tiles/relief/{z}/{x}/{y}.webp'], tileSize: 1024, maxzoom: 2 },
      dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 12, attribution: '<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>' },
      rivers: src('data/rivers.json'), lakes: src('data/lakes.json'), defacto: src(data.defacto), geo: src(FC(data.geonames.filter(g => !Object.values(data.countries).some(c => c.n === g[2])).map(([x, y, n, k, r]) => pt([x, y], { n, k, r })))),
      osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © OpenMapTiles, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#17384d' } },
      { id: 'base', type: 'raster', source: 'base', paint: { 'raster-fade-duration': 0 } },
      { id: 'sea-live', type: 'color-relief', source: 'dem', minzoom: 5, paint: { 'color-relief-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 6, 1], 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...DEPTH.flat(), 0, 'rgba(76,145,169,0)'] } },
      { id: 'sea-eez', type: 'line', source: 'bounds', filter: ['==', ['get', 't'], 'eez'], paint: { 'line-color': '#7fa9c0', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .4, 6, 1.1], 'line-opacity': .55 } },
      { id: 'sea-agreed', type: 'line', source: 'bounds', filter: ['in', ['get', 't'], ['literal', ['agreed', 'median']]], paint: { 'line-color': '#a9cadb', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 6, 1.5], 'line-dasharray': [4, 2], 'line-opacity': .8 } },
      { id: 'sea-unset', type: 'line', source: 'bounds', filter: ['==', ['get', 't'], 'unsettled'], paint: { 'line-color': '#ffb454', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .8, 6, 2], 'line-dasharray': [2, 1.6] } },
      { id: 'sea-cont', type: 'fill', source: 'contested', paint: { 'fill-pattern': 'h-claim', 'fill-opacity': ['match', ['get', 'k'], 'ov', .55, .28] } },
      { id: 'zn-x', type: 'fill', source: 'zones', filter: ['in', ['get', 'k'], ['literal', ['x', 'xj']]], paint: { 'fill-color': '#8fe3d6', 'fill-opacity': .17 } },
      { id: 'zn-eez', type: 'fill', source: 'zones', filter: ['==', ['get', 'k'], 'eez'], paint: { 'fill-color': '#46d3c0', 'fill-opacity': .36 } },
      { id: 'zn-ts', type: 'fill', source: 'zones', filter: ['==', ['get', 'k'], 'ts'], paint: { 'fill-color': '#0c8f80', 'fill-opacity': .55 } },
      { id: 'zn-jr', type: 'fill', source: 'zones', filter: ['==', ['get', 'k'], 'jr'], paint: { 'fill-pattern': 'h-joint' } },
      { id: 'zn-ov', type: 'fill', source: 'zones', filter: ['in', ['get', 'k'], ['literal', ['ov', 'xo', 'h']]], paint: { 'fill-pattern': 'h-claim' } },
      { id: 'zn-line', type: 'line', source: 'zones', filter: ['in', ['get', 'k'], ['literal', ['eez', 'jr', 'x', 'xj']]], paint: { 'line-color': '#d6fff7', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .7, 6, 1.4], 'line-opacity': ['match', ['get', 'k'], 'eez', .3, .55] } },
      { id: 'zn-oline', type: 'line', source: 'zones', filter: ['in', ['get', 'k'], ['literal', ['ov', 'xo', 'h']]], paint: { 'line-color': '#ffc069', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .8, 6, 1.6], 'line-dasharray': [2, 1.4], 'line-opacity': .55 } },
      { id: 'zn-os', type: 'line', source: 'zones', filter: ['==', ['get', 'k'], 'os'], paint: { 'line-color': '#eafffb', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.3, 6, 2.8] } }, // the sea as the chosen state sees it, in one line
      { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': '#ddd', 'fill-antialias': true } },
      { id: 'dfc', type: 'fill', source: 'defacto', paint: { 'fill-color': '#ddd' } },
      { id: 'pact', type: 'fill', source: 'world', layout: { visibility: 'none' }, filter: ['==', ['get', 'id'], ''], paint: { 'fill-color': '#ddd' } },
      { id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-fade-duration': 0, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 0, .75, 4, .9, 5, .9, 6.2, 0] } },
      { id: 'hill', type: 'hillshade', source: 'dem', minzoom: 5, paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 5, 0, 6.2, .55, 11, .4], 'hillshade-shadow-color': 'rgba(10,16,24,.8)', 'hillshade-highlight-color': 'rgba(255,255,255,.45)', 'hillshade-accent-color': 'rgba(20,24,30,.35)' } },
      { id: 'lakes', type: 'fill', source: 'lakes', filter: ['<=', ['get', 'r'], ['step', ['zoom'], 1, 2.5, 3, 4, 9]], paint: { 'fill-color': '#3b7d97' } },
      { id: 'lakes-line', type: 'line', source: 'lakes', minzoom: 3, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 1, 4, 9]], paint: { 'line-color': '#1d4a60', 'line-width': .6 } },
      { id: 'rivers', type: 'line', source: 'rivers', minzoom: 2, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 3, 3, 5, 4, 9]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#58aed6', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, .55, 4, .9], 'line-width': ['interpolate', ['linear'], ['zoom'], 2, .5, 5, ['interpolate', ['linear'], ['get', 'r'], 1, 1.9, 7, .7], 8, 2.4] } },
      { id: 'd-urban', type: 'fill', source: 'osm', 'source-layer': 'landuse', minzoom: 7, filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'military']]], paint: { 'fill-color': '#4b5963', 'fill-opacity': .22 } },
      { id: 'd-water', type: 'fill', source: 'osm', 'source-layer': 'water', minzoom: 5.5, filter: ['!=', ['get', 'class'], 'ocean'], paint: { 'fill-color': '#3b7d97', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, 0, 6.5, .95] } },
      { id: 'd-ocean', type: 'fill', source: 'osm', 'source-layer': 'water', minzoom: 7, filter: ['==', ['get', 'class'], 'ocean'], paint: { 'fill-color': '#3f8098', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 8.5, 1] } },
      { id: 'd-river', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 6.5, filter: ['==', ['get', 'class'], 'river'], paint: { 'line-color': '#58aed6', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, .8, 11, 2.6] } },
      { id: 'ar-fill', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'col'], 'fill-opacity': ['case', ['has', 'w'], .12, .46] } },
      { id: 'ar-case', type: 'line', source: 'areas', filter: ['!', ['has', 'w']], paint: { 'line-color': '#fff', 'line-opacity': .75, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 4.5] } },
      { id: 'ar-line', type: 'line', source: 'areas', filter: ['==', ['get', 'k'], 1], paint: { 'line-color': ['get', 'col'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1, 6, 2], 'line-opacity': ['case', ['has', 'w'], .5, 1] } },
      { id: 'ar-dash', type: 'line', source: 'areas', filter: ['==', ['get', 'k'], 0], paint: { 'line-color': ['get', 'col'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1, 6, 2], 'line-dasharray': [2.4, 1.4] } },
      { id: 'ctl', type: 'fill', source: 'control', paint: { 'fill-pattern': 'h-mix', 'fill-opacity': .6 } },
      { id: 'disp', type: 'fill', source: 'disputes', filter: ['!', ['in', ['get', 'name'], ['literal', ['Taiwan', 'Crimea', 'Kosovo']]]], paint: { 'fill-pattern': 'h-dispute', 'fill-opacity': .85 } },
      { id: 'zn-an', type: 'fill', source: 'zones', filter: ['==', ['get', 'k'], 'an'], paint: { 'fill-pattern': 'h-claim', 'fill-opacity': .8 } },
      { id: 'zn-l', type: 'fill', source: 'zones', filter: ['==', ['get', 'k'], 'l'], paint: { 'fill-pattern': ['match', ['get', 'm'], 'want', 'h-want', 'h-hold'] } },
      { id: 'af-fill', type: 'fill', source: 'affected', paint: { 'fill-pattern': ['match', ['get', 'k'], ...Object.entries(AFF).flatMap(([k, v]) => [k, 't-0-' + v[1]]), 't-0-1'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 1, .5, 5, .62, 8, .3] } },
      { id: 'tw-own', type: 'fill', source: 'townz', filter: ['==', ['get', 'own'], 1], paint: { 'fill-color': '#000', 'fill-opacity': 0 } }, // held by the government: the country keeps its colour
      { id: 'tw-fill', type: 'fill', source: 'townz', filter: ['has', 'col'], paint: { 'fill-color': ['get', 'col'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .94, 8, .78, 11, .45] } },
      { id: 'tw-mix', type: 'fill', source: 'townz', filter: ['has', 'tex'], paint: { 'fill-pattern': ['get', 'tex'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .9, 8, .75, 11, .45] } },
      { id: 'cont', type: 'fill', source: 'front', filter: ['==', ['get', 'k'], 'contested'], paint: { 'fill-pattern': 'h-gray', 'fill-opacity': .95 } },
      { id: 'occ', type: 'fill', source: 'front', filter: ['==', ['get', 'k'], 'occupied'], paint: { 'fill-color': '#bf1626', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .92, 9, .5] } },
      { id: 'pre', type: 'fill', source: 'front', filter: ['==', ['get', 'k'], 'pre2022'], paint: { 'fill-color': '#7c1030', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .9, 9, .5] } },
      { id: 'front-other', type: 'fill', source: 'front', filter: ['==', ['get', 'k'], 'other'], paint: { 'fill-color': '#a63350', 'fill-opacity': .7 } },
      { id: 'occ-ukr', type: 'fill', source: 'front', filter: ['==', ['get', 'k'], 'ukr'], paint: { 'fill-color': '#1d56b8', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, .92, 9, .5], 'fill-outline-color': '#0b2f6d' } },
      { id: 'd-road', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 5.5, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]], paint: { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk'], '#7d5b1c', '#5d6a73'], 'line-opacity': .7, 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, ['match', ['get', 'class'], ['motorway', 'trunk'], .7, .25], 11, ['match', ['get', 'class'], ['motorway', 'trunk'], 3, 1.6]] } },
      { id: 'd-rail', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 7.5, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': '#27323a', 'line-width': 1, 'line-dasharray': [4, 2] } },
      { id: 'regions', type: 'line', source: 'regions', minzoom: 3.6, paint: { 'line-color': '#26333e', 'line-opacity': .38, 'line-width': .7 } },
      { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': '#22313d', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .45, 5, 1.3] } },
      { id: 'occ-line', type: 'line', source: 'front', filter: ['==', ['get', 'k'], 'occupied'], paint: { 'line-color': '#6d0611', 'line-width': ['interpolate', ['linear'], ['zoom'], 3, .6, 8, 2.2] } },
      { id: 'pre-line', type: 'line', source: 'front', filter: ['==', ['get', 'k'], 'pre2022'], paint: { 'line-color': '#4b0a1e', 'line-width': .8, 'line-dasharray': [3, 2] } },
      { id: 'ctl-line', type: 'line', source: 'control', paint: { 'line-color': '#3a2c46', 'line-width': 1, 'line-dasharray': [3, 2], 'line-opacity': .8 } },
      { id: 'af-line', type: 'line', source: 'affected', paint: { 'line-color': '#3a2c46', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 6, 1.5], 'line-dasharray': [3, 2] } },
      { id: 'tw-line', type: 'line', source: 'townz', filter: ['!=', ['get', 'own'], 1], paint: { 'line-color': '#1d2730', 'line-width': ['interpolate', ['linear'], ['zoom'], 2, .4, 8, 1.4], 'line-opacity': .75 } },
      { id: 'disp-line', type: 'line', source: 'disputes', paint: { 'line-color': '#7a4e0a', 'line-width': 1.1, 'line-dasharray': [2, 1.6] } },
      { id: 'claims', type: 'line', source: 'bounds', filter: ['==', ['get', 't'], 'claim'], paint: { 'line-color': '#7a4e0a', 'line-width': ['interpolate', ['linear'], ['zoom'], 2, .7, 7, 2], 'line-dasharray': [1.4, 1.4] } },
      { id: 'dash', type: 'line', source: 'bounds', filter: ['==', ['get', 't'], 'dash'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ff6b5e', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 6, 4.5] } },
      { id: 'hover', type: 'line', source: 'world', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#fff', 'line-width': 1.6 } },
      { id: 'selected', type: 'line', source: 'world', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#101b25', 'line-width': 2.8 } },
      { id: 'zn-ol', type: 'line', source: 'zones', filter: ['==', ['get', 'k'], 'ol'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#101b25', 'line-width': 2.8 } }, // the state as it draws itself
      { id: 'zn-ll', type: 'line', source: 'zones', filter: ['==', ['get', 'k'], 'l'], paint: { 'line-color': ['match', ['get', 'm'], 'want', '#d8361a', '#0c7f72'], 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 3], 'line-dasharray': [2.2, 1.2] } },
      { id: 'dfc-line', type: 'line', source: 'defacto', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#101b25', 'line-width': 2.8 } },
      { id: 'member', type: 'line', source: 'world', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#f2b632', 'line-width': 1.9 } },
      nt('gas', '#d9700e'), nt('oil', '#1d1d1d'), nt('cable', '#a968d6'),
      rt('sea', 1.6), rt('cable', 1.4), rt('energy', 2), rt('rail', 1.8), rt('gas', 1.8), rt('oil', 1.8),
      { id: 'pj-case', type: 'line', source: 'proj', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 4.4, 6, 9], 'line-opacity': .92 } },
      { id: 'pj', type: 'line', source: 'proj', filter: ['!=', ['get', 'lv'], 2], layout: { 'line-join': 'round' }, paint: { 'line-color': PJCOL, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.4, 6, 5.5], 'line-dasharray': [2, 1.1] } },
      { id: 'pj-done', type: 'line', source: 'proj', filter: ['==', ['get', 'lv'], 2], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': PJCOL, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.8, 6, 6] } },
      { id: 'pj-dot', type: 'circle', source: 'proj', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 5, 6, 10], 'circle-color': PJCOL, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.4 } }, // mines and fields
      { id: 'pj-name', type: 'symbol', source: 'proj', minzoom: 2.3, filter: ['==', ['geometry-type'], 'Point'], layout: T(['get', 's'], ['interpolate', ['linear'], ['zoom'], 2.3, 10.5, 6, 14], { 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9 }), paint: { 'text-color': PJCOL, 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'pj-label', type: 'symbol', source: 'proj', minzoom: 2.3, filter: ['!=', ['geometry-type'], 'Point'], layout: T(['get', 's'], ['interpolate', ['linear'], ['zoom'], 2.3, 10.5, 6, 14], { 'symbol-placement': 'line-center', 'text-offset': [0, 1.1], 'text-max-angle': 60, 'text-padding': 6 }), paint: { 'text-color': PJCOL, 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'zone-fill', type: 'fill', source: 'zone', paint: { 'fill-color': SCOL, 'fill-opacity': .16 } },
      { id: 'zone-line', type: 'line', source: 'zone', layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#fff', 'line-width': 5, 'line-opacity': .85 } },
      { id: 'zone-dash', type: 'line', source: 'zone', paint: { 'line-color': SCOL, 'line-width': 3, 'line-dasharray': [3, 2] } },
      { id: 'ax-line', type: 'line', source: 'axes', filter: ['==', ['get', 'g'], 'line'], paint: { 'line-color': SCOL, 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.3, 7, 3.4], 'line-dasharray': [2.2, 1.4] } },
      { id: 'ax-poly', type: 'fill', source: 'axes', filter: ['==', ['get', 'g'], 'poly'], paint: { 'fill-color': SCOL, 'fill-outline-color': '#fff', 'fill-opacity': FAR } },
      { id: 'plan-line', type: 'line', source: 'plan', filter: ['==', ['get', 'g'], 'line'], paint: { 'line-color': SCOL, 'line-width': 2.4, 'line-dasharray': [2.2, 1.4] } },
      { id: 'plan-poly', type: 'fill', source: 'plan', filter: ['==', ['get', 'g'], 'poly'], paint: { 'fill-color': SCOL, 'fill-outline-color': '#fff', 'fill-opacity': FAR } },
      { id: 'river-names', type: 'symbol', source: 'rivers', minzoom: 4, filter: ['<=', ['get', 'r'], ['step', ['zoom'], 3, 5, 6, 6, 9]], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'n'], 'text-size': 11, 'symbol-spacing': 380 }, paint: { 'text-color': '#0f4f74', 'text-halo-color': 'rgba(255,255,255,.85)', 'text-halo-width': 1.3 } },
      { id: 'sea-names', type: 'symbol', source: 'geo', filter: ['all', ['==', ['get', 'k'], 'sea'], ['<=', ['get', 'r'], ['step', ['zoom'], 0, 1.8, 1, 3, 2, 4, 9]]], layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 1, ['case', ['==', ['get', 'r'], 0], 12, 10], 5, 15], { 'text-letter-spacing': .12, 'text-max-width': 7, 'symbol-sort-key': ['get', 'r'], 'text-padding': 4 }), paint: { 'text-color': '#cfe8f3', 'text-halo-color': 'rgba(8,30,45,.65)', 'text-halo-width': 1.2 } },
      { id: 'geo-names', type: 'symbol', source: 'geo', minzoom: 3, filter: ['all', ['!=', ['get', 'k'], 'sea'], ['<=', ['get', 'r'], ['step', ['zoom'], 1, 3.6, 2, 4.2, 3, 5, 9]]], layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 3, 10, 7, 14], { 'text-letter-spacing': .1, 'text-max-width': 7, 'symbol-sort-key': ['+', 5, ['get', 'r']], 'text-padding': 6 }), paint: { 'text-color': '#5a3510', 'text-halo-color': 'rgba(255,255,255,.75)', 'text-halo-width': 1.3 } },
      { id: 'names', type: 'symbol', source: 'names', layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 1, 9.5, 4, 14, 7, 18], { 'symbol-sort-key': ['get', 'k'], 'text-max-width': 7, 'text-padding': 3, 'text-letter-spacing': .03 }), filter: ['<=', ['get', 'k'], ['step', ['zoom'], 2, 1.7, 3, 2.6, 4, 3.4, 5, 4.4, 7]], paint: { ...HALO, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 1, 8, .35] } },
      { id: 'cities', type: 'symbol', source: 'cities', minzoom: 3.6, filter: ['all', ['==', ['get', 'cap'], 0], ['<=', ['get', 'r'], ['step', ['zoom'], 1, 4.2, 2, 5, 4, 5.8, 7, 6.6, 9]]], layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 4, 10, 9, 13], { 'icon-image': 'city', 'text-anchor': 'left', 'text-offset': [.55, 0], 'symbol-sort-key': ['get', 'r'], 'text-padding': 2 }), paint: HALO },
      { id: 'd-place', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 7.4, filter: ['in', ['get', 'class'], ['literal', ['town', 'village', 'suburb']]], layout: T(['coalesce', ...(lang === 'en' || lang === 'hi' ? [] : [['get', 'name:' + lang]]), ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], ['match', ['get', 'class'], 'town', 12, 10.5], { 'symbol-sort-key': ['get', 'rank'], 'text-padding': 4 }), paint: HALO },
      { id: 'capitals', type: 'symbol', source: 'cities', minzoom: 2.6, filter: ['==', ['get', 'cap'], 1], layout: T(['step', ['zoom'], '', 3.2, ['get', 'n']], ['interpolate', ['linear'], ['zoom'], 3, 10, 8, 14], { 'icon-image': 'capital', 'icon-size': ['interpolate', ['linear'], ['zoom'], 2.6, .7, 6, 1.1], 'text-anchor': 'left', 'text-offset': [.75, 0], 'symbol-sort-key': ['get', 'r'], 'text-padding': 2 }), paint: HALO },
      { id: 'disp-pt', type: 'symbol', source: 'dpts', filter: ['get', 'small'], layout: { 'icon-image': 'choke-disrupted', 'icon-size': .5, 'icon-allow-overlap': true }, minzoom: 2.4 },
      { id: 'disp-label', type: 'symbol', source: 'dpts', minzoom: 3.4, layout: T(['get', 'name'], 10.5, { 'text-anchor': 'top', 'text-offset': [0, .6], 'text-max-width': 8 }), paint: { 'text-color': '#5d3a04', 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.4 } },
      { id: 'resources', type: 'symbol', source: 'resources', filter: ['>=', ['get', 's'], ['step', ['zoom'], 3, 2, 2, 3.4, 1]], layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['get', 's'], 1, .85, 3, 1.15], 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 5, ['get', 'n']], 11, { 'text-anchor': 'top', 'text-offset': [0, .9] }) }, paint: HALO },
      { id: 'dep-small', type: 'circle', source: 'deps', filter: ['==', ['get', 'b'], 0], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.7, 6, 4], 'circle-color': '#12222e', 'circle-stroke-color': '#fff', 'circle-stroke-width': .8, 'circle-opacity': .75 } },
      { id: 'dep', type: 'circle', source: 'deps', filter: ['==', ['get', 'b'], 1], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4, 6, 8], 'circle-color': '#0b2f45', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.8 } },
      { id: 'dep-label', type: 'symbol', source: 'deps', minzoom: 2.6, filter: ['==', ['get', 'b'], 1], layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 2.6, 10.5, 6, 14], { 'text-anchor': 'top', 'text-offset': [0, .7], 'text-max-width': 9 }), paint: HALO },
      { id: 'ar-label', type: 'symbol', source: 'apts', filter: ['>=', ['get', 'a'], ['step', ['zoom'], 1e6, 2.2, 15e4, 3, 4e4, 4, 9e3, 5, 0]], layout: T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 2, 10.5, 6, 14], { 'text-max-width': 8, 'symbol-sort-key': ['-', 0, ['get', 'a']] }), paint: { 'text-color': '#3b0f6b', 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.5 } },
      { id: 'ports', type: 'symbol', source: 'ports', filter: ['>=', ['get', 's'], ['step', ['zoom'], 3, 3, 2]], layout: { 'icon-image': 'port', 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 4.8, ['get', 'n']], 11, { 'text-anchor': 'top', 'text-offset': [0, 1] }) }, paint: HALO },
      { id: 'bases', type: 'symbol', source: 'bases', layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .6, 4, 1], 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 4.8, ['get', 'n']], 11, { 'text-anchor': 'top', 'text-offset': [0, 1.1] }) }, paint: HALO },
      { id: 'strategic', type: 'symbol', source: 'strategic', filter: ['>=', ['get', 's'], ['step', ['zoom'], 3, 3, 2]], layout: { 'icon-image': 'strategic', 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 4.4, ['get', 'n']], 11.5, { 'text-anchor': 'top', 'text-offset': [0, .8] }) }, paint: HALO },
      { id: 'units', type: 'symbol', source: 'fpts', minzoom: 5, filter: ['in', ['get', 'k'], ['literal', ['unit', 'hq']]], layout: { 'icon-image': ['get', 'k'], 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, .6, 9, 1.2], ...T(['step', ['zoom'], '', 9, ['get', 'n']], 10, { 'text-anchor': 'top', 'text-offset': [0, .8], 'text-max-width': 14 }) }, paint: HALO },
      { id: 'airfields', type: 'symbol', source: 'fpts', minzoom: 4, filter: ['==', ['get', 'k'], 'airfield'], layout: { 'icon-image': 'base-air-red', 'icon-size': .8, 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 6.5, ['get', 'n']], 10.5, { 'text-anchor': 'top', 'text-offset': [0, 1] }) }, paint: HALO },
      { id: 'front-arrows', type: 'symbol', source: 'fpts', minzoom: 4.6, filter: ['==', ['get', 'k'], 'arrow'], layout: { 'icon-image': 'front-arrow', 'icon-rotate': ['get', 'b'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 4.6, .5, 6.3, .85, 9, 1.35] } },
      { id: 'chokes', type: 'symbol', source: 'chokes', layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .6, 5, 1], 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 3.6, ['get', 'n']], 11.5, { 'text-anchor': 'top', 'text-offset': [0, 1.1] }) }, paint: { ...HALO, 'text-color': '#0f3a52' } },
      { id: 'fleets', type: 'symbol', source: 'fleets', layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .6, 5, 1], 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 4, ['get', 'n']], 11.5, { 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-max-width': 12 }) }, paint: HALO },
      { id: 'tw-dot', type: 'circle', source: 'towns', minzoom: 4.6, filter: ['any', ['>=', ['get', 'z'], 14], ['>=', ['zoom'], 6.2]], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4.6, ['+', 1.4, ['*', .07, ['get', 'z']]], 9, ['+', 3, ['*', .16, ['get', 'z']]]], 'circle-color': ['get', 'col'], 'circle-stroke-color': ['get', 'rim'], 'circle-stroke-width': ['match', ['get', 'mix'], 1, 2.4, 1] } },
      { id: 'tw-name', type: 'symbol', source: 'towns', minzoom: 6.4, filter: ['any', ['>=', ['get', 'z'], 12], ['>=', ['zoom'], 8]], layout: { ...T(['get', 'n'], ['interpolate', ['linear'], ['zoom'], 6, 10.5, 10, 13]), 'text-anchor': 'top', 'text-offset': [0, .5], 'symbol-sort-key': ['-', 0, ['get', 'z']] }, paint: { 'text-color': '#16212b', 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.5 } },
      { id: 'conf-ring', type: 'circle', source: 'conflicts', maxzoom: 6.5, filter: ['>=', ['get', 'level'], 3], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['*', 2.6, ['get', 'level']], 5, ['*', 5.6, ['get', 'level']]], 'circle-color': ['get', 'col'], 'circle-opacity': .17, 'circle-stroke-color': ['get', 'col'], 'circle-stroke-width': 1.4, 'circle-stroke-opacity': .85 } },
      { id: 'conf-dot', type: 'circle', source: 'conflicts', maxzoom: 6.5, paint: { 'circle-radius': 4, 'circle-color': ['get', 'col'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } },
      { id: 'events', type: 'symbol', source: 'events', layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .55, 4, .82, 8, 1.1], 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'n'] } },
      { id: 'events-n', type: 'symbol', source: 'events', minzoom: 2.8, filter: ['>', ['get', 'n'], 1], layout: { 'text-field': ['get', 'n'], 'text-size': 11, 'text-offset': [1.15, -1.05], 'text-allow-overlap': true }, paint: { 'text-color': '#fff', 'text-halo-color': '#101b25', 'text-halo-width': 2.4 } },
      { id: 'ax-label', type: 'symbol', source: 'axes', minzoom: 3.9, filter: ['all', ['==', ['get', 'g'], 'label'], ['!=', ['get', 'side'], 'link']], layout: T(['case', ['==', ['get', 'd'], ''], ['get', 't'], ['concat', ['get', 't'], ' · ', ['get', 'd']]], 11.5, { 'text-max-width': 11, 'text-offset': [0, 1.2], 'text-anchor': 'top' }), paint: { 'text-color': SCOL, 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 1.7 } },
      { id: 'conf-label', type: 'symbol', source: 'conflicts', minzoom: 1.5, maxzoom: 5.4, filter: ['>=', ['get', 'level'], ['step', ['zoom'], 5, 2, 4, 3, 3, 3.8, 1]], layout: T(['get', 'name'], ['interpolate', ['linear'], ['zoom'], 1.5, 10.5, 5, 14], { 'text-anchor': 'bottom', 'text-offset': [0, -.8], 'text-max-width': 9, 'symbol-sort-key': ['-', 0, ['get', 'level']] }), paint: { 'text-color': '#a30d1a', 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 1.8 } },
      { id: 'link-label', type: 'symbol', source: 'axes', filter: ['all', ['==', ['get', 'g'], 'label'], ['==', ['get', 'side'], 'link']], layout: { ...T(['get', 't'], 13), 'text-allow-overlap': true }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#8a3f00', 'text-halo-width': 2.4 } },
      { id: 'fx', type: 'circle', source: 'fx', paint: { 'circle-radius': ['match', ['get', 'kind'], 'air', 4, 5.5], 'circle-color': '#fff', 'circle-stroke-color': SCOL, 'circle-stroke-width': 2.5, 'circle-opacity': ['get', 'o'], 'circle-stroke-opacity': ['get', 'o'] } },
      { id: 'hybrid', type: 'symbol', source: 'hybrid', layout: { 'icon-image': ['concat', 'hy-', ['get', 'kind']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .55, 4, .85, 8, 1.15], 'icon-allow-overlap': true } },
      { id: 'zn-label', type: 'symbol', source: 'znpts', layout: T(['get', 't'], ['interpolate', ['linear'], ['zoom'], 1.5, 10.5, 6, 14], { 'text-max-width': 10, 'text-padding': 3, 'symbol-sort-key': ['get', 'o'] }), paint: { 'text-color': ['match', ['get', 'm'], 'want', '#7c1505', 'sea', '#5a2f00', '#0a4a43'], 'text-halo-color': 'rgba(255,255,255,.94)', 'text-halo-width': 1.7 } },
      { id: 'elect', type: 'symbol', source: 'elect', layout: { 'icon-image': 'ev-politics-none', 'icon-size': ['interpolate', ['linear'], ['zoom'], 1, .75, 5, 1.1], 'icon-allow-overlap': true, ...T(['step', ['zoom'], '', 2.4, ['get', 'd']], 11, { 'text-anchor': 'top', 'text-offset': [0, 1.1] }) }, paint: HALO },
      { id: 'plan-pts', type: 'symbol', source: 'planpts', layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'bottom-left', 'icon-offset': [-6, 2], 'icon-allow-overlap': true, ...T(['get', 't'], 12, { 'text-anchor': 'left', 'text-offset': [1.3, -.6], 'text-allow-overlap': true }) }, paint: { ...HALO, 'text-halo-width': 2 } }
    ]
  };
  const dj = await fetch('data/disputes.json').then(r => r.json()); style.sources.disputes.data = dj;
  style.sources.dpts = src(FC(dj.features.map(f => pt(f.properties.c, { ...f.properties }))));

  const map = new ml.Map({ container: el, style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#17384d' } }] }, center: view?.c || [30, 32], zoom: view?.z ?? 1.7, minZoom: .7, maxZoom: 13, attributionControl: false, dragRotate: false, pitchWithRotate: false, renderWorldCopies: true });
  map.touchZoomRotate.disableRotation();
  await new Promise(r => map.once('load', r));
  addIcons(map, RES_TYPES);
  if (rtl) ml.setRTLTextPlugin(new URL('../vendor/rtl-text.js', import.meta.url).href, false).catch(() => {}); // joins Arabic letters
  for (const [k, v] of Object.entries(style.sources)) { if (v.data) locData(v.data); map.addSource(k, v); }
  for (const l of style.layers.slice(1)) { if (l.layout?.['text-field']) l.layout['text-field'] = locField(l.layout['text-field']); map.addLayer(l); }
  map.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right');
  map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
  setTimeout(() => map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 1500);
  map.on('error', e => { if (!/openfreemap|osm|fetch|dem|terrarium/i.test(String(e?.error?.message || e?.sourceId || ''))) console.warn('map', e?.error?.message || e); });

  // ---- one click handler that takes the topmost meaningful thing
  const ORDER = ['plan-pts', 'dep', 'events', 'hybrid', 'fleets', 'conf-dot', 'elect', 'units', 'airfields', 'bases', 'strategic', 'ports', 'resources', 'chokes', 'conf-ring', 'tw-dot', 'ax-poly', 'pj-dot', 'pj', 'pj-done', 'rt-oil', 'rt-gas', 'rt-rail', 'rt-energy', 'rt-cable', 'rt-sea', 'nt-oil', 'nt-gas', 'nt-cable', 'disp-pt', 'dfc', 'disp', 'occ', 'pre', 'occ-ukr', 'tw-mix', 'tw-fill', 'tw-own', 'af-fill', 'ar-fill', 'land', 'zn-ov', 'zn-jr', 'sea-cont'];
  const LINES = new Set(['pj', 'pj-done', 'rt-oil', 'rt-gas', 'rt-rail', 'rt-energy', 'rt-cable', 'rt-sea', 'nt-oil', 'nt-gas', 'nt-cable']);
  const pick = p => {
    const near = [[p.x - 5, p.y - 5], [p.x + 5, p.y + 5]], hits = map.queryRenderedFeatures(near, { layers: ORDER.filter(l => map.getLayer(l) && (LINES.has(l) || map.getLayer(l).type !== 'fill')) });
    const under = map.queryRenderedFeatures([p.x, p.y], { layers: ORDER.filter(l => map.getLayer(l)?.type === 'fill') });
    return [...hits, ...under].sort((a, b) => ORDER.indexOf(a.layer.id) - ORDER.indexOf(b.layer.id));
  };
  map.on('click', e => { const h = pick(e.point); on.click(h[0]?.layer.id, h[0]?.properties, e.lngLat, h.find(x => x.layer.id === 'land')?.properties.id, h); });
  let last = '';
  map.on('mousemove', e => {
    const h = pick(e.point), top = h[0], land = h.find(x => x.layer.id === 'land')?.properties.id || '';
    map.getCanvas().style.cursor = on.cursor?.() || (top ? 'pointer' : '');
    if (land !== last) { last = land; map.setFilter('hover', ['==', ['get', 'id'], land]); }
    on.hover(top, land, e.point);
  });
  map.getCanvas().addEventListener('mouseleave', () => { on.hover(null); map.setFilter('hover', ['==', ['get', 'id'], '']); last = ''; });

  const set = (s, d) => map.getSource(s).setData(locData(d));
  let api; map.on('zoomend', () => map.getZoom() > 5.2 && api?.detail());
  return api = {
    map, ml,
    colors(by) { const ex = ['match', ['get', 'id']]; for (const id in by) ex.push(id, by[id]); ex.push('#c9ccc8'); map.setPaintProperty('land', 'fill-color', ex); map.setPaintProperty('dfc', 'fill-color', ex); },
    stripes(by) { // one repeating pattern per combination of colours
      map.setLayoutProperty('pact', 'visibility', by ? 'visible' : 'none'); if (!by) return;
      const ex = ['match', ['get', 'id']];
      for (const id in by) { const key = 'st-' + by[id].join('');
        if (!map.hasImage(key)) { const n = by[id].length, w = 14, z = n * w, cv = document.createElement('canvas'); cv.width = cv.height = z; const c = cv.getContext('2d');
          by[id].forEach((col, i) => { c.fillStyle = col; for (let o = -z; o <= z; o += z) { const x = o + i * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w + z, z); c.lineTo(x + z, z); c.fill(); } });
          map.addImage(key, c.getImageData(0, 0, z, z), { pixelRatio: 2 }); }
        ex.push(id, key); }
      ex.push(ex[3]); map.setPaintProperty('pact', 'fill-pattern', ex); map.setFilter('pact', ['in', ['get', 'id'], ['literal', Object.keys(by)]]);
    },
    land(op) { map.setPaintProperty('land', 'fill-opacity', op); map.setPaintProperty('dfc', 'fill-opacity', op); },
    show(ids, on) { for (const l of ids) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); },
    layer(id, on) { for (const l of LAYERS.find(x => x[0] === id)[3]) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); },
    front(f) {
      const out = [], pts = []; if (f) {
        for (const k of ['pre2022', 'occupied', 'contested']) for (const c of f[k] || []) out.push({ type: 'Feature', properties: { k }, geometry: { type: 'Polygon', coordinates: c } });
        for (const c of f.ukr || []) out.push({ type: 'Feature', properties: { k: 'ukr' }, geometry: { type: 'Polygon', coordinates: c } });
        for (const o of f.other || []) out.push({ type: 'Feature', properties: { k: 'other', name: o.name }, geometry: { type: 'Polygon', coordinates: o.c } });
        for (const [x, y, b] of f.arrows || []) pts.push(pt([x, y], { k: 'arrow', b }));
        for (const [x, y, k, n] of f.units || []) pts.push(pt([x, y], { k, n })); for (const [x, y, n] of f.airfields || []) pts.push(pt([x, y], { k: 'airfield', n }));
      } set('front', FC(out)); set('fpts', FC(pts));
    },
    axes(list) { set('axes', arrowFeatures(list)); },
    plan(arrows, pins) { set('plan', arrowFeatures(arrows)); set('planpts', FC(pins.map((p, i) => pt(p.c, { i, t: p.t, icon: 'flag-' + side(p.side) })))); },
    events(groups) { set('events', FC(groups.map((g, i) => pt(g.c, { i, n: g.items.length, icon: `ev-${g.k}-${side(g.side)}` })))); },
    conflicts(list) { set('conflicts', FC(list.map(c => pt(c.c, { id: c.id, name: c.name, level: c.level, col: c.col || '#e4232f' })))); },
    elections(list) { set('elect', FC(list.map(e => pt(e.c, { iso: e.iso, d: e.d })))); },
    controlVisible(old, now) { for (const [l, v] of [['ctl', old], ['ctl-line', old], ['tw-own', now], ['tw-fill', now], ['tw-mix', now], ['tw-line', now], ['tw-dot', now], ['tw-name', now]]) map.setLayoutProperty(l, 'visibility', v ? 'visible' : 'none'); map.setFilter('dfc', now && this._tw ? ['!', ['in', ['get', 'id'], ['literal', ['HOU', 'RSF', 'LNA']]]] : null); }, // the towns draw these three more exactly
    affected(date) { for (const l of ['af-fill', 'af-line']) map.setFilter(l, ['<=', ['get', 'd'], date]); },
    // who holds which town, and the areas drawn from the towns
    towns(pts, zones, iso) { this._tw = iso.length; set('towns', FC(pts)); set('townz', FC(zones)); for (const l of ['ctl', 'ctl-line']) map.setFilter(l, ['!', ['in', ['get', 'iso'], ['literal', iso]]]); },
    // exact courses of the routes and the networks behind them
    routes(r) {
      const multi = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'MultiLineString', coordinates: c } });
      set('routes', FC(ROUTES.map((q, i) => multi(r.geo[q.name] || [q.c], { i, type: q.type, status: q.status, name: q.name }))));
      set('net', FC([...r.net.map(([t, n, u, s, cap, y, w, c], i) => multi(c, { t, s, i, n, u, cap, y, w })), ...r.cables.map(([n, id, c]) => multi(c, { t: 'cable', s: '', n, w: id }))]));
    },
    // what a state claims: its zones at sea, disputed areas and land
    zones(l) { set('zones', FC(l || [])); set('znpts', FC((l || []).filter(f => f.properties.t).map(f => pt(f.properties.c, { t: f.properties.t, m: f.properties.k === 'l' ? f.properties.m : 'sea', o: f.properties.small ? 2 : 1 })))); },
    hybrid(l) { set('hybrid', FC(l.map(x => pt(x.c, { i: x.i, kind: x.k, n: x.t })))); },
    areas(l, soft) { set('areas', FC(l)); map.setPaintProperty('ar-fill', 'fill-opacity', ['case', ['has', 'w'], soft ? .08 : .12, [.46, .36, .1][soft || 0]]); map.setPaintProperty('ar-case', 'line-opacity', soft ? .5 : .75); set('apts', FC(l.filter(f => !f.properties.w).map(f => pt(f.properties.q, f.properties)))); },
    deposits(l) { set('deps', FC(l.map((x, i) => pt([x[0], x[1]], { n: x[2], note: x[3] || '', b: x[4], i })))); },
    outline(own) { if (own) map.setFilter('selected', ['==', ['get', 'id'], '']); },
    select(id) { map.setFilter('selected', ['==', ['get', 'id'], id || '']); map.setFilter('dfc-line', ['==', ['get', 'id'], id || '']); },
    members(ids) { map.setFilter('member', ['in', ['get', 'id'], ['literal', ids || []]]); },
    projects(list) { set('proj', FC(list.map(q => ({ type: 'Feature', properties: { id: q.id, s: q.s, n: q.n, p: q.p, lv: q.lv }, geometry: q.m ? { type: 'Point', coordinates: q.c[0] } : { type: 'MultiLineString', coordinates: q.g || [q.c] } })))); },
    fly(c, z, o = {}) { map.resize(); const b = document.body.classList; if (innerWidth < 820 && !o.offset && !b.contains('story-on') && (b.contains('left-open') || b.contains('has-right'))) { o = { ...o, offset: [0, -innerHeight * .19] }; z -= .5; } // the sheet covers the lower half of a phone
      map.flyTo({ center: c, zoom: z, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100, essential: true, ...o }); },
    // detailed coastlines and borders replace the light ones once somebody zooms in
    detail() { if (!this._det) this._det = fetch('data/world-detail.json').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => { api._world = d; set('world', d); }).catch(() => { this._det = null; }); return this._det; },
    // the camera that shows a place together with everything the step talks about, inside the part of the map the card leaves free
    view(v, pts, pad) {
      const b = new ml.LngLatBounds(); b.extend(v.slice(0, 2)); pts.forEach(q => b.extend(q)); const k = map.cameraForBounds(b, { padding: pad, maxZoom: v[2] });
      return k && Number.isFinite(k.zoom) ? { center: k.center, zoom: Math.max(.7, k.zoom) } : { center: v.slice(0, 2), zoom: v[2] };
    },
    // one step of a story: numbered places, arrows that draw themselves, units moving along them and an optional zone
    stage(st) {
      cancelAnimationFrame(this._raf); (this._pins || []).forEach(m => m.remove()); this._pins = []; this._th ??= theatre(map, () => this._world || data.world);
      this._still = null; this._gr = null; if (!st) { if (this._op !== undefined) map.setPaintProperty('ax-poly', 'fill-opacity', this._op); this._th.clear(); set('zone', empty); set('fx', empty); set('axes', empty); return; }
      const still = !!st.still, taken = [], W = map.getContainer().clientWidth, free = st.free || 0;
      const dotsAt = st.pins.map(([x, y, n]) => { const c = map.project([x, y]); return { n, b: [c.x - 15, c.y - 15, c.x + 15, c.y + 15] }; });
      // each label goes to the right of its point, or to the left, above or below when another one is there
      const put = ([x, y, n, note]) => { const c = map.project([x, y]), w = Math.min(190, Math.max(n.length * 7.6, (note || '').length * 6.3) + 20) + 37, h = note ? note.length > 29 ? 60 : 44 : 28, hit = b => [...taken, ...dotsAt.filter(t => t.n !== n).map(t => t.b)].reduce((s, t) => s + Math.max(0, Math.min(b[2], t[2]) - Math.max(b[0], t[0])) * Math.max(0, Math.min(b[3], t[3]) - Math.max(b[1], t[1])), 0) + (b[2] > W ? 9e3 : 0) + (b[0] < free ? 9e3 : 0);
        const opt = [[0, 0], [1, 0], [0, -.75], [0, .75], [1, -.75], [1, .75]].map(([l, d]) => { const x0 = l ? c.x - w + 14 : c.x - 14, y0 = c.y - h / 2 + d * h; return { l, d: Math.round(d * h), b: [x0, y0, x0 + w, y0 + h] }; }), q = opt.reduce((m, o) => (o.s = hit(o.b)) < m.s - 40 ? o : m, { s: 1e9 }); taken.push(q.b); return q; };
      set('zone', st.zone ? FC([{ type: 'Feature', properties: { side: st.side }, geometry: { type: 'Polygon', coordinates: oval(st.zone) } }]) : empty); set('fx', empty);
      this._pins = st.pins.map(([x, y, n, note], i) => {
        const el = document.createElement('div'), pos = put([x, y, n, note]), left = pos.l; el.className = `pin ${st.side} ${i ? '' : 'on'} ${left ? 'lf' : ''}`; el.style.setProperty('--d', `${still ? 0 : .15 + i * .22}s`);
        const box = document.createElement('div'), c = document.createElement('i'), s = document.createElement('span'), b = document.createElement('b'); c.textContent = i + 1; b.textContent = n; s.append(b); if (note) { const q = document.createElement('small'); q.textContent = note; s.append(q); } if (st.st?.[i]) { const m = document.createElement('em'); m.textContent = st.st[i]; m.className = st.cls[i]; s.append(m); el.style.setProperty('--e', `${still ? 0 : st.when[i]}s`); } if (pos.d) s.style.transform = `translateY(${pos.d}px)`; box.append(c, s); el.append(box);
        return new ml.Marker({ element: el, anchor: left ? 'right' : 'left', offset: [left ? 14 : -14, 0] }).setLngLat([x, y]).addTo(map); });
      const t0 = performance.now(), A = st.arrows, ring = st.zone ? oval(st.zone)[0] : null; let done = false, d = 0;
      const play = { arrows: A, ring: st.ring ? ring : null, ringU: st.ring?.[0], ringN: st.ring?.[1], extra: st.extra, side: st.side, land0: st.land0, land: (st.land || []).map((l, i) => ({ ...l, t0: 1.4 + i * 1.2 })), flows: (st.flows || []).map(f => [...f]), free, z0: st.z0,
        sites: st.st ? st.pins.map((q, i) => ({ at: [q[0], q[1]], kind: siteOf(q[2], q[3] || ''), st: st.st[i], side: st.side, t: still ? 0 : st.when[i] })) : [] };
      const frame = now => {
        const k = still ? 1 : Math.min(1, (now - t0 - 250) / 1100), e = k <= 0 ? 0 : 1 - (1 - k) ** 3;
        if (!done && e > .04) { set('axes', arrowFeatures(A.map(a => ({ ...a, c: e < 1 ? part(a.c, e) : a.c, t: e < 1 ? '' : a.t })))); done = e === 1; }
        this._th.draw(play, still ? 60 : (now - t0) / 1000 * (st.rate || 1), along);
        if (still) { if (!this._stillOn) { this._stillOn = true; map.on('move', () => this._still && this._still()); } this._still = () => this._th.draw(play, 60, along); return; } this._still = null;
        if (st.zone && Math.floor(now / 90) !== d) { d = Math.floor(now / 90); const s = d % 10 / 2; map.setPaintProperty('zone-dash', 'line-dasharray', s < 2 ? [0, s, 3, 2 - s] : [s - 2, 2, 5 - s, 0]); }
        this._raf = requestAnimationFrame(frame);
      };
      this._op ??= map.getPaintProperty('ax-poly', 'fill-opacity') ?? 1; map.setPaintProperty('ax-poly', 'fill-opacity', .5);
      if (!A.length) set('axes', empty); this._raf = requestAnimationFrame(frame);
    },
    // land that has changed hands, without any movement. It follows the map
    ground(list) {
      if (!list?.length) { if (this._gr) { this._gr = null; this._still = null; this._th.clear(); } return; }
      this._th ??= theatre(map, () => this._world || data.world); this._gr = { arrows: [], land0: list, side: 'red' }; this._still = () => this._gr && this._th.draw(this._gr, 60, along); if (!this._stillOn) { this._stillOn = true; map.on('move', () => this._still && this._still()); } this._still();
    },
    hush(ids, on) { for (const l of map.getStyle().layers) if (ids.some(x => x.endsWith('*') ? l.id.startsWith(x.slice(0, -1)) : l.id === x)) map.setLayoutProperty(l.id, 'visibility', on ? 'none' : 'visible'); },
    // the whole length of a route, inside the free part of the map
    fit(lines, z = 6) { const b = new ml.LngLatBounds(); lines.forEach(l => l.forEach(q => b.extend(q))); const k = map.cameraForBounds(b, { padding: innerWidth < 820 ? 40 : 90, maxZoom: z }); if (k) this.fly(k.center, k.zoom); },
    popup(c, html, cls = '') { this._p?.remove(); this._p = new ml.Popup({ maxWidth: '330px', focusAfterOpen: false, className: cls, offset: 12 }).setLngLat(c).setHTML(html).addTo(map); return this._p; },
    closePopup() { this._p?.remove(); }
  };
}
