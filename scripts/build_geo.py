#!/usr/bin/env python3
"""One-off: builds the static geography from Natural Earth (public domain). Usage: build_geo.py <folder with the raw files>"""
import json, sys, os, re
from shapely.geometry import shape, mapping, MultiPolygon, Point
from shapely.ops import unary_union
raw = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DATA = ROOT + '/data'
load = lambda f: json.load(open(os.path.join(raw, f)))
def rnd(g, n=3):
    def r(c): return [round(c[0], n), round(c[1], n)] if isinstance(c[0], (int, float)) else [r(x) for x in c]
    m = mapping(g); return {'type': m['type'], 'coordinates': r(m['coordinates'])}
def poly(g):
    if g.geom_type == 'GeometryCollection': g = unary_union([x for x in g.geoms if 'Polygon' in x.geom_type])
    return g
def dump(name, o):
    p = DATA + '/' + name; json.dump(o, open(p, 'w'), ensure_ascii=False, separators=(',', ':')); print(name, os.path.getsize(p)//1024, 'kB')
FIX = {'SDS': 'SSD', 'SAH': 'ESH', 'PSX': 'PSE', 'ALD': 'ALA', 'SOL': 'SOM', 'KOS': 'KOS', 'CYN': 'CYN', 'IOA': 'IOT', 'ATC': 'AUS', 'KAS': 'IND'}
adm = load('adm1.json')['features']
reg = lambda iso, names=None: [f for f in adm if f['properties']['adm0_a3'] == iso and (names is None or f['properties']['name'] in names)]
crimea = unary_union([shape(f['geometry']).buffer(0) for f in reg('RUS', ['Crimea', 'Sevastopol'])])
w = {}; meta = {}
for f in load('ne50.json')['features']:
    p = f['properties']; i = FIX.get(p['ADM0_A3'], p['ADM0_A3']); g = shape(f['geometry']).buffer(0)
    w.setdefault(i, []).append(g)
    if i not in meta or p['ADM0_A3'] == i: meta[i] = p
# Natural Earth draws de facto control; Crimea is internationally recognised as Ukraine
rus = unary_union(w['RUS']); ukr = unary_union(w['UKR'])
w['RUS'] = [rus.difference(crimea.buffer(0.06))]; w['UKR'] = [ukr.union(crimea).buffer(0.02).buffer(-0.02).difference(w['RUS'][0])]
feats = []
for i, gs in w.items():
    g = poly(unary_union(gs).simplify(0.02, preserve_topology=True))
    if not g.is_empty: feats.append({'type': 'Feature', 'properties': {'id': i}, 'geometry': rnd(g)})
dump('world.json', {'type': 'FeatureCollection', 'features': feats})
# detailed shapes, loaded only when the reader zooms in (needs GEOS 3.12 for shapes that share their borders exactly)
import shapely
D = {**FIX, 'USG': 'CUB', 'KAB': 'KAZ', 'CNM': 'CYP', 'WSB': 'CYP', 'ESB': 'CYP', 'CLP': 'FRA', 'CSI': 'AUS', 'UMI': 'USA'}; have = {f['properties']['id'] for f in feats}; d = {}
for f in load('ne_10m_admin_0_countries.json')['features']:
    i = D.get(f['properties']['ADM0_A3'], f['properties']['ADM0_A3'])
    if i in have: d.setdefault(i, []).append(shape(f['geometry']).buffer(0))
    else: print('left out of the detailed shapes:', i)
d = {i: unary_union(g) for i, g in d.items()}
d['UKR'] = d['UKR'].union(crimea.difference(d['RUS'].difference(crimea.buffer(0.02)))); d['RUS'] = d['RUS'].difference(d['UKR'])
# Natural Earth draws the border about 400 m west of Narva; move it to the river
from shapely.geometry import Polygon
narva = Polygon([(28.0375, 59.4667), (28.0563, 59.4523), (28.0975, 59.4362), (28.1446, 59.4222), (28.1677, 59.41), (28.1943, 59.3904), (28.2029, 59.3751), (28.196, 59.3599), (28.1831, 59.349), (28.15, 59.33), (28.06, 59.325), (28.0, 59.35), (27.99, 59.45)])
d['EST'] = d['EST'].union(narva.intersection(d['RUS'].union(d['EST']))); d['RUS'] = d['RUS'].difference(d['EST'])
ks = list(d); sm = shapely.coverage_simplify([d[k] for k in ks], 0.012)
keep = lambda g: MultiPolygon([q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 2e-5] or [max(getattr(g, 'geoms', [g]), key=lambda q: q.area)])
print('missing in detail:', have - set(ks))
dump('world-detail.json', {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'id': k}, 'geometry': rnd(keep(g))} for k, g in zip(ks, sm)] + [f for f in feats if f['properties']['id'] not in ks]})
json.dump({i: {'name': p['NAME_LONG'], 'cont': p['CONTINENT'], 'sub': p['SUBREGION'], 'type': p['TYPE'], 'sov': p['SOVEREIGNT'], 'pop': p['POP_EST'], 'iso2': p['ISO_A2_EH'], 'c': [p['LABEL_X'], p['LABEL_Y']], 'lr': p['LABELRANK']} for i, p in meta.items()}, open(raw + '/meta.json', 'w'), ensure_ascii=False)

# approximate control, drawn on whole first-level regions
YE = ['Sa`dah','Hajjah','Amran','Al Mahwit',"Sana'a",'Amanat Al Asimah','Dhamar','Raymah','Ibb','Al Hudaydah',"Al Bayda'"]
C = [('YEM', YE, 'red', 'Houthi-held'), ('YEM', ['Ta`izz','Al Jawf',"Ma'rib","Al Dali'",'Lahij'], 'mix', 'Contested: Houthis / government'),
     ('SDN', ['Central Darfur','Southern Darfur','North Darfur','Western Darfur','Eastern Darfur'], 'grey', 'Mostly RSF-held'),
     ('SDN', ['South Kordufan','Blue Nile','North Kordufan','Gedarif'], 'mix', 'Contested: army / RSF and SPLM-N'),
     ('COD', ['Nord-Kivu','Sud-Kivu'], 'mix', 'Partly held by M23 and allied rebels'),
     ('MMR', ['Rakhine','Chin','Kachin','Shan','Kayah','Kayin','Sagaing'], 'mix', 'Contested: junta / ethnic and resistance forces'),
     ('LBN', ['An Nabatiyah','South Lebanon'], 'mix', 'Israeli forces hold parts of the south'),
     ('PSX', ['Gaza Strip'], 'mix', 'About 60% under Israeli control behind the Yellow Line'),
     ('SYR', ['Quneitra','UNDOF'], 'mix', 'Israeli military presence'),
     ('LBY', ['Al Kufrah','Murzuq','Al Butnan','Ajdabiya',"Ash Shati'",'Surt','Al Qubbah','Al Jabal al Akhdar','Al Marj','Benghazi','Al Jufrah','Sabha','Wadi al Hayaa','Ghat'], 'grey', 'Eastern government (Haftar family)')]
cf = []
for iso, names, side, label in C:
    fs = reg(iso, names); assert len(fs) == len(names), (iso, set(names) - {f['properties']['name'] for f in fs})
    cf.append({'type': 'Feature', 'properties': {'side': side, 'label': label, 'iso': {'PSX': 'PSE'}.get(iso, iso)}, 'geometry': rnd(poly(unary_union([shape(f['geometry']).buffer(0) for f in fs]).simplify(0.01)))})
dump('control.json', {'type': 'FeatureCollection', 'features': cf})
# region borders for the countries people zoom into
B = 'UKR YEM SDN COD MMR LBN SYR IRQ IRN ISR PSX TWN PAK AFG SAU POL FIN EST LVA LTU BLR CUB KOR PRK MDA GEO ETH CZE'.split()
ls = []
for iso in B:
    for f in reg(iso) + (reg('RUS', ['Crimea', 'Sevastopol']) if iso == 'UKR' else []):
        ls.append({'type': 'Feature', 'properties': {}, 'geometry': rnd(shape(f['geometry']).simplify(0.02), 2)})
dump('regions.json', {'type': 'FeatureCollection', 'features': ls})
# city labels
EXO = {'Kiev': 'Kyiv', 'Odessa': 'Odesa', 'Kharkov': 'Kharkiv', "L'viv": 'Lviv', 'Dnipropetrovsk': 'Dnipro', 'Dnipropetrovsk ': 'Dnipro', 'Zaporizhzhya': 'Zaporizhzhia', 'Mykolayiv': 'Mykolaiv', 'Kryvyy Rih': 'Kryvyi Rih'}
P = load('ne_10m_populated_places_simple.json')['features']; cities = []
for f in P:
    p = f['properties']; r = p['scalerank']
    if r > 7 and p['adm0_a3'] not in ('UKR', 'YEM', 'ISR', 'LBN', 'TWN', 'PSX') : continue
    cities.append([round(p['longitude'], 3), round(p['latitude'], 3), EXO.get(p['name'], p['name']), r, 1 if 'capital' in p['featurecla'] and 'Admin-0' in p['featurecla'] else 0])
SMALL = [('Pokrovsk',37.176,48.282),('Kostiantynivka',37.707,48.528),('Kramatorsk',37.585,48.738),('Sloviansk',37.605,48.853),('Lyman',37.802,48.985),('Kupiansk',37.616,49.710),('Dobropillia',37.083,48.468),('Huliaipole',36.262,47.662),('Orikhiv',35.787,47.567),('Siversk',38.093,48.867),('Izium',37.257,49.212),('Vovchansk',36.940,50.290),('Borova',37.622,49.378),('Bakhmut',38.000,48.595),('Avdiivka',37.745,48.139),('Chasiv Yar',37.834,48.587),('Nikopol',34.396,47.568),('Enerhodar',34.655,47.499),('Tokmak',35.709,47.253),('Shostka',33.470,51.863)]
names = {n for n, _, _ in SMALL}
cities = [[x, y, n, 6.9, 0] for n, x, y in SMALL] + [c for c in cities if c[2] not in names]  # the front-line town wins over a namesake elsewhere
dump('cities.json', cities)

# gazetteer for placing events and headlines
g = {'special': {}, 'city': {}, 'region': {}, 'country': {}}
iso = lambda a: FIX.get(a, a)
fold = lambda s: re.sub(r'\s+', ' ', s.replace('’', "'")).strip().lower()
for f in sorted(P, key=lambda f: -(f['properties']['pop_max'] or 0)):
    p = f['properties']; v = [round(p['longitude'], 2), round(p['latitude'], 2), EXO.get(p['name'], p['name']), p['scalerank'], iso(p['adm0_a3'])]
    for n in {p['name'], p.get('nameascii'), p.get('namealt'), EXO.get(p['name'])}:
        if n and len(n) > 2: g['city'].setdefault(fold(n), v)
for f in adm:
    p = f['properties']
    for n in {p['name'], p.get('name_en')}:
        if n: g['region'].setdefault(fold(n), [round(p['longitude'], 2), round(p['latitude'], 2), p.get('name_en') or p['name'], 5, iso(p['adm0_a3'])]); 
        if n and iso(p['adm0_a3']) == 'UKR': g['region'].setdefault(fold(n) + ' oblast', g['region'][fold(n)])
for i, p in meta.items():
    v = [round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2), p['NAME_LONG'], 3, i]
    for n in {p['NAME'], p['NAME_LONG'], p['ADMIN'], p['SOVEREIGNT'] if p['TYPE'] in ('Sovereign country', 'Country') and p['ADM0_A3'] == p['SOV_A3'] else None}:
        if n: g['country'].setdefault(fold(n), v)
for n, a in {'united states': 'USA', 'u.s.': 'USA', 'us': 'USA', 'uk': 'GBR', 'united kingdom': 'GBR', 'turkey': 'TUR', 'czech republic': 'CZE', 'north korea': 'PRK', 'south korea': 'KOR', 'democratic republic of the congo': 'COD', 'dr congo': 'COD', 'syria': 'SYR', 'russia': 'RUS', 'iran': 'IRN', 'uae': 'ARE', 'palestine': 'PSE'}.items():
    p = meta[a]; g['country'][n] = [round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2), p['NAME_LONG'], 3, a]
S = {'Strait of Hormuz':(56.4,26.5,'IRN'),'Hormuz':(56.4,26.5,'IRN'),'Bab al-Mandab':(43.35,12.6,'YEM'),'Bab al-Mandab Strait':(43.35,12.6,'YEM'),'Bab el-Mandeb':(43.35,12.6,'YEM'),'Red Sea':(39.5,18.5,'YEM'),'Black Sea':(32.5,44.2,'UKR'),
 'Taiwan Strait':(119.6,24.4,'TWN'),'South China Sea':(114.5,13.5,'PHL'),'Baltic Sea':(19.8,58,'SWE'),'Gulf of Aden':(48,12.5,'YEM'),'Persian Gulf':(51.5,27,'IRN'),'Kerch':(36.47,45.35,'UKR'),
 'Gaza':(34.42,31.45,'PSE'),'Gaza Strip':(34.38,31.4,'PSE'),'Gaza City':(34.45,31.51,'PSE'),'Khan Younis':(34.3,31.34,'PSE'),'Rafah':(34.25,31.28,'PSE'),'Jabalia':(34.48,31.53,'PSE'),'West Bank':(35.25,32,'PSE'),'Nablus':(35.26,32.22,'PSE'),'Jenin':(35.3,32.46,'PSE'),
 'Beqaa Valley':(36.05,33.9,'LBN'),'Southern Lebanon':(35.4,33.25,'LBN'),'South Lebanon':(35.4,33.25,'LBN'),'Golan Heights':(35.78,33,'SYR'),'Mount Hermon':(35.86,33.42,'SYR'),'Kashmir':(75.3,34.2,'IND'),'Jammu and Kashmir':(75.3,34,'IND'),
 'Darfur':(24.5,13.5,'SDN'),'Kordofan':(29.8,12.8,'SDN'),'Khyber Pakhtunkhwa':(71.5,34.3,'PAK'),'Balochistan':(66.2,28.4,'PAK'),'Balochistan, Pakistan':(66.2,28.4,'PAK'),'Crimea':(34.3,45.3,'UKR'),'Sevastopol':(33.52,44.6,'UKR'),
 'Metemma':(36.15,12.95,'ETH'),'Gallabat':(36.13,12.97,'SDN'),'Taiz':(44.02,13.58,'YEM'),'Hodeidah':(42.95,14.8,'YEM'),'Al Hudaydah':(42.95,14.8,'YEM'),'Mocha, Yemen':(43.25,13.32,'YEM'),'Mokha':(43.25,13.32,'YEM'),'Sanaa':(44.21,15.35,'YEM'),"Sana'a":(44.21,15.35,'YEM'),
 'Havana Harbor':(-82.33,23.13,'CUB'),'Jurf al-Sakhar':(44.21,32.87,'IRQ'),'Natanz':(51.73,33.72,'IRN'),'Kharg Island':(50.32,29.24,'IRN'),'Qeshm Island':(55.9,26.8,'IRN'),'Dimona':(35.03,31.07,'ISR'),'Tel Aviv':(34.78,32.08,'ISR'),'Diego Garcia':(72.42,-7.31,'IOT'),
 'Suwałki Gap':(23.2,54.1,'POL'),'Kaliningrad':(20.5,54.7,'RUS'),'Caribbean':(-74,15.5,'CUB'),'Lake Chad':(14.2,13.2,'TCD'),'Senkaku Islands':(123.5,25.75,'JPN'),'Scarborough Shoal':(117.76,15.15,'PHL'),'Second Thomas Shoal':(115.87,9.75,'PHL'),'White House':(-77.04,38.9,'USA'),'Pentagon':(-77.06,38.87,'USA'),'Kremlin':(37.62,55.75,'RUS'),'NATO':(4.43,50.88,'BEL')}
S.update({n: (x, y, 'UKR') for n, x, y in SMALL})
S.update({'Donbas':(38.2,48.4,'UKR'),'Donetsk Oblast':(37.7,48.2,'UKR'),'Luhansk Oblast':(38.9,48.9,'UKR'),'Donetsk':(37.8,48,'UKR'),'Svitle':(37.12,48.40,'UKR'),'Barvinkove':(37.02,48.91,'UKR')})
for n, (x, y, i) in S.items(): g['special'][fold(n)] = [x, y, n, 1, i]
for bad in ('of','march','most','split','best','reading','nice','man','bar','ben','san','lens','police','mobile','split','independence','victoria','george','santa','union','media','young','same','sale','bay','along','deal','vice','the','orange','valencia','date','batman','manage','enterprise','aurora','florence','florida','alexandria','trinidad','burns','asia','says','una','sur','male','new','post','opposition','university','central','southern','northern','eastern','western','north','south','east','west','capital','lebanon','mexico','georgia','jordan','niger','chad','paris hilton','washington'):
    g['city'].pop(bad, None); g['region'].pop(bad, None)
g['special']['washington'] = g['special']['washington, d.c.'] = [-77.04, 38.9, 'Washington, D.C.', 1, 'USA']; g['special']['beijing'] = [116.4, 39.9, 'Beijing', 1, 'CHN']
SHORT = {'Russian Federation': 'Russia', "Dem. Rep. Korea": 'North Korea', 'Republic of Korea': 'South Korea'}
for lay in g.values():
    for v in lay.values(): v[2] = SHORT.get(v[2], v[2])
for bad in ('federal', 'general'): g['city'].pop(bad, None); g['region'].pop(bad, None)
# a country beats a namesake town, names of people and words are no places, and in reports about wars some names mean another place than the largest one
for n in g['country']: g['city'].pop(n, None) if n in g['city'] and g['city'][n][4] != g['country'][n][4] else None; g['region'].pop(n, None) if n in g['region'] and g['region'][n][4] != g['country'][n][4] else None
for n in 'vladimir hun david diana mary nelson flores duarte herrera miranda concordia montana maritime gulf northeastern coast zealand salvador georgetown balboa rosario of bougainville salah victoria alexander maria carlos jose francisco martin peter paul daniel jordan sara laura charlotte sidney marion augusta florence clinton carter lincoln jackson houston hamilton stanley francis cook hope gore bush rubio vance harris walker nasir amal aziz karim'.split(): g['city'].pop(n, None); g['region'].pop(n, None)
MEANT = {'somali':(46.2,5.2,'Somalia','SOM'),'blida':(35.54,33.14,'Blida, Lebanon','LBN'),'hangu':(71.06,33.53,'Hangu, Pakistan','PAK'),'saravan':(62.33,27.37,'Saravan, Iran','IRN'),'bari':(50.18,9.96,'Bari, Puntland','SOM'),'iraqi kurdistan':(44.2,36.2,'Iraqi Kurdistan','IRQ'),'kurdistan region':(44.2,36.2,'Iraqi Kurdistan','IRQ'),'nasir, south sudan':(33.07,8.6,'Nasir','SSD')}
for n, (x, y, t, i) in MEANT.items(): g['special'][n] = [x, y, t, 1, i]
json.dump(g, open(ROOT + '/scripts/gazetteer.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# ---- disputed territories, claim lines and maritime boundaries
from shapely.geometry import LineString, MultiLineString
D = [('Jammu and Kashmir','Jammu, Kashmir and Ladakh','Administered by India, claimed by Pakistan'),('Azad Kashmir','Azad Kashmir','Administered by Pakistan, claimed by India'),('Gilgit-Baltistan','Gilgit-Baltistan','Administered by Pakistan, claimed by India'),
 ('Aksai Chin','Aksai Chin','Administered by China, claimed by India'),('Shaksam Valley','Shaksgam Valley','Ceded to China by Pakistan in 1963, claimed by India'),('Siachen Glacier','Siachen Glacier','Held by India, claimed by Pakistan'),('Arunachal Pradesh','Arunachal Pradesh','Administered by India, claimed by China as South Tibet'),
 ('Demchok','Demchok','Disputed between India and China'),('Bhutan (Chumbi salient)','Doklam','Claimed by Bhutan and China'),('Bhutan (northwest valleys)','Bhutanese northern valleys','Claimed by Bhutan and China'),
 ('Golan Heights','Golan Heights','Held by Israel since 1967, recognised as Israeli only by the US'),('Shebaa Farms','Shebaa Farms','Held by Israel, claimed by Lebanon'),('West Bank','West Bank','Occupied by Israel since 1967, claimed by Palestine'),('Gaza','Gaza Strip','Partly controlled by Israel since the 2023 war'),('East Jerusalem','East Jerusalem','Annexed by Israel, claimed by Palestine'),
 ('W. Sahara','Western Sahara','Mostly controlled by Morocco, claimed by the Polisario Front'),('Abkhazia','Abkhazia','Occupied by Russia, internationally part of Georgia'),('South Ossetia','South Ossetia','Occupied by Russia, internationally part of Georgia'),('Transnistria','Transnistria','Separatist region with Russian troops, internationally part of Moldova'),
 ('Crimea','Crimea','Occupied and annexed by Russia in 2014, internationally part of Ukraine'),('Kosovo','Kosovo','Independent since 2008, not recognised by Serbia'),('N. Cyprus','Northern Cyprus','Recognised only by Turkey'),('Taiwan','Taiwan','Self-governed, claimed by China'),
 ('West of Essequibo River','Essequibo','Administered by Guyana, claimed by Venezuela'),('Falkland Is.','Falkland Islands','British territory claimed by Argentina'),('Kuril Is.','Southern Kuril Islands','Held by Russia, claimed by Japan as the Northern Territories'),
 ('Halayib Triangle','Halaib Triangle','Administered by Egypt, claimed by Sudan'),('Abyei','Abyei','Claimed by Sudan and South Sudan'),('Ilemi Triangle','Ilemi Triangle','Administered by Kenya, claimed by South Sudan'),('Somaliland','Somaliland','Self-governed since 1991, internationally part of Somalia'),
 ('Paracel Is.','Paracel Islands','Held by China, claimed by Vietnam and Taiwan'),('Spratly Is.','Spratly Islands','Claimed by China, Taiwan, Vietnam, the Philippines, Malaysia and Brunei'),('Scarborough Reef','Scarborough Shoal','Controlled by China, inside the Philippine economic zone'),('Pinnacle Is.','Senkaku / Diaoyu Islands','Administered by Japan, claimed by China and Taiwan'),
 ('Dokdo','Dokdo / Takeshima','Administered by South Korea, claimed by Japan'),('Abu Musa I.','Abu Musa and the Tunbs','Held by Iran, claimed by the UAE'),('Korean islands under UN jurisdiction','Northern Limit Line islands','South Korean islands along a sea border the North does not recognise'),
 ('Br. Indian Ocean Ter.','Chagos Archipelago','British-administered, claimed by Mauritius'),('Gibraltar','Gibraltar','British territory claimed by Spain'),('Guantanamo Bay USNB','Guantánamo Bay','Leased to the US, claimed back by Cuba')]
clean = lambda s: (s or '').replace('\ufeff', '')
src = {}
for f in load('ne_10m_admin_0_disputed_areas.json')['features']:
    p = f['properties']; src.setdefault(clean(p.get('BRK_NAME') or p.get('NAME')), []).append(shape(f['geometry']).buffer(0))
ds = []
for key, name, note in D:
    if key not in src: print('missing dispute', key); continue
    full = unary_union(src[key]); g = poly(full.simplify(0.01))
    c = full.representative_point(); ds.append({'type': 'Feature', 'properties': {'name': name, 'note': note, 'c': [round(c.x, 3), round(c.y, 3)], 'small': full.area < 0.35}, 'geometry': rnd(g)})
dump('disputes.json', {'type': 'FeatureCollection', 'features': ds})
ln = []
for f in load('ne_10m_admin_0_boundary_lines_disputed_areas.json')['features']:
    p = f['properties']; n = clean(p.get('BRK_NAME') or p.get('NAME') or p.get('name') or ''); 
    if 'USSR' in n or n in ('Donetsk claim', 'Donbass claim', 'Luhansk claim', 'Slovenian claim', 'Portuguese claim'): continue
    ln.append({'type': 'Feature', 'properties': {'t': 'claim', 'n': n}, 'geometry': rnd(shape(f['geometry']).simplify(0.01))})
DASH = [[(109.3,16.2),(109.85,15.15)],[(110.35,12.3),(110.3,11.3)],[(108.2,7.9),(108.25,6.2)],[(111.95,3.45),(112.85,3.85)],[(115.55,7.15),(116.3,8)],[(118.55,10.95),(119.05,12)],[(119.05,15),(119.05,16.1)],[(119.9,17.95),(120.45,18.95)],[(121.2,20.85),(121.9,21.7)],[(122.5,23.45),(122.8,24.6)]]
ln.append({'type': 'Feature', 'properties': {'t': 'dash', 'n': 'Chinese dashed line'}, 'geometry': rnd(MultiLineString(DASH), 2)})
KIND = {'Treaty': 'agreed', 'Court ruling': 'agreed', 'Joint regime': 'agreed', 'Median line': 'median', 'Unilateral claim (undisputed)': 'median', 'Connection line': 'median', '200 NM': 'eez', 'Unsettled (maritime)': 'unsettled', 'Unsettled median line (maritime)': 'unsettled'}
acc = {}
for f in load('eez.json')['features']:
    p = f['properties']; k = KIND.get(p['line_type'])
    if not k or not f['geometry']: continue
    g = shape(f['geometry']).simplify(0.03)
    if not g.is_empty: ln.append({'type': 'Feature', 'properties': {'t': k, 'n': p['line_name']}, 'geometry': rnd(g, 2)})
dump('boundaries.json', {'type': 'FeatureCollection', 'features': ln})

# ---- rivers, lakes and the names of seas and landforms
rv = []
for f in load('ne_50m_rivers_lake_centerlines.json')['features']:
    p = f['properties']
    if f['geometry'] and not shape(f['geometry']).is_empty: rv.append({'type': 'Feature', 'properties': {'n': p.get('name_en') or p.get('name') or '', 'r': p['scalerank']}, 'geometry': rnd(shape(f['geometry']).simplify(0.02), 2)})
dump('rivers.json', {'type': 'FeatureCollection', 'features': rv})
dump('lakes.json', {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'n': f['properties'].get('name_en') or f['properties'].get('name') or '', 'r': f['properties']['scalerank']}, 'geometry': rnd(shape(f['geometry']).buffer(0).simplify(0.02), 2)} for f in load('ne_50m_lakes.json')['features'] if f['geometry']]})
gn = []
def lab(f, kind):
    p = f['properties']; q = shape(f['geometry']).buffer(0); n = p.get('name_en') or p.get('NAME_EN') or p.get('name') or p.get('NAME') or ''
    if n and not q.is_empty: c = q.representative_point(); n = n.title() if n.isupper() else n; gn.append([round(c.x, 2), round(c.y, 2), n[0].upper() + n[1:], kind, p.get('scalerank', p.get('SCALERANK', 5))])
for f in load('ne_50m_geography_marine_polys.json')['features']: lab(f, 'sea')
LK = {'Range/mtn': 'mount', 'Desert': 'desert', 'Plateau': 'plateau', 'Plain': 'plain', 'Basin': 'plain', 'Peninsula': 'pen', 'Island group': 'isl', 'Pen/cape': 'pen', 'Lowland': 'plain', 'Tundra': 'plain', 'Wetlands': 'plain'}
for f in load('ne_50m_geography_regions_polys.json')['features']:
    k = LK.get(f['properties'].get('FEATURECLA') or f['properties'].get('featurecla'))
    if k: lab(f, k)
dump('geonames.json', gn)
