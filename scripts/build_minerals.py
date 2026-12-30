"""Builds data/minerals.json: production and reserves of each raw material by country, and deposits for the map.
python scripts/build_minerals.py <folder with mcs.csv, en.csv, *-reserves.csv and the USGS PP1802 shapefile in pp/>
Sources: USGS Mineral Commodity Summaries 2026, Our World in Data (Energy Institute, EIA), World Nuclear Association, USGS PP 1802."""
import csv, json, sys, os, re, collections, shapefile
S = sys.argv[1]; ROOT = os.path.join(os.path.dirname(__file__), '..')
C = json.load(open(ROOT + '/data/countries.json')); N = {v['n'].lower(): k for k, v in C.items()}
N.update({'burma': 'MMR', 'congo (kinshasa)': 'COD', 'congo (brazzaville)': 'COG', "côte d’ivoire": 'CIV', "côte d'ivoire": 'CIV', "cote d'ivoire": 'CIV', 'korea, republic of': 'KOR', 'republic of korea': 'KOR', 'korea, north': 'PRK', 'north korea': 'PRK', 'south korea': 'KOR', 'turkey': 'TUR', 'türkiye': 'TUR', 'czechia': 'CZE', 'papua new guinea': 'PNG', 'new caledonia': 'NCL', 'united states of america': 'USA', 'united states': 'USA', 'macedonia': 'MKD', 'north macedonia': 'MKD', 'bosnia and herzegovina': 'BIH', 'tanzania': 'TZA', 'laos': 'LAO', 'vietnam': 'VNM', 'russia': 'RUS', 'iran': 'IRN', 'syria': 'SYR', 'bolivia': 'BOL', 'venezuela': 'VEN', 'saudi arabia': 'SAU', 'united arab emirates': 'ARE', 'united kingdom': 'GBR', 'french guiana': 'GUF', 'greenland': 'GRL', 'swaziland': 'SWZ', 'eswatini': 'SWZ', 'central african republic': 'CAF', 'dominican republic': 'DOM', 'democratic republic of the congo': 'COD', 'republic of the congo': 'COG', 'democratic republic of congo': 'COD', 'serbia': 'SRB', 'moldova': 'MDA', 'brunei': 'BRN', 'timor-leste': 'TLS', 'guinea': 'GIN'})
# id: commodity, production detail, reserves detail
M = {'copper': ('Copper', 'Mine production', 'Reserves'), 'lithium': ('Lithium', 'Mine production', 'Reserves'), 'cobalt': ('Cobalt', 'Mine production', 'Reserves'), 'nickel': ('Nickel', 'Mine production', 'Reserves'), 'graphite': ('Graphite (Natural)', 'Mine production', 'Reserves'), 'manganese': ('Manganese', 'Mine production', 'Reserves'),
 'ree': ('Rare Earths', 'Mine production', 'Reserves'), 'gallium': ('Gallium', 'Primary production', None), 'tungsten': ('Tungsten', 'Mine production', 'Reserves'), 'antimony': ('Antimony', 'Mine production', 'Reserves'), 'titanium': ('Titanium Sponge Metal', 'Titanium sponge metal production', None), 'tantalum': ('Tantalum', 'Mine production', 'Reserves'), 'niobium': ('Niobium (Columbium)', 'Mine production', 'Reserves'), 'vanadium': ('Vanadium', 'Mine production', 'Reserves'), 'beryllium': ('Beryllium', 'Mine production', None), 'platinum': ('Platinum', 'Mine production: Platinum', None), 'helium': ('Helium', 'Helium Production', 'Helium Reserves'),
 'iron': ('Iron Ore', 'Mine production: Usable ore', 'Reserves (million metric tons): Iron content'), 'bauxite': ('Bauxite', 'Bauxite, mine production', 'Bauxite reserves'), 'zinc': ('Zinc', 'Mine production', 'Reserves'), 'tin': ('Tin', 'Mine production', 'Reserves'), 'chromium': ('Chromium', 'Mine production', 'Reserves: Cr2O3 content'), 'gold': ('Gold', 'Mine production', 'Reserves'), 'silver': ('Silver', 'Mine production', 'Reserves'),
 'phosphate': ('Phosphate Rock', 'Mine production', 'Reserves'), 'potash': ('Potash', 'Mine production', 'Reserves: K2O equivalent')}
rows = list(csv.DictReader(open(S + '/mcs.csv', encoding='cp1252')))
def num(v):
    v = re.sub(r'[^\d.]', '', (v or '').replace('—', '0')); return float(v) if v and v != '.' else None
out, miss = {}, collections.Counter()
def table(com, det):
    d, w, unit, other = {}, None, '', 0
    for r in rows:
        if r['Commodity'] != com or not r['Section'].startswith('World') or r['Year'] != '2025': continue
        q = r['Statistics_detail'].strip(); v = num(r['Value'])
        if r['Country'].strip().lower().startswith('world'):
            if q.lower().replace(',', ':').replace(' ', '').startswith(det.lower().replace(',', ':').replace(' ', '')) and v: w = v
            continue
        if q != det: continue
        unit = r['Unit']; c = r['Country'].strip().lower()
        if v is None: continue
        if c.startswith('other'): other = v; continue
        k = N.get(re.sub(r'\s*\(.*?\)$', '', c) if c not in N else c)
        if not k: miss[r['Country']] += 1; continue
        if v: d[k] = d.get(k, 0) + v
    s = sum(d.values()) + other
    return d, max(w or 0, s), unit
def pack(d, w): return {k: round(v / w * 100, 1 if v / w > .001 else 2) for k, v in sorted(d.items(), key=lambda x: -x[1]) if v / w > .0003}
for i, (com, p, r) in M.items():
    d, w, u = table(com, p); e = {'p': pack(d, w), 'w': w, 'u': u, 'y': 2025}
    if r:
        d, w, u2 = table(com, r); e['r'] = pack(d, w); e['rw'] = w; e['ru'] = u2
    out[i] = e
# platinum reserves are published for the whole group
d, w, u = table('Platinum-Group Metals', 'PGM reserves'); out['platinum'].update(r=pack(d, w), rw=w, ru=u)
def owid(f, col):
    l = collections.defaultdict(dict)
    for r in csv.DictReader(open(S + '/' + f)):
        v = r.get(col); c = r.get('code') or r.get('iso_code') or r.get('entity') or r.get('country')
        if v not in (None, ''): l[int(r['year'])][c if c else (r.get('entity') or r.get('country'))] = float(v)
    return l
en = {}
for r in csv.DictReader(open(S + '/en.csv')):
    for k in ('oil_production', 'gas_production', 'coal_production'):
        if r[k]: en.setdefault(k, {}).setdefault(int(r['year']), {})[r['iso_code'] or r['country']] = float(r[k])
for i, k in (('oil', 'oil_production'), ('gas', 'gas_production'), ('coal', 'coal_production')):
    y = max(q for q in en[k] if len(en[k][q]) > 40); l = en[k][y]; w = l.get('World') or l.get('OWID_WRL'); out[i] = {'p': pack({a: v for a, v in l.items() if a in C and v > 0}, w), 'w': w, 'u': 'TWh', 'y': y}
for i, f, col in (('oil', 'oil-proved-reserves.csv', 'oil_reserves_m3'), ('gas', 'natural-gas-proved-reserves.csv', 'gas_reserves_m3'), ('coal', 'coal-proved-reserves.csv', 'coal_reserves_tonnes')):
    l = owid(f, col); y = max(q for q in l if len(l[q]) > 40); d = l[y]; w = d.get('OWID_WRL') or d.get('World') or sum(v for a, v in d.items() if a in C); out[i].update(r=pack({a: v for a, v in d.items() if a in C and v > 0}, w), rw=w, ru=col.split('_')[-1], ry=y)
u = {'KAZ': 25839, 'CAN': 13155, 'NAM': 8858, 'UZB': 7000, 'AUS': 5337, 'RUS': 2623, 'CHN': 2160, 'USA': 816, 'IND': 485, 'UKR': 300, 'ZAF': 200, 'BRA': 64, 'PAK': 50, 'IRN': 21}
out['uranium'] = {'p': pack(u, 66908), 'w': 66908, 'u': 'tonnes', 'y': 2025}
# deposits
K = {'Gallium': 'gallium', 'Cobalt': 'cobalt', 'Platinum-Group Elements': 'platinum', 'Graphite': 'graphite', 'Tin': 'tin', 'Titanium': 'titanium', 'Lithium': 'lithium', 'Vanadium': 'vanadium', 'Rare-Earth Elements': 'ree', 'Niobium and Tantalum': 'niobium', 'Manganese': 'manganese', 'Antimony': 'antimony', 'Beryllium': 'beryllium'}
pts = []
for r in shapefile.Reader(S + '/pp/PP1802_CritMin_pts.shp', encoding='utf-8').records():
    for m in r['CRITICAL_M'].split('; '):
        if m in K and r['DEPOSIT_NA'].strip(): pts.append([round(r['LONGITUDE'], 2), round(r['LATITUDE'], 2), K[m], r['DEPOSIT_NA'].strip()])
json.dump({'m': out, 'd': pts}, open(ROOT + '/data/minerals.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('unmatched', dict(miss)); print(os.path.getsize(ROOT + '/data/minerals.json') // 1024, 'KB', len(pts))
for k, e in out.items(): print(k.ljust(10), e['y'], round(e['w']), e['u'], '|', list(e['p'].items())[:5], round(sum(e['p'].values())), '| R', e.get('ry', ''), list(e.get('r', {}).items())[:4], round(sum(e.get('r', {}).values())))
# British spelling of the units
BR = lambda t: t.replace('metric dry tons', 'dry tonnes').replace('metric tons', 'tonnes').replace('cubic meters', 'cubic metres')
_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'minerals.json'); _s = open(_p, encoding='utf-8').read(); open(_p, 'w', encoding='utf-8').write(BR(_s))
