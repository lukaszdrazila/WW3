"""Builds data/routes.json: exact geometry for the routes in assets/content/places.js and projects.js. Run by hand when a route is added.
python scripts/build_routes.py <folder>   The folder holds
  routes_in.json  names, types and rough points of the routes (exported from places.js and projects.js)
  lines.pkl       pipelines of Global Energy Monitor, CC BY 4.0 (gas: GGIT October 2026, oil: GOIT June 2026)
  cables.json     submarinecablemap.com/api/v3/cable/cable-geo.json, TeleGeography, CC BY-NC-SA 3.0
  rail.geojson    ne_10m_railroads of Natural Earth
Sea lanes follow the network of the package searoute, so that they do not cross land. Needs shapely, networkx and searoute."""
import json, math, pickle, sys, os
import networkx as nx, searoute as sr
from shapely.geometry import LineString, MultiLineString
from shapely.ops import linemerge
D = sys.argv[1]; IN = json.load(open(D + '/routes_in.json')); L = pickle.load(open(D + '/lines.pkl', 'rb'))
fix = lambda s: s.encode('latin1', 'ignore').decode('utf8', 'ignore') if 'â' in s or 'Ã' in s or 'Ä' in s else s
parts = lambda g: [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
def tidy(ls, tol=.02, nd=2):
    m = [LineString([p[:2] for p in l]) for l in ls if len(l) > 1]; m = linemerge(m) if len(m) > 1 else m[0]
    out = []
    for g in getattr(m, 'geoms', [m]):
        c = [[round(x, nd), round(y, nd)] for x, y in g.simplify(tol).coords]; c = [p for i, p in enumerate(c) if i == 0 or p != c[i - 1]]
        if len(c) > 1: out.append(c)
    return out
ID = {}
for f in ('gas', 'oil'):
    for p, g in L[f]: ID.setdefault(p['project-id'], (f, p, g))
PIPE = { # route: project numbers of Global Energy Monitor
 'Nord Stream': 'P0753 P0752', 'Yamal–Europe': 'P0769 P0767', 'Ukrainian transit (Brotherhood)': 'P0768 P0761', 'TurkStream': 'P0765 P1368 P2085 P1336', 'Blue Stream': 'P0736', 'Power of Siberia': 'P2352 P2353 P4484',
 'Central Asia–China': 'P1124 P4947', 'Southern Gas Corridor (TANAP and TAP)': 'P0759 P4212 P0763 P0724', 'Baltic Pipe': 'P0684', 'Norwegian North Sea pipelines': 'P0690 P0689 P0712 P0692 P1770', 'Langeled': 'P0704', 'TransMed': 'P6561 P6648 P6649 P6650',
 'Medgaz': 'P2055 P1836 P6647', 'Maghreb–Europe': 'P0453', 'Myanmar–China': 'P4490 P4489', 'Druzhba': 'P0653 P5188 P5324 P5325 P5134 P5133 P5137 P7963 P5323 P5146', 'ESPO': 'P0654 P2023 P6349 P5241', 'Caspian Pipeline Consortium': 'P0646',
 'Baku–Tbilisi–Ceyhan': 'P0644', 'Kirkuk–Ceyhan': 'P0547', 'Saudi East–West (Petroline)': 'P0551', 'Habshan–Fujairah': 'P0553', 'Kazakhstan–China': 'P0648 P5197 P5198', 'Transalpine and IKL': 'P0679 P0670', 'Trans Mountain': 'P0032', 'Keystone': 'P0024 P5136 P5156',
 'Balticconnector': 'P0685', 'Poland–Lithuania link (GIPL)': 'P0695', 'Greece–Bulgaria link (IGB)': 'P0696', 'GreenStream': 'P0439', 'Iran–Turkey gas pipeline': 'P0459', 'Arab Gas Pipeline': 'P0436 P7511 P7540 P0462', 'Dolphin': 'P0437',
 'Sakhalin–Khabarovsk–Vladivostok': 'P0758', 'EastMed': 'P0827', 'Baltic Pipeline System': 'P0651 P2367 P5332 P0652', 'Goreh–Jask': 'P2224', 'Sumed': 'P0530', 'Baku–Supsa': 'P0643', 'Adria pipeline (JANAF)': 'P0663', 'Odesa–Brody': 'P0674',
 'Myanmar–China oil pipeline': 'P1070 P7395', 'Greater Nile': 'P0537', 'Chad–Cameroon': 'P0528', 'Niger–Benin': 'P1328', 'East African Crude Oil Pipeline (EACOP)': 'P0541', 'Iraq Strategic Pipeline': 'P3876 P5244', 'Trans-Alaska': 'P0135', 'Trans-Israel (Eilat–Ashkelon)': 'P0549',
}
PROJ = {'fareast': 'P5521 P5513', 'basra': 'P0544', 'baniyas': 'P7913', 'pos2': 'P0734 P5409', 'transcaspian': 'P0764', 'nmgp': 'P0463'}  # planned lines with a published route
CABLE = {'Red Sea cable bundle': ['seamewe-4', 'seamewe-5', 'asia-africa-europe-1-aae-1', 'europe-india-gateway-eig', 'imewe', 'peace-cable', '2africa'], 'Baltic cables': ['c-lion1', 'bcs-east-west-interlink', 'bcs-east', 'bcs-north-phase-1', 'baltica'],
 'Transatlantic cables': ['marea', 'dunant', 'amitie', 'grace-hopper', 'havfrueaec-2', 'aeconnect-1-aec-1', 'exa-express', 'exa-north-and-south', 'apollo'], 'Taiwan cables': ['apcn-2', 'asia-pacific-gateway-apg', 'new-cross-pacific-ncp-cable-system', 'pacific-light-cable-network-plcn', 'fasterja', 'faster', 'taiwan-strait-express-1-tse-1', 'east-asia-crossing-eacc2c', 'eac-c2c', 'eac-c2c']}
def main():
    out = {'geo': {}, 'src': {}, 'net': [], 'cables': [], 'proj': {}}; miss = []
    for n, ids in PIPE.items():
        ls = [l for i in ids.split() for l in parts(ID[i][2])]; out['geo'][n] = tidy(ls); out['src'][n] = fix(ID[ids.split()[0]][1]['url'])
    cab = json.load(open(D + '/cables.json'))['features']; have = {}
    for f in cab: have.setdefault(f['properties']['id'], []).extend(f['geometry']['coordinates'])
    names = {f['properties']['id']: f['properties']['name'] for f in cab}
    for n, ids in CABLE.items():
        ls = [l for i in ids if i in have for l in have[i]]; print(n, [i for i in ids if i in have], [i for i in ids if i not in have]); out['geo'][n] = tidy(ls, .04)
    for i, ls in have.items(): out['cables'].append([names[i], i, tidy(ls, .06)])
    for n, ids in PROJ.items(): out['proj'][n] = tidy([l for i in ids.split() for l in parts(ID[i][2])], .03)
    a, b = [], []  # TAPI is cut at Herat, where the first section ends
    for l in parts(ID['P0766'][2]):
        for p, q in zip(l, l[1:]): (a if (p[1] + q[1]) / 2 > 34.35 and p[0] < 64 else b).append([p, q])
    out['proj']['tapi1'], out['proj']['tapi2'] = tidy(a), tidy(b)
    # sea lanes: between the rough points along the maritime network
    for r in IN['r']:
        if r['t'] not in ('sea', 'energy'): continue
        c = [[(x + 180) % 360 - 180, y] for x, y in r['c']]; a, b = c[0], c[-1]; keep = VIA.get(r['n'], []); pts = [a, *keep, b]; line = []
        for p, q in zip(pts, pts[1:]):
            s = sr.searoute(p, q, append_orig_dest=False, restrictions=CLOSED.get(r['n'], ['northwest']))['geometry']['coordinates']; line += s if not line else s[1:]
        for k in range(1, len(line)):  # keep one side of the date line
            while line[k][0] - line[k - 1][0] > 180: line[k] = [line[k][0] - 360, line[k][1]]
            while line[k][0] - line[k - 1][0] < -180: line[k] = [line[k][0] + 360, line[k][1]]
        out['geo'][r['n']] = tidy([line], .03)
    # railways: shortest way through the network of Natural Earth
    G = nx.Graph(); key = lambda p: (round(p[0], 2), round(p[1], 2))
    for f in json.load(open(D + '/rail.geojson'))['features']:
        for l in parts(f['geometry']):
            for a, b in zip(l, l[1:]):
                a, b = key(a), key(b)
                if a != b: G.add_edge(a, b, w=math.dist(a, b))
    nodes = list(G.nodes); from shapely.strtree import STRtree; from shapely.geometry import Point; tr = STRtree([Point(n) for n in nodes])
    for i, n in enumerate(nodes):
        if G.degree(n) == 1:
            for j in tr.query(Point(n).buffer(.35)):
                m = nodes[j]; d = math.dist(n, m)
                if m != n and d < .35 and not G.has_edge(n, m): G.add_edge(n, m, w=d * 4)
    near = lambda p: nodes[tr.nearest(Point(p))]
    def rail(c):
        line = []
        for p, q in zip(c, c[1:]):
            a, b = near(p), near(q)
            try:
                s = nx.dijkstra_path(G, a, b, weight='w'); d = sum(math.dist(x, y) for x, y in zip(s, s[1:]))
                if d > math.dist(p, q) * 2.2 + 1.5 or math.dist(a, p) > 1.5 or math.dist(b, q) > 1.5: s = [tuple(p), tuple(q)]
            except nx.NetworkXNoPath: s = [tuple(p), tuple(q)]
            line += s
        return tidy([line], .03)
    for r in IN['r']:
        if r['t'] == 'rail': out['geo'][r['n']] = rail(r['c'])
    for p in IN['p']:
        if p['id'] in ('ml1', 'tazara'): out['proj'][p['id']] = rail(p['c'])
    # the whole network of large pipelines as a background
    for f in ('gas', 'oil'):
        seen = set()
        for p, g in L[f]:
            st = p['status']; ls = tidy(parts(g), .07); n = sum(math.dist(a, b) for l in ls for a, b in zip(l, l[1:])) if ls else 0; land = [x for x in p['all-countries'].split(';') if x.strip()]
            try: cap = float(p['capacity'] or 0)
            except ValueError: cap = 0
            k = (p['name'], str(ls)[:200])
            if st not in ('operating', 'construction', 'mothballed', 'idled') or k in seen or not ls: continue
            if sum(map(len, ls)) <= 3 and n > 4: continue # only a straight line between two ends, not a route
            if len(ls) > 14: continue  # a regional grid, not a trunk line
            if not (n > (11 if p['all-countries'].strip() in ('United States', 'Canada') else 5.5) or len(land) > 1 and n > .8): continue
            seen.add(k); out['net'].append([f, fix(p['name']).replace(' Gas Pipeline', '').replace(' Oil Pipeline', ''), fix(p['unit-name'] or ''), st, round(cap / (1 if f == 'gas' else 1e3)), p['start-year'][:4] if p['start-year'] else '', p['url'].split('/')[-1], ls])
    print({k: (len(v), len(json.dumps(v)) // 1024) for k, v in out.items()}); return out
VIA = {'Asia–Europe via the Cape': [[20, -35.8]], 'Brazil–China route': [[20, -36.5]], 'Transpacific': [], 'Asia–US East Coast via Panama': [[-79.9, 9.4]]}
CLOSED = {'Asia–Europe via the Cape': ['suez', 'northwest'], 'Northern Sea Route': ['suez', 'panama']}
if __name__ == '__main__':
    o = main(); json.dump(o, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'routes.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    for n, l in o['geo'].items(): print(n, len(l), sum(map(len, l)))
