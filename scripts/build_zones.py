"""Builds data/zones/<ISO>.json (sea zones, shelf claims and land claims of each state), data/zones/index.json (facts for the
profile) and data/contested.json (disputed sea for the map layer). Sources: Marine Regions (CC BY 4.0), Natural Earth.
Run only when the sources change:  python scripts/build_zones.py <folder with the downloaded GeoJSON files> <Natural Earth folder>"""
import json, sys, os, re, collections
import numpy as np, shapely
from shapely.geometry import shape, mapping, Polygon, box, LineString
from shapely.ops import unary_union
from shapely.strtree import STRtree
SRC, NE = sys.argv[1], sys.argv[2]; ROOT = os.path.join(os.path.dirname(__file__), '..'); OUT = ROOT + '/data/zones'
os.makedirs(OUT, exist_ok=True)
load = lambda p: json.load(open(p))['features']
FIX = {'GIB': 'GBR', 'KIR': 'KIR'}
iso = lambda x: FIX.get(x, x)
def poly(g):
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    return unary_union([x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon')] or [Polygon()])
def clean(g, tol): return poly(shapely.make_valid(g.simplify(tol, preserve_topology=False)))  # the exact variant takes hours
land = [clean(shape(f['geometry']), .008) for f in load(NE + '/ne_10m_admin_0_countries.json')]
land = [p for g in land for p in getattr(g, 'geoms', [g]) if not p.is_empty]; tree = STRtree(land)
def seaward(g, tol, pad=.07, fill=True):
    """Adds a strip of coast under the land, so that a simplified zone leaves no gap at the shore."""
    g = clean(g, .006)
    if fill:
        b = g.buffer(pad, quad_segs=2); near = [land[i] for i in tree.query(b)]; add = [poly(b.intersection(x)) for x in near if x.intersects(b)]
        g = unary_union([g] + [a for a in add if not a.is_empty])
    g = clean(g, tol); parts = [p for p in getattr(g, 'geoms', [g]) if p.area > .0004]
    parts = [Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > .01]) for p in parts]
    return unary_union(parts) if parts else None
def rnd(g, n=2):
    f = lambda c: [round(c[0], n), round(c[1], n)] if isinstance(c[0], (int, float)) else [f(x) for x in c]
    m = mapping(g); return {'type': m['type'], 'coordinates': f(m['coordinates'])}
feats = []  # {k, who, n, a, g, st}
def sovs(p, n=3): return [iso(p[f'iso_sov{i}']) for i in range(1, n + 1) if p.get(f'iso_sov{i}')]
uniq = lambda l: list(dict.fromkeys(l))
SCS = ['CHN', 'TWN', 'VNM', 'PHL', 'MYS', 'BRN']
for f in load(SRC + '/eez.json'):
    p = f['properties']; who = uniq(sovs(p)); k = {'200NM': 'eez', 'Overlapping claim': 'ov', 'Joint regime': 'jr'}[p['pol_type']]
    if 'South China Sea' in p['geoname']: who = SCS
    if p['geoname'].startswith('Overlapping claim Gibraltar'): who = ['GBR', 'ESP']
    ter = p.get('territory1') if k == 'eez' and p.get('territory1') != p.get('sovereign1') else ''
    n = ter or re.sub(r'^(Overlapping claim|Joint regime area)( Torres Strait Treaty)?:? ?', '', p['geoname']).split(':')[0] if k != 'eez' else ter
    g = seaward(shape(f['geometry']), .015)
    if g is not None: feats.append(dict(k=k, who=who, n=n or '', a=p['area_km2'], g=g))
    if len(feats) % 60 == 0: print(len(feats), flush=True)
print('zones', len(feats), flush=True)
ts = collections.defaultdict(list)
for l in ('eez_12nm', 'eez_internal_waters', 'eez_archipelagic_waters'):
    for f in load(SRC + f'/{l}.json'):
        if f['geometry']: ts[tuple(sorted(uniq(sovs(f['properties']))))].append(clean(shape(f['geometry']), .006))
for who, gs in ts.items():
    if not who: continue
    g = seaward(unary_union(gs), .012)
    if g is not None: feats.append(dict(k='ts', who=list(who), n='', a=0, g=g))
print('territorial seas', len(ts), flush=True)
for f in load(SRC + '/ecs.json'):
    p = f['properties']; who = uniq(sovs(p, 8)); t = p['pol_type']
    st = 'confirmed' if 'Recommendation' in t else 'submitted' if 'Submission' in t else 'declared'
    g = seaward(shape(f['geometry']), .02, fill=False)
    if g is not None and p['area_km2'] > 50: feats.append(dict(k='xo' if len(who) > 1 and 'Overlapping' in t else 'xj' if len(who) > 1 else 'x', who=who, n='', a=p['area_km2'], g=g, st=st))
# claims that are not in the database, drawn approximately
dash = Polygon([(108.1, 21.5), (108.1, 19.5), (109.3, 16.2), (109.85, 15.15), (110.35, 12.3), (110.3, 11.3), (108.2, 7.9), (108.25, 6.2), (111.95, 3.45), (112.85, 3.85), (115.55, 7.15), (116.3, 8), (118.55, 10.95), (119.05, 12), (119.05, 15), (119.05, 16.1), (119.9, 17.95), (120.45, 18.95), (121.2, 20.85), (121.9, 21.7), (122.5, 23.45), (122.8, 24.6), (121.6, 25.6), (119.9, 25.6), (117, 23.6), (114, 22.4), (110.5, 21.4)])
feats.append(dict(k='h', who=['CHN', 'TWN'], n='Area inside the dashed line', a=0, g=dash))
feats.append(dict(k='h', who=['TUR'], n='Turkish shelf claim, approximate', a=0, g=Polygon([(32.27, 36.2), (32.27, 33.72), (30, 33.82), (28, 33.9), (26.65, 34.15), (26.32, 34.27), (26.75, 35), (27.5, 35.15), (28.2, 35.75), (28.9, 36.7), (30.5, 36.9)])))
guy = unary_union([x['g'] for x in feats if x['k'] == 'eez' and x['who'] == ['GUY']])
feats.append(dict(k='h', who=['VEN'], n='Sea off Essequibo, approximate', a=0, g=poly(guy.intersection(Polygon([(-62, 5), (-58.45, 6.6), (-54.6, 12.5), (-62, 12.5)])))))
# sectors in Antarctica, frozen by the Antarctic Treaty
for w, sec in {'ARG': [(-74, -25)], 'CHL': [(-90, -53)], 'GBR': [(-80, -20)], 'NOR': [(-20, 45)], 'AUS': [(45, 136), (142, 160)], 'FRA': [(136, 142)], 'NZL': [(160, 180), (-180, -150)]}.items():
    feats.append(dict(k='an', who=[w], n='Antarctic claim', a=0, g=unary_union([box(a, -85, b, -60) for a, b in sec])))
# land claims
cl = lambda s: (s or '').replace('\ufeff', '')
src = collections.defaultdict(list)
for f in load(NE + '/../dl/ne_10m_admin_0_disputed_areas.json'):
    p = f['properties']; src[cl(p.get('BRK_NAME') or p.get('NAME'))].append(shape(f['geometry']).buffer(0))
LAND = json.load(open(os.path.dirname(__file__) + '/land_claims.json')); adm = None
for name, hold, claim, note, keys in LAND:
    gs = [g for k in keys for g in src.get(k, [])]
    if not gs and keys and keys[0].startswith('adm:'):
        adm = adm or load(NE + '/../dl/adm1.json'); want = keys[0][4:].split('|')
        gs = [shape(f['geometry']).buffer(0) for f in adm if (f['properties'].get('iso_3166_2') or f['properties'].get('ISO_3166_2')) in want]
    if not gs and keys and keys[0].startswith('cty:'):
        gs = [shape(f['geometry']).buffer(0) for f in load(NE + '/ne_10m_admin_0_countries.json') if f['properties'].get('ADM0_A3') == keys[0][4:]]
    if not gs: print('missing', name); continue
    g = unary_union(gs); a = g.area; feats.append(dict(k='l', who=claim, h=hold, n=name, note=note, a=0, g=g.simplify(.001) if a < .1 else clean(g, .008 if a < 1 else .012), small=a < .35))
# output
by = collections.defaultdict(list); [print('empty', x['n']) for x in feats if x['g'].is_empty]; feats = [x for x in feats if not x['g'].is_empty]
for x in feats:
    c = x['g'].representative_point() if x['k'] != 'an' else x['g'].centroid; pr = {'k': x['k'], 'w': x['who']}
    for q in ('n', 'st', 'note', 'h'):
        if x.get(q): pr[q] = x[q]
    if x['a']: pr['a'] = int(round(x['a'], -2)) or int(x['a'])
    if x.get('small'): pr['small'] = 1
    pr['c'] = [round(c.x, 2), round(c.y, 2)]
    x['f'] = {'type': 'Feature', 'properties': pr, 'geometry': rnd(x['g'], 3 if x['k'] in ('l', 'ts') and x['g'].area < 3 else 2)}
    for w in set(x['who'] + x.get('h', [])): by[w].append(x['f'])
tot = 0
for w, l in by.items():
    s = json.dumps({'type': 'FeatureCollection', 'features': l}, ensure_ascii=False, separators=(',', ':')); open(f'{OUT}/{w}.json', 'w').write(s); tot += len(s)
print(len(by), 'states', tot // 1024, 'KB', sorted(((os.path.getsize(f'{OUT}/{w}.json') // 1024, w) for w in by), reverse=True)[:8])
json.dump({'type': 'FeatureCollection', 'features': [x['f'] for x in feats if x['k'] in ('ov', 'xo')]}, open(ROOT + '/data/contested.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('contested', os.path.getsize(ROOT + '/data/contested.json') // 1024, 'KB')
# facts: areas and neighbours at sea
I = {}
for w in by:
    s = lambda ks, f=lambda x: True: int(sum(x['a'] for x in feats if x['k'] in ks and w in x['who'] and f(x)))
    I[w] = {'e': s(['eez']), 'o': s(['ov']), 'j': s(['jr']), 'x': s(['x', 'xj']), 'xo': s(['xo'])}
code = {}
for f in load(SRC + '/eez.json'):
    p = f['properties']
    for i in (1, 2, 3):
        if p.get(f'sovereign{i}'): code[p[f'sovereign{i}']] = iso(p[f'iso_sov{i}'])
KIND = {'Treaty': 'agreed', 'Court ruling': 'court', 'Joint regime': 'joint', 'Median line': 'median', 'Unsettled (maritime)': 'open', 'Unsettled median line (maritime)': 'open'}
N = collections.defaultdict(dict); miss = set()
for f in load(NE + '/../dl/eez.json'):
    p = f['properties']; k = KIND.get(p['line_type']); a, b = p['sovereign1'], p['sovereign2']
    if not k or not a or not b or a == b: continue
    A, B = code.get(a), code.get(b)
    if not A or not B: miss.add(a if not A else b); continue
    y = (p.get('doc_date') or '')[:4]; ex = N[A].get(B)
    for u, v in ((A, B), (B, A)):
        l = N[u].setdefault(v, {}); q = l.setdefault(k, [0, '', '']); q[0] += p['length_km'] or 0
        if y and k in ('agreed', 'court', 'joint') and (not q[1] or y > q[1]): q[1], q[2] = y, (p.get('url1') or '') if (p.get('url1') or '').startswith('http') else ''
print('no code for', miss)
for w, d in N.items():
    if w in I: I[w]['n'] = {v: {k: [int(q[0]), q[1], q[2]] for k, q in l.items()} for v, l in d.items()}
r = sorted((w for w in I if I[w]['e']), key=lambda w: -I[w]['e'])
for i, w in enumerate(r): I[w]['r'] = i + 1
json.dump(I, open(OUT + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('index', os.path.getsize(OUT + '/index.json') // 1024, 'KB', [(w, I[w]['e']) for w in r[:8]])
