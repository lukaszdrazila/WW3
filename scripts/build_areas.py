"""Builds data/areas/*.json: the areas in which each raw material occurs, for the Resources section.
python scripts/build_areas.py <folder with the source data>
Two kinds. k = 1: basins, coalfields and belts mapped by geologists. k = 0: our own outline around at least three known mines and deposits that lie close together.
Mapped: PRIO Petroleum Dataset 1.2 (petro/), USGS SIR 2010-5090-Z copper tracts with known deposits (copper/), SIR 2010-5090-S potash (potash/),
USGS coal: OFR 2012-1205 United States (uscoal/), OFR 01-104 former Soviet Union (fsu/), South America (sam/), Africa, China, Indo-Pacific and Southwest Asia compilations (afr/ chn/ ind/ swa/),
PP 1802 antimony belts (pp/). Points for the outlines: the same compilations, Latin America (lacf.csv, lace.csv), PP 1802 and the open mine database by Jasansky et al. (zen/, CC BY 4.0)."""
import json, os, re, subprocess, sys, warnings, collections
import geopandas as gpd, numpy as np, pandas as pd, pyogrio, shapely
from shapely.geometry import shape, mapping, Point, Polygon
from shapely.ops import unary_union
warnings.filterwarnings('ignore')
S = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = ROOT + '/data/areas'; os.makedirs(OUT, exist_ok=True)
js = "import('%s/assets/content/resources.js').then(async r=>{const p=await import('%s/assets/content/places.js');const s={...r.SITES};for(const k of ['oil','gas'])s[k]=p.RESOURCES.filter(x=>x.t===k).map(x=>[...x.c,x.name,'']);console.log(JSON.stringify(s))})" % (ROOT, ROOT)
SITES = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True).stdout); MD = json.load(open(ROOT + '/data/minerals.json'))
KEYS = {'uranium': r'uranium', 'lithium': r'lithium', 'cobalt': r'cobalt', 'nickel': r'nickel', 'graphite': r'graphite', 'manganese': r'manganese(?! alloy)', 'copper': r'copper', 'ree': r'rare[- ]earth', 'gallium': r'gallium', 'tungsten': r'tungsten', 'antimony': r'antimony',
        'titanium': r'titanium|ilmenite|rutile|heavy minerals|heavey', 'tantalum': r'tantalum', 'niobium': r'niobium', 'vanadium': r'vanadium', 'beryllium': r'beryl', 'platinum': r'platinum|palladium|pge|pgm', 'iron': r'iron(?! and steel)|iron ore', 'bauxite': r'bauxite', 'zinc': r'zinc', 'tin': r'\btin\b', 'chromium': r'chrom',
        'gold': r'gold', 'silver': r'silver', 'phosphate': r'phosph', 'potash': r'potash|potassium', 'coal': r'coal|lignite', 'oil': r'petroleum|crude', 'gas': r'natural gas', 'helium': r'helium'}
ANY = {k: re.compile(v, re.I) for k, v in KEYS.items()}; P = collections.defaultdict(list)  # material -> [lon, lat, name, weight]
def add(text, lon, lat, name, w=1):
    if not (np.isfinite(lon) and np.isfinite(lat) and (abs(lon) + abs(lat)) > .01): return
    for k, r in ANY.items():
        if r.search(text): P[k].append((round(float(lon), 3), round(float(lat), 3), str(name), w))
def layer(p, l=None): d = pyogrio.read_dataframe(f'{S}/{p}', **({'layer': l} if l else {})); return d.to_crs(4326) if d.crs else d.set_crs(4326)
R = {'afr': ('Africa_GIS', 'AFR', 'Facilities'), 'chn': ('CHN_GIS', 'CHN', 'Facilities'), 'ind': ('INDOPAC_GIS', 'INDOPAC', 'Facilities'), 'swa': ('SWAsia_GIS', 'SWA', 'Facilties')}
for r, (f, p, fac) in R.items():
    have = [x[0] for x in pyogrio.list_layers(f'{S}/{r}/{f}.gdb')]
    for t in (fac, 'Deposits', 'Exploration', 'Development'):
        if f'{p}_Mineral_{t}' not in have: continue
        d = layer(f'{r}/{f}.gdb', f'{p}_Mineral_{t}'); cs = [c for c in d.columns if c.startswith('DsgAttr0')][:4]
        if t == fac: d = d[d.FeatureTyp.str.contains('Mines|Fields|Brine', na=False)]
        for x in d.itertuples(): add('; '.join(str(getattr(x, c)) for c in cs), x.geometry.x, x.geometry.y, x.FeatureNam, .5 if t == 'Exploration' else .3 if (r, t) == ('swa', 'Deposits') else 1)  # the list for Southwest Asia holds every small occurrence
d = pd.read_csv(S + '/lacf.csv', encoding='latin-1'); d = d[d.FACTYPE.isin(['M', 'OG', 'B', 'MP'])]
for x in d.itertuples(): add(f'{x.COMMODITY}; {x.MIN_PROD}', x.DDLONG, x.DDLAT, x.LOCNAME)
for x in pd.read_csv(S + '/lace.csv', encoding='latin-1').itertuples(): add(str(x.COMM), x.DDLONG, x.DDLAT, x.PROJNAME, .5)
for x in layer('zen/data/facilities.gpkg').itertuples():
    if x.geometry is not None and not x.geometry.is_empty and 'Mine' in str(x.facility_type): c = x.geometry.centroid; add(f'{x.primary_commodity}; {x.commodities_products}', c.x, c.y, x.facility_name)
for a in MD['d']:
    P[a[2]].append((a[0], a[1], a[3], 1))
    if a[2] == 'niobium': P['tantalum'].append((a[0], a[1], a[3], 1))
for k, l in SITES.items(): P[k] += [(x[0], x[1], x[2], 2) for x in l]
# ---- mapped areas: material -> [geometry, name]
A = collections.defaultdict(list); v = lambda g: shapely.make_valid(shapely.simplify(g, .015, preserve_topology=False))
ok = lambda s: '' if s is None or str(s).strip() in ('', 'nan', 'N/A', 'None', '---', 'TEST') else str(s).strip()
for f in ('petro/Petrodata_Onshore_V1.2.shp', 'petro/Petrodata_offshore_V1.2.shp'):
    for x in layer(f).itertuples():
        for k in ('oil', 'gas'):
            if k in str(x.RESINFO): A[k].append((v(x.geometry), ok(x.NAME)))
for l in ('pCu_tracts', 'sedCu_tracts'):
    for x in layer('copper/sir20105090z_gis.zip/USGS_global_copper.gdb', l).itertuples():
        if (x.N_known or 0) >= 1: A['copper'].append((v(x.geometry), ok(x.Tract_name)))
for x in layer('potash/PotashGIS/global_potash/USGS_Global_Potash.gdb', 'Potash_Tracts').itertuples(): n = ok(x.Tract_name); n = 'Saskatchewan' if n in ('Patience Lake', 'Belle Plaine', 'Esterhazy', 'White Bear') else re.sub(r' (Salado|Rustler|stratabound|halokinetic)$', '', n); A['potash'].append((v(x.geometry), n + ' basin' if n != 'Saskatchewan' else n))
for x in layer('uscoal/GIS/Updated Coal Fields/Coal_Fields.shp').itertuples(): A['coal'].append((v(x.geometry), ok(x.NAME)))
for x in layer('sam/coa6ag_polygon.shp').itertuples(): A['coal'].append((v(x.geometry), ''))
for r, l in (('afr', 'AFR'), ('chn', 'CHN'), ('ind', 'INDOPAC'), ('swa', 'SWA')):
    for x in layer(f'{r}/{R[r][0]}.gdb', l + '_Mineral_Resources_Coal').itertuples(): A['coal'].append((v(x.geometry), ok(getattr(x, 'FeatureNam', ''))))
for part in open(S + '/fsu.gen').read().split('END'):  # ArcInfo generate format: number and label point, then the ring
    q = [tuple(map(float, l.split())) for l in part.strip().split('\n') if l.strip()]
    if len(q) > 4 and len(q[0]) == 3: A['coal'].append((v(Polygon(q[1:])), f'@{int(q[0][0])}'))  # neighbouring basins stay separate
for x in layer('afr/Africa_GIS.gdb', 'AFR_Mineral_Resources_PGE').itertuples():
    for k in ('platinum', 'chromium'): A[k].append((v(x.geometry), 'Bushveld'))
for x in layer('pp/PP1802_CritMin_polys.shp').itertuples(): A['antimony'].append((v(x.geometry), ok(x.DEPOSIT_NA)))
A['coal'] = [a for a in A['coal'] if a[0].area < 400]
CN = {k: q['n'] for k, q in json.load(open(ROOT + '/data/countries.json')).items()}
land = unary_union([v(shape(f['geometry'])) for f in json.load(open('/home/claude/ne10/ne_10m_admin_0_countries.json'))['features']]).buffer(.05); shapely.prepare(land)
adm = [(shape(f['geometry']), f['properties']) for f in json.load(open('/home/claude/dl/adm1.json'))['features'] if f['geometry']]; at = shapely.STRtree([a[0] for a in adm])
from shapely.affinity import translate
W2 = unary_union([land, translate(land, 360), translate(land, -360)]); shapely.prepare(W2); A['coal'] = [a for a in A['coal'] if a[0].area < 3 or a[0].intersection(W2).area > .6 * a[0].area]  # outlines that are mostly sea are frames, not coalfields
def where(g):  # province and country in which most of it lies
    c = g.representative_point() if g.geom_type != 'Point' else g; h = [i for i in at.query(c) if adm[i][0].contains(c)] or [at.nearest(c)]; p = adm[h[0]][1]; return p['name_en'] or p['name'], p['adm0_a3'], p['admin']
def ellipse(lon, lat, a, b, az):
    t = np.linspace(0, 2 * np.pi, 41)[:-1]; z = np.radians(az); w = 1 + .07 * np.sin(3 * t + lon) + .05 * np.cos(5 * t + lat); x, y = b * np.cos(t) * w, a * np.sin(t) * w  # a slightly uneven edge, because it is only approximate
    return gpd.GeoSeries([Polygon(np.c_[x * np.cos(z) + y * np.sin(z), -x * np.sin(z) + y * np.cos(z)])], crs=f'+proj=laea +lat_0={lat} +lon_0={lon} +units=km').to_crs(4326).iloc[0]
def polys(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty] if g.geom_type != 'GeometryCollection' else [q for x in g.geoms for q in polys(x)]
def outline(pts, r=42, gap=60):  # soft outline around points, in a projection centred on them
    lo, la = np.mean([p[0] for p in pts]), np.mean([p[1] for p in pts]); crs = f'+proj=laea +lat_0={la} +lon_0={lo} +units=km'; q = gpd.GeoSeries([Point(p[0], p[1]) for p in pts], crs=4326).to_crs(crs)
    g = unary_union(q.buffer(r)).buffer(gap).buffer(-gap - 8).buffer(8); return gpd.GeoSeries([g], crs=crs).to_crs(4326).iloc[0]
def clusters(pts, eps):  # single linkage by distance on the globe
    n = len(pts); X = np.radians(np.array([p[:2] for p in pts])); xyz = np.c_[np.cos(X[:, 1]) * np.cos(X[:, 0]), np.cos(X[:, 1]) * np.sin(X[:, 0]), np.sin(X[:, 1])]; par = list(range(n))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    from scipy.spatial import cKDTree
    for i, j in cKDTree(xyz).query_pairs(eps / 6371): par[f(i)] = f(j)
    o = collections.defaultdict(list); [o[f(i)].append(pts[i]) for i in range(n)]; return list(o.values())
EPS = {'gold': 75, 'copper': 90, 'iron': 95, 'silver': 85, 'zinc': 90, 'phosphate': 110}; NAMES = json.load(open(ROOT + '/scripts/area_names.json')) if os.path.exists(ROOT + '/scripts/area_names.json') else {}
rnd = lambda g, n=2: json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), n)); total = 0; over = []; report = {}
for m in KEYS:
    F = []; by = collections.defaultdict(list)
    for g, n in A[m]: by[n].append(g)
    if m == 'gallium': continue  # a by-product of bauxite, see below
    big = m in ('oil', 'gas', 'coal', 'copper', 'potash')
    for n, l in by.items():
        for g in ([unary_union(l)] if n else polys(unary_union([g.buffer(.004) for g in l]))): F.append([g, n, 1, 0])
    base = unary_union([f[0] for f in F]).buffer(.35) if F and m != 'copper' else None  # copper tracts are wide belts, the mining areas inside them are drawn as well
    if base is not None: shapely.prepare(base)
    seen, pts = set(), []
    for p in sorted(P[m], key=lambda p: -p[3]):
        k = (round(p[0], 1), round(p[1], 1))
        if k in seen or (base is not None and base.contains(Point(p[0], p[1]))): continue
        seen.add(k); pts.append(p)
    for c in clusters(pts, EPS.get(m, 130)) if pts else []:
        if len(c) >= 3 and sum(p[3] for p in c) >= 2.5 and max(p[3] for p in c) >= 1 or len(c) == 2 and max(p[3] for p in c) == 2 or m in ('oil', 'gas') and max(p[3] for p in c) == 2:
            g = outline(c); g = g if m in ('oil', 'gas', 'titanium') else g.intersection(land)
            if g.is_empty: continue
            F.append([g, '', 0, len(c), max(c, key=lambda p: p[3])[2]])
    for x in NAMES.get(m, []):  # regions known by name: they take over the outlines that lie in them
        if len(x) < 6: continue
        e = ellipse(x[0], x[1], *x[3:]); e = e if m in ('helium', 'oil', 'gas', 'titanium') else e.intersection(land); n = 0; keep = []
        for f in F:
            if f[2] == 0 and f[0].intersection(e).area > .3 * min(f[0].area, e.area) and f[0].area < 3 * e.area: e = e.union(f[0]); n += f[3]
            else: keep.append(f)
        F = keep + [[e, x[2], 0, n]]
    out = []; rep = []
    for f in F:
        g = v(f[0].simplify((.1 if m == 'copper' else .05) if f[2] else .04)); ps = [p for p in polys(g) if p.area > ((.4 if m == 'copper' and f[2] else .03) if big else .01)] or sorted(polys(g), key=lambda p: -p.area)[:1]
        if not ps: continue
        g = shapely.MultiPolygon([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > .05]) for p in ps]); c = max(ps, key=lambda p: p.area).representative_point(); n = '' if f[1].startswith('@') else re.sub(r'^[A-Z]{2}\d+[A-Z]? - | - sedcu\d+$', '', f[1]); n = {'Texas or Mississippi Regions': 'Gulf Coast lignite', 'Western Region': 'Western Interior coal region', 'Eastern Region': 'Illinois Basin', 'Northern Region': 'Michigan Basin', 'Southwestern Region': 'North-Central Texas', 'Unnamed Region or Field': ''}.get(n, n)
        w = where(c); own = [x[2] for x in NAMES.get(m, []) if g.distance(Point(x[0], x[1])) < (.01 if f[2] else .8)] if not n else []
        a = float(gpd.GeoSeries([g], crs=4326).to_crs('+proj=cea +units=km').area.iloc[0]); q = sum(1 for x in SITES.get(m, []) if g.distance(Point(x[0], x[1])) < .25); pr = {'n': ' and '.join(own[:2]) or n or f'{w[0]}, {CN.get(w[1], w[2])}' if w[0] != CN.get(w[1], w[2]) else w[0], 'k': f[2], 'c': w[1], 'a': round(a, -2) if a > 1000 else round(a, -1)}
        if f[3]: pr['d'] = f[3]
        if q: pr['s'] = q
        if m == 'copper' and f[2]: pr['w'] = 1  # a wide belt, drawn lighter
        pr['q'] = [round(c.x, 1), round(c.y, 1)]
        out.append({'type': 'Feature', 'geometry': rnd(g), 'properties': pr}); rep.append((round(a / 1e3), pr['n'], f[2], f[3], round(c.x, 1), round(c.y, 1), f[4] if len(f) > 4 else ''))
    out.sort(key=lambda x: -x['properties']['a']); s = json.dumps({'type': 'FeatureCollection', 'features': out}, ensure_ascii=False, separators=(',', ':')); open(f'{OUT}/{m}.json', 'w').write(s); total += len(s)
    print(f'{m:10} {len(out):4} areas, {sum(x["properties"]["k"] for x in out):4} mapped, {len(P[m]):5} points, {len(s) // 1000} kB'); report[m] = sorted(rep, reverse=True)
d = json.load(open(OUT + '/bauxite.json')); json.dump(d, open(OUT + '/gallium.json', 'w'), ensure_ascii=False, separators=(',', ':')); report['gallium'] = report['bauxite']
# the start page of the section: of each raw material the areas around its first sites
top = []
for m, l in SITES.items():
    fs = json.load(open(f'{OUT}/{m}.json'))['features']; used = set()
    for s in l[:4]:
        h = sorted([(shape(f['geometry']).area, i) for i, f in enumerate(fs) if shape(f['geometry']).distance(Point(s[0], s[1])) < .3 and not (m == 'copper' and f['properties']['k'])])
        if h and h[0][1] not in used: used.add(h[0][1]); f = fs[h[0][1]]; top.append({'type': 'Feature', 'geometry': rnd(shape(f['geometry']).simplify(.1)), 'properties': {**f['properties'], 'm': m}})
top.sort(key=lambda x: -x['properties']['a']); json.dump({'type': 'FeatureCollection', 'features': top}, open(OUT + '/top.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('start page', len(top), os.path.getsize(OUT + '/top.json') // 1000, 'kB')
json.dump(report, open(S + '/report.json', 'w'), ensure_ascii=False); print(total // 1000, 'kB')
