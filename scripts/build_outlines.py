"""Adds to data/zones/<ISO>.json the outline of a state as the state itself draws it: k = ol on land (its area with every territory that it claims), k = os at sea (its zones with the parts that others dispute).
Run after build_zones.py:  python scripts/build_outlines.py"""
import glob, json, os
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
import shapely, shapely.affinity
from math import cos, radians
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W = {f['properties']['id']: shape(f['geometry']).buffer(0) for f in json.load(open(ROOT + '/data/world.json'))['features']}
LAND = unary_union(list(W.values())); shapely.prepare(LAND)
# a holder that does not call the land its own (no annexation), and parts of a state that the map keeps as separate shapes
NOT_OWN = {('ISR', 'West Bank'), ('ISR', 'Gaza Strip'), ('RUS', 'Abkhazia'), ('RUS', 'South Ossetia'), ('RUS', 'Transnistria'), ('TUR', 'Northern Cyprus'), ('SDN', 'x')}
WHOLE = {'CYP': ['CYN'], 'GEO': ['ABK', 'SOS'], 'MDA': ['PMR'], 'SRB': ['KOS'], 'SOM': ['SLD'], 'MAR': ['ESH'], 'ESH': ['ESH'], 'CHN': ['TWN']}
# Claims that a state keeps on paper but does not push. They leave its own map and are explained in SEA (claims.js) instead.
# Taiwan: the foreign minister said on 22/07/2026 that Taipei does not actively assert its claims in the South China Sea, and official papers have not used the dashed line since 2016.
QUIET = {'TWN': {'Area inside the dashed line', 'South China Sea', 'Spratly Islands', 'Paracel Islands', 'Scarborough Shoal', 'Senkaku Islands', 'Senkaku / Diaoyu Islands'}}
# Small islands that a state holds inside such an area: name, place, other claimants, note
HELD = {'TWN': [('Itu Aba (Taiping)', (114.366, 10.377), ['CHN', 'VNM', 'PHL'], 'The largest natural island of the Spratlys, guarded by the Taiwanese coast guard'), ('Pratas (Dongsha)', (116.73, 20.7), ['CHN'], 'An atoll between Taiwan and Hong Kong with a runway and a coast guard garrison')]}
r = lambda c: [round(c[0], 2), round(c[1], 2)] if isinstance(c[0], (int, float)) else [r(x) for x in c]
def feat(k, w, g, tol):
    g = g.simplify(tol).buffer(0); g = unary_union([p for p in getattr(g, 'geoms', [g]) if p.area > .0008]) if not g.is_empty else g
    if g.is_empty: return None
    m = mapping(g); return {'type': 'Feature', 'properties': {'k': k, 'w': [w]}, 'geometry': {'type': m['type'], 'coordinates': r(m['coordinates'])}}
def close(g, d): return g.buffer(d, join_style=2).buffer(-d, join_style=2).buffer(0)  # joins neighbouring shapes whose edges do not match exactly
n = [0, 0]; mine = {'l'}
for p in sorted(glob.glob(ROOT + '/data/zones/*.json')):
    i = os.path.basename(p)[:-5]
    if i == 'index': continue
    d = json.load(open(p, encoding='utf-8')); fs = [f for f in d['features'] if f['properties']['k'] not in ('ol', 'os') and not f['properties'].get('held')]; new = []
    for f in fs:
        if f['properties'].get('n') == 'Area inside the dashed line': f['properties']['w'] = ['CHN']  # Beijing alone insists on the line
    fs = [f for f in fs if f['properties'].get('n') not in QUIET.get(i, ())]
    for name, (x, y), who, note in HELD.get(i, []):
        q = shapely.Point(x, y); wide = shapely.affinity.scale(q.buffer(.2), 1 / cos(radians(y)), 1)  # 12 nautical miles
        fs += [{'type': 'Feature', 'properties': {'k': 'ts', 'w': [i], 'n': '', 'held': 1, 'c': [x, y]}, 'geometry': {'type': 'Polygon', 'coordinates': r(mapping(wide)['coordinates'])}},
               {'type': 'Feature', 'properties': {'k': 'l', 'w': who, 'h': [i], 'n': name, 'note': note, 'small': 1, 'held': 1, 'c': [x, y]}, 'geometry': {'type': 'Polygon', 'coordinates': [[[round(a, 3), round(b, 3)] for a, b in q.buffer(.03, 4).exterior.coords]]}}]
    land = [f for f in fs if f['properties']['k'] == 'l' and (i in f['properties']['w'] or i in f['properties'].get('h', [])) and (i, f['properties']['n']) not in NOT_OWN and not f['properties']['n'].startswith('Donetsk') or f['properties']['k'] == 'l' and i in f['properties']['w'] and f['properties']['n'].startswith('Donetsk')]
    if i in W and (land or i in WHOLE):
        g = close(unary_union([W[i]] + [W[x] for x in WHOLE.get(i, []) if x in W] + [shape(f['geometry']).buffer(0) for f in land]), .06)
        if i not in ('RUS',): g = g if i != 'UKR' else close(unary_union([g] + [W[x] for x in ('UKR',)]), .06)
        x = feat('ol', i, g, .02); new += [x] if x else []; n[0] += 1
    sea = [shape(f['geometry']).buffer(0) for f in fs if f['properties']['k'] in ('eez', 'ts', 'ov', 'jr', 'h') and i in f['properties']['w']]
    if sea:
        x = feat('os', i, close(unary_union(sea), .05), .03); new += [x] if x else []; n[1] += 1
    d['features'] = fs + new; json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
# the sum of the disputed sea follows the zones that are left
I = json.load(open(ROOT + '/data/zones/index.json', encoding='utf-8'))
for i in QUIET: I[i]['o'] = sum(int(f['properties'].get('a') or 0) for f in json.load(open(f'{ROOT}/data/zones/{i}.json', encoding='utf-8'))['features'] if f['properties']['k'] == 'ov')
json.dump(I, open(ROOT + '/data/zones/index.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('land', n[0], 'sea', n[1])
