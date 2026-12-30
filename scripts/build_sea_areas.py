"""Raw materials under the sea that the mapped data lack: offshore oil and gas (sea = 1) and minerals on the ocean floor (sea = 2). Run after build_areas.py:  python scripts/build_sea_areas.py
All outlines are our own and approximate. Places of the seabed deposits: International Seabed Authority (exploration contracts) and national programmes. x = what is known, w0 = the raw material under which it stands on the overview."""
import json, os
import numpy as np, geopandas as gpd, shapely
from shapely.geometry import Polygon, Point, shape, mapping
from shapely.ops import unary_union
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = ROOT + '/data/areas/'
LAND = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(ROOT + '/data/world.json'))['features']]); shapely.prepare(LAND)
def E(lon, lat, a, b, az=0):  # half axes in km, direction of the long one from the north
    t = np.linspace(0, 2 * np.pi, 41)[:-1]; z = np.radians(az); w = 1 + .07 * np.sin(3 * t + lon) + .05 * np.cos(5 * t + lat); x, y = b * np.cos(t) * w, a * np.sin(t) * w
    return gpd.GeoSeries([Polygon(np.c_[x * np.cos(z) + y * np.sin(z), -x * np.sin(z) + y * np.cos(z)])], crs=f'+proj=laea +lat_0={lat} +lon_0={lon} +units=km').to_crs(4326).iloc[0]
P = lambda *c, r=1.5: Polygon(c).buffer(r).buffer(-2 * r).buffer(r)
def ridge(w, *c): from_ = shapely.LineString(c); return from_.buffer(w)
OILGAS = [  # raw materials, name, country, area
    ('gas', 'Zohr, Egypt', 'EGY', E(32.3, 32.4, 60, 40, 60)), ('gas', 'Aphrodite and Cronos, Cyprus', 'CYP', P((32, 33.2), (33.2, 33.2), (33.3, 33.8), (32, 34), r=.2)),
    ('oil gas', 'Kara Sea shelf', 'RUS', P((58, 71.5), (66, 71.8), (69, 74), (70, 76), (62, 75.5), (57, 73.5), r=.6)), ('oil', 'Barents Sea, Norway', 'NOR', P((19, 72), (24, 71.8), (27, 73), (24, 74.3), (19, 73.8), r=.4)),
    ('oil gas', 'Sakarya field, Turkey', 'TUR', E(31.2, 42.4, 65, 45, 90)), ('gas', 'Neptun Deep, Romania', 'ROU', E(30.6, 43.95, 45, 28, 60)),
    ('gas', 'Greater Tortue Ahmeyim, Senegal and Mauritania', 'MRT', E(-17.8, 16.3, 130, 45, 0)), ('gas', 'Santos pre-salt', 'BRA', E(-42.8, -25.2, 220, 95, 55)),
    ('oil gas', 'Niger Delta deep water', 'NGA', P((3.8, 4.4), (5.2, 3), (7.4, 2.9), (7.9, 3.8), (6, 4), (4.6, 5), r=.3)), ('gas', 'Lower Congo deep water', 'AGO', E(11.5, -7.3, 190, 70, 160)),
    ('oil gas', 'Orange Basin, Namibia', 'NAM', E(13.4, -28.9, 210, 80, 160)), ('gas', 'Perla field, Venezuela', 'VEN', E(-71, 12, 40, 28, 90)),
    ('gas', 'East Natuna', 'IDN', E(109.6, 5.2, 110, 60, 20)), ('gas', 'Reed Bank, disputed', '', E(116.7, 11.4, 110, 60, 60)), ('oil', 'Sea Lion field, Falkland Islands', 'FLK', E(-59.2, -49.4, 70, 40, 0)),
    ('gas', 'Gippsland Basin', 'AUS', E(148.2, -38.5, 80, 40, 70)), ('gas', 'Grand Banks', 'CAN', E(-48.4, 46.6, 100, 60, 10)), ('oil', 'Browse and Timor Sea', 'AUS', P((121.5, -14.8), (123.5, -13), (127, -10.2), (128.5, -10.8), (126, -13), (123.5, -15), r=.4)),
    ('oil gas', 'Trinidad shelf', 'TTO', E(-60.4, 10.5, 80, 40, 20)),
]
NOD = 'Potato-sized nodules lying on the sea floor'
FLOOR = [  # raw materials (the first one stands for it on the overview), name, country, area, note
    ('nickel cobalt manganese copper', 'Clarion–Clipperton Zone', '', P((-154, 8.5), (-150, 14), (-140, 15.5), (-128, 16.5), (-117, 16), (-116, 12), (-125, 9.5), (-138, 7), (-150, 5.5), r=2), NOD + ', 4 to 6 km deep, about 21 billion tonnes. The seabed authority of the UN has granted 17 exploration contracts. The United States is examining a permit of its own'),
    ('cobalt nickel manganese', 'Cook Islands nodules', 'COK', P((-165, -11.5), (-157, -11), (-156, -17), (-161, -19), (-165, -17), r=1), NOD + ', 6.7 billion tonnes by the estimate of the islands. No decision on mining before 2032'),
    ('nickel manganese copper cobalt', 'Central Indian Ocean Basin', '', P((71, -10), (81, -10.5), (82, -15.5), (75, -16.5), (71.5, -14), r=1), NOD + '. India holds the contract'),
    ('nickel manganese copper', 'Peru Basin', '', P((-95, -6), (-85, -7), (-83, -13), (-89, -15), (-95, -12), r=1.2), NOD + ', no contracts yet'),
    ('cobalt nickel manganese platinum', 'Western Pacific seamounts', '', P((150, 12), (158, 10), (170, 12), (178, 16), (176, 22), (163, 23.5), (152, 20), r=2), 'Metal-rich crusts on underwater mountains. Contracts of Japan, China, Russia and South Korea'),
    ('ree cobalt nickel', 'Minamitorishima', 'JPN', E(154, 22.3, 190, 150, 90), 'Mud rich in heavy rare earths at about 5,700 m, and nodules with cobalt. Japan raised the first mud in 2026'),
    ('copper zinc gold', 'Mid-Atlantic Ridge', '', ridge(1.6, (-46.5, 12), (-45, 16), (-45, 23), (-44.5, 26.1), (-39, 29.5), (-33, 36)), 'Sulphides around hot springs. Contracts of Russia, France and Poland'),
    ('copper zinc gold', 'Southwest Indian Ridge', '', ridge(1.4, (47, -39), (50, -37.7), (54, -35), (60, -30), (66, -27)), 'Sulphides around hot springs. Contract of China'),
    ('copper zinc gold', 'Central Indian Ridge', '', ridge(1.3, (68.5, -10), (66.5, -15), (68, -20), (70, -25), (73, -28.5)), 'Sulphides around hot springs. Contracts of India, Germany and South Korea'),
    ('copper zinc cobalt', 'Mohns and Knipovich Ridges', 'NOR', ridge(1.0, (-5, 71.4), (2, 72.4), (7.5, 73.8), (8, 76), (6, 78)), 'Sulphides and crusts on the Norwegian shelf. No licences before the end of 2029'),
    ('zinc copper silver gold', 'Atlantis II Deep, Red Sea', 'SAU', E(38.05, 21.35, 55, 28, 150), 'Metal-rich mud in hot brine, shared by Saudi Arabia and Sudan'),
    ('gold copper', 'Manus Basin, Solwara', 'PNG', E(151.7, -3.6, 130, 70, 110), 'The first licence for mining the seabed. The company went bankrupt in 2019'),
    ('zinc copper silver gold', 'Okinawa Trough', 'JPN', P((123.5, 24.8), (127.2, 26.3), (129.3, 29.2), (128.3, 29.6), (126, 27.8), (123.3, 25.6), r=.25), 'Sulphides that Japan tested in 2017'),
    ('cobalt nickel', 'Rio Grande Rise', '', E(-34.5, -30.8, 260, 160, 90), 'Crusts on a plateau that Brazil claims as its shelf'),
    ('phosphate', 'Chatham Rise', 'NZL', E(178, -43.5, 110, 45, 90), 'Phosphate nodules at 400 m. A permit was refused in 2015'),
    ('phosphate', 'Sandpiper, Namibia', 'NAM', E(14, -24.3, 90, 25, 170), 'Phosphate sand at about 200 m, disputed with the fishing industry'),
]
rnd = lambda g: json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), 2))
D = {}; load = lambda k: D.setdefault(k, json.load(open(OUT + k + '.json')))
def feat(g, n, c, sea, x=''):
    g = shapely.make_valid(g).difference(LAND) if g.intersects(LAND) else g; g = max(getattr(g, 'geoms', [g]), key=lambda p: p.area) if sea == 1 else g; q = g.representative_point()
    a = float(gpd.GeoSeries([g], crs=4326).to_crs('+proj=cea +units=km').area.iloc[0]); return {'type': 'Feature', 'geometry': rnd(g), 'properties': {'n': n, 'k': 0, 'c': c, 'a': round(a, -2), 'sea': sea, **({'x': x} if x else {}), 'q': [round(q.x, 1), round(q.y, 1)]}}
for k in {m for r in OILGAS + FLOOR for m in r[0].split()} | {'top'}: d = load(k); d['features'] = [f for f in d['features'] if not f['properties'].get('sea')]
for m, n, c, g in OILGAS:
    for k in m.split(): D[k]['features'].append(feat(g, n, c, 1))
top = D['top']['features']
for m, n, c, g, x in FLOOR:
    f = feat(g, n, c, 2, x)
    for k in m.split(): D[k]['features'].append(f)
    top.append({**f, 'properties': {**f['properties'], 'm': m.split()[0], 'ms': m}})
# the most important offshore basins also stand on the overview
have = {(f['properties']['m'], f['properties']['n']) for f in top}
for k, pts in {'oil': [(2, 58.5), (-40, -22.5), (-43, -25.3), (-57, 8.1), (-90, 27.5), (51.4, 40), (52, 46.3), (4.8, 3.6), (11.7, -7.7), (13.4, -28.9), (-92.2, 19.5)], 'gas': [(33, 33), (32.3, 32.4), (40.8, -10.8), (43.8, 73), (115.5, -19.8), (143.9, 52.5), (31.2, 42.4), (4, 53.5), (64, 74), (7, 65)]}.items():
    for p in pts:
        h = sorted([(shape(f['geometry']).area, i) for i, f in enumerate(D[k]['features']) if shape(f['geometry']).buffer(.15).contains(Point(p))])
        if not h: print('nothing at', k, p); continue
        f = D[k]['features'][h[0][1]]; pr = f['properties']
        if (k, pr['n']) in have: continue
        have.add((k, pr['n'])); g = shape(f['geometry']).simplify(.1); top.append({'type': 'Feature', 'geometry': rnd(g), 'properties': {**pr, 'm': k, 'sea': pr.get('sea', 3)}})  # 3 = mapped basin at sea, only its copy on the overview carries the mark
for k, d in D.items(): d['features'].sort(key=lambda f: -f['properties']['a']); json.dump(d, open(OUT + k + '.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: sum(1 for f in d['features'] if f['properties'].get('sea')) for k, d in D.items()}, os.path.getsize(OUT + 'top.json') // 1000, 'kB'); print([f['properties']['n'] for f in top if f['properties'].get('sea') == 3])
