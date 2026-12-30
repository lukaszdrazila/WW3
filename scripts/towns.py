"""Who holds which town in the wars outside Ukraine. Job "towns" of scripts/update.py.

Source: the town-by-town control maps that volunteers keep on Wikipedia (Module:… detailed map, CC BY-SA 4.0).
Writes data/towns/<conflict>.json with the towns, bases and crossings, areas drawn from them, the monthly count since January 2026
and the places that changed hands. A map is read again only when its page has changed. Needs shapely."""
import collections, datetime as dt, json, os, re, time, urllib.parse, zlib
from shapely.geometry import MultiPoint, Point, shape
from shapely.ops import unary_union, voronoi_diagram

API = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&'
ISRAEL = 'Israeli-Palestinian conflict'
# conflict: pages, countries whose towns count, optional box, reach of one town in degrees,
# colours: a government is grey-blue where it fights insurgents. Red and blue stay for sides that belong to the two blocs
# sides (key, name, colour, words that name it in the legend of the page). The colours of the icons change over the years, so they are read from the legend of each version.
MAPS = {
    'yemen': dict(pages=['Yemeni Civil War'], iso=['YEM'], reach=.55, sides=[('gov', 'Government and Saudi-led coalition', '#2f6fd0', r'recognized government|Hadi|Cabinet'), ('hou', 'Houthis', '#c8202f', r'Houthi|Ansarullah'), ('stc', 'Southern separatists (STC)', '#c9a227', r'Southern Transitional'), ('aq', 'Al-Qaeda and Islamic State', '#3b3b45', r'jihadist|ISIL|Islamic State'), ('tri', 'Local tribes', '#8a7a52', r'Tribal')]),
    'sudan': dict(pages=['2023 Sudanese Clashes'], iso=['SDN'], reach=3.2, sides=[('saf', 'Sudanese army', '#2f7d4f', r'Sudanese Armed'), ('rsf', 'Rapid Support Forces (RSF)', '#c98a12', r'Rapid Support'), ('spl', 'SPLM-N, allied with the RSF', '#8a4fa8', r"People's Liberation Movement"), ('slm', 'SLM (al-Nur)', '#4a6fa5', r'Sudan Liberation Movement'), ('ssd', 'South Sudanese army', '#6b7785', r'South Sudan People')]),
    'myanmar': dict(pages=['Myanmar Civil War'], iso=['MMR'], reach=1.4, sides=[('jun', 'Junta and its allies', '#7f93a3', r'State Administration|Republic of the Union|Shanni|Pa-O|Karen National Army'), ('aa', 'Arakan Army', '#1f8a70', r'Arakan Army'), ('wa', 'Wa and Mongla armies', '#b98a2a', r'Wa State|(?<!Myanmar )National Democratic Alliance'), ('pdf', 'People’s Defence Force', '#58a13c', r"National Unity Government|People's Defence"), ('eao', 'Kachin, Karen, Chin, Ta’ang and other ethnic armies', '#3d6fc4', r'Kachin|Chin |Karen National Union|Karenni|Myanmar National Democratic|Ta.ang|Shan State|Mon National|Arakan Liberation|Zomi')]),
    'somalia': dict(pages=['Somali Civil War'], iso=['SOM'], reach=1.6, sides=[('gov', 'Government and allies', '#7f93a3', r'Government'), ('sha', 'Al-Shabaab', '#3b3b45', r'Shabaab'), ('isl', 'Islamic State', '#111111', r'ISIL|Islamic State'), ('sml', 'Somaliland', '#c9a227', r'Somaliland'), ('pun', 'Puntland', '#8a4fa8', r'Puntland'), ('jub', 'Jubaland', '#2f8f63', r'Jubaland'), ('loc', 'Local forces', '#8a7a52', r'local forces')]),
    'libya': dict(pages=['Libyan Civil War'], iso=['LBY'], reach=4.5, sides=[('tri', 'Government in Tripoli', '#2f7d4f', r'Government of National'), ('haf', 'Eastern government and Haftar’s army', '#b0632a', r'Tobruk|House of Representatives|Libyan National Army'), ('loc', 'Local forces', '#8a7a52', r'tribal')]),
    'sahel': dict(pages=['Mali War'], iso=['MLI'], reach=1.9, sides=[('gov', 'Government and Russian Africa Corps', '#7f93a3', r'Malian|Government'), ('jni', 'JNIM (al-Qaeda)', '#3b3b45', r'JNIM|Jama'), ('alf', 'Tuareg rebels (Azawad)', '#2f8f63', r'ALF|FLA|CMA|Azawad|CSP'), ('is', 'Islamic State', '#111111', r'IS.GS|IS.SP|ISGS|Islamic State'), ('pla', 'Pro-government militias', '#c9a227', r'Plateforme')]),
    'car': dict(pages=['Central African Republic Civil War'], iso=['CAF'], reach=1.3, sides=[('gov', 'Government, Russians and UN troops', '#7f93a3', r'Government'), ('upc', 'UPC', '#2f8f63', r'Union for Peace'), ('ant', 'Anti-balaka', '#c9a227', r'Anti-balaka'), ('cpc', 'Other rebels (3R, FPRC, MPC)', '#3d6fc4', r'Liberators|Rassemblement|rassemblement|Popular Front|Patriotic Movement|Reclamation')]),
    'ethiopia': dict(pages=['Ethiopian wars and insurgencies'], iso=['ETH'], reach=1.4, sides=[('gov', 'Federal army and allies', '#7f93a3', r'Ethiopian National'), ('tdf', 'Tigray forces (TPLF)', '#c9a227', r'Tigray Defen'), ('fan', 'Fano, Amhara militias', '#3b3b45', r'Amhara|Fano'), ('eri', 'Eritrean army', '#3d6fc4', r'Eritrean'), ('ola', 'Oromo Liberation Army', '#2f8f63', r'Oromo'), ('ben', 'Gumuz militias', '#8a4fa8', r'Benishangul|Gumuz')]),
    'syria': dict(pages=['Syrian Civil War'], iso=['SYR'], reach=.35, sides=[('gov', 'HTS, since December 2024 the government', '#2f7d4f', r'Salvation Government|transitional government|HTS'), ('ass', 'Assad’s government until December 2024, Russian bases', '#a3552f', r"Syrian Arab Army|Ba.athist|Russian Armed"), ('sna', 'Turkish-backed and southern rebels', '#5fa58b', r'Interim Government|National Army|Southern Operations'), ('sdf', 'Kurdish-led SDF, part of the army since 2026', '#c9a227', r'Rojava|SDF|Autonomous|Deir ez Zor'), ('dru', 'Druze militias', '#8a4fa8', r'Druze'), ('isr', 'Israel', '#2f6fd0', r'Israel'), ('usa', 'United States and allies', '#5b8bd6', r'Revolutionary Commando'), ('isl', 'Islamic State', '#111111', r'ISIL|Islamic State')]),
    'levant': dict(pages=['Lebanese insurgency', 'South Lebanon'], iso=['LBN'], reach=.12, sides=[('hez', 'Hezbollah and allies', '#c8202f', r'Hezbollah'), ('isr', 'Israel', '#2f6fd0', r'Israel'), ('laf', 'Lebanese army', '#2f7d4f', r'Lebanese (?:Government|Armed)'), ('loc', 'Local residents and militias', '#8a7a52', r'locals|Communist|Fatah|Sunni')]),
    'westbank': dict(pages=[ISRAEL], iso=['PSE'], box=(34.85, 31.3, 35.6, 32.6), reach=.1, sides=[('pa', 'Palestinian Authority', '#2f8f63', r'Palestin(?:e|ian)'), ('isr', 'Israel, settlements and army posts', '#2f6fd0', r'Israel')]),
    'gaza': dict(pages=[ISRAEL], iso=['PSE'], box=(34.1, 31.2, 34.6, 31.62), edge=.004, reach=.09, sides=[('ham', 'Hamas', '#2f8f63', r'Hamas'), ('isr', 'Israel', '#2f6fd0', r'Israel'), ('pop', 'Anti-Hamas militias', '#c9a227', r'Popular Forces')]),
}
HAND = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'places.json'), encoding='utf-8'))
# pages without a legend, and names used instead of icons in older versions of the Syrian map
PLAIN = {'red': 'Hezbollah', 'blue': 'Israel', 'purple': 'locals'}
VAR = {'gov': 'red', 'SDF': 'yellow', 'opp': 'lime', 'Trk': 'lime', 'JaN': 'grey', 'RCA': 'teal', 'lcl': 'blue', 'ISIL': 'black'}
COLOURS = '0d0|dark ?red|deeppink|lightgrey|darkslategray|bluish magenta|magenta|bright-green|red|blue|lime|green|yellow|grey|gray|black|orange|purple|teal|cyan|ochre200|coral|bisque|white'
def colours(icon):
    """The colours of an icon, two when a place is contested or shared."""
    icon = icon.replace('Dot green 0d0', 'dot 0d0').replace('Dot green ff4', 'dot 0d0')
    c = [x.lower().replace(' ', '').replace('bright-green', 'lime').replace('gray', 'grey') for x in re.findall(COLOURS, icon, re.I)]
    if not c and 'ff4' in icon: c = ['yellow']
    if not c and 'FIGHTER' in icon: c = ['green']
    return c[:2] if re.search(r'80x80|ctl2|dot red-', icon) else c[:1]
def legend(text, m):
    """colour -> side, read from the legend of this version of the page."""
    k = text.find('caption'); out = {}
    if k < 0 or 'File:' not in text[k:k + 9000]: src = PLAIN.items()
    else:
        t = re.sub(r'<ref.*?</ref>|<!--.*?-->', '', text[k:k + 9000], flags=re.S); src = []
        for icon, words in re.findall(r'\[\[File:([^|\]]*)\|[^\]]*\]\]([^\n]*?)(?=\[\[File:|\n|<br|\Z)', t):
            icon = icon.replace('_', ' ')
            if not re.search(r'dot', icon, re.I) or re.search(r'3x3|4x4', icon): continue
            src += [(c, re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', words)) for c in colours(icon)[:1]]
    for c, words in src:
        hit = [(q.start(), key) for key, _, _, rx in m['sides'] if (q := re.search(rx, words))]
        if hit: out.setdefault(c, min(hit)[1])
    base = dict(out)  # three greens that some pages mix up
    for a, *b in (('0d0', 'lime', 'green'), ('lime', '0d0', 'green'), ('green', '0d0', 'lime')):
        if a not in base: out.update({a: base[c] for c in b[::-1] if c in base})
    return out
SKIP = re.compile(r'gota|overlay|roadmap|\.lua|forest|fire|situation|rotation|BSicon (?!FIGHTER)', re.I)
KIND = [(r'fighter|helicopter', 'a'), (r'abm|military', 'b'), (r'anchor', 'p'), (r'mountain pass', 'x'), (r'peak', 'h'), (r'arc|circle', 's'), (r'nuclear', 'i'), (r'3x3|4x4', 'r')]

def pages(get, titles, when=None):
    """Text and time of the newest revision of each page, or of the last one before a day."""
    out = {}
    if when is None:
        d = json.loads(get(API + 'action=query&prop=revisions&rvprop=ids|timestamp&titles=' + urllib.parse.quote('|'.join(f'Module:{t} detailed map' for t in titles))))
        for p in d['query']['pages']:
            if p.get('revisions'): out[p['title'][7:-13]] = (p['revisions'][0]['revid'], p['revisions'][0]['timestamp'][:10])
        return out
    d = json.loads(get(API + 'action=query&prop=revisions&rvprop=ids|timestamp|content&rvslots=main&rvlimit=1&rvdir=older&rvstart=' + when + 'T00:00:00Z&titles=' + urllib.parse.quote(f'Module:{titles} detailed map')))
    r = (d['query']['pages'][0].get('revisions') or [None])[0]; time.sleep(1.2)
    return (r['slots']['main']['content'], r['timestamp'][:10]) if r else (None, None)

def parse(text, m):
    """[lon, lat, side, kind, name, size]. A second side joined by + means contested or mixed."""
    raw = text; text = re.sub(r'--\[\[.*?\]\]|(?m:^[ \t]*--[^\n]*$)', '', text, flags=re.S); seen = {}; key = legend(raw, m)
    for x in re.findall(r'\{\s*lat\s*=.*?\}', text):
        f = lambda k: (re.search(rf'\b{k}\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([-\d.]+))', x) or [None] * 4)
        val = lambda k: next((v for v in list(f(k).groups() if hasattr(f(k), 'groups') else [])if v), '').strip()
        try: la, lo = float(val('lat')), float(val('long'))
        except ValueError: continue
        icon = val('mark').replace('_', ' '); var = re.search(r'mark\s*=\s*m\.(\w+)', x)
        if var:
            q = [VAR[z] for z in var[1].split('_') if z in VAR]; icon = ('80x80-' if len(q) > 1 else 'dot ') + '-'.join(q) + (' peak' if 'hill' in var[1] else ' abm' if 'base' in var[1] else '') if q else ''
        if not icon or SKIP.search(icon): continue
        if m.get('box') and not (m['box'][0] < lo < m['box'][2] and m['box'][1] < la < m['box'][3]): continue
        who = list(dict.fromkeys(key[c] for c in colours(icon) if c in key))
        if not who: continue
        name = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', val('label')); name = re.sub(r"<[^>]*>|'''?|&nbsp;", ' ', name).strip() or re.sub(r'#.*', '', val('link'))
        kind = next((k for rx, k in KIND if re.search(rx, icon, re.I)), 't')
        try: size = float(val('marksize') or 6)
        except ValueError: size = 6
        k = (round(lo, 3), round(la, 3), kind)
        if k not in seen or seen[k][5] < size: seen[k] = [round(lo, 4), round(la, 4), '+'.join(who[:2]), kind, name[:48], size]
    return list(seen.values())

def inside(pts, land, edge=.03):
    g = land.buffer(edge); from shapely.prepared import prep; g = prep(g)
    return [p for p in pts if g.contains(Point(p[0], p[1]))]

def zones(pts, land, reach):
    """Every point of land belongs to the nearest known town, as long as one is within reach."""
    use = [p for p in pts if p[3] not in 'sx']
    if len(use) < 4 or not reach: return []
    sites = {}
    for p in use: sites.setdefault((p[0], p[1]), p[2])
    near = unary_union([Point(c).buffer(reach, 12) for c in sites]).intersection(land); by = collections.defaultdict(list)
    from shapely.strtree import STRtree
    cells = list(voronoi_diagram(MultiPoint(list(sites)), envelope=land.envelope.buffer(2)).geoms); tree = STRtree(cells)
    for c, who in sites.items():
        for i in tree.query(Point(c)):
            if cells[i].contains(Point(c)): by['mix' if '+' in who else who].append(cells[i]); break
    out = []
    for who, l in by.items():
        g = unary_union(l).buffer(1e-6).intersection(near)
        g = g.buffer(-reach * .02).buffer(reach * .02).simplify(reach * .02)
        if not g.is_empty: out.append([who, [[[[round(x, 3), round(y, 3)] for x, y in r.coords] for r in [q.exterior, *q.interiors]] for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > reach ** 2 * .02]])
    return out

count = lambda pts: dict(collections.Counter('mix' if '+' in p[2] else p[2] for p in pts if p[3] not in 'shrx'))
GAZA = None
def frame(cid, m, pts, land, day):
    """Areas on one day. In Gaza the lines of the ceasefire say more than the towns."""
    global GAZA
    if cid == 'gaza' and day >= '2025-10-10':
        GAZA = GAZA or json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gaza_lines.json')))
        return [['isr', GAZA['israel']], ['ham', GAZA['west1']]] if day < '2026-03-08' else [['isr', GAZA['israel']], ['mix', GAZA['between']], ['ham', GAZA['west2']]]
    return zones(pts, land, m['reach'])
near = lambda p: (round(p[0], 2), round(p[1], 2), p[3])
SAME = {'somalia': {'gov', 'pun', 'jub', 'loc'}, 'syria': {'gov', 'sna'}, 'myanmar': {'eao', 'pdf'}, 'car': {'cpc', 'upc'}, 'sudan': {'rsf', 'spl'}}  # allies that a map shows in one colour at first and in two later
def merge(old, new, day, chg, cid=''):
    """Carries the past holders of each place over to the new list and notes the changes."""
    a = {near(p): p for p in old}
    for p in new:
        q = a.get(near(p)); past = q[6] if q and len(q) > 6 else []
        if q and q[2] != p[2]:
            past = past + [[day, q[2]]]
            if p[4] and p[3] in 'tabpi' and not ({q[2], p[2]} <= SAME.get(cid, set())): chg.append([day, p[4], q[2], p[2], p[0], p[1], p[5]])
        if past: p.append(past)
    return new
def tops(chg):  # the newest changes first, larger places first within a day
    return sorted(chg, key=lambda c: (c[0], c[6]), reverse=True)[:160]
def read(cid, m, texts, land):
    pts, seen = [], set()
    for s in texts:
        for p in inside(parse(s, m), land, m.get('edge', .03)):
            if near(p) not in seen: seen.add(near(p)); pts.append(p)
    return sorted(pts, key=lambda p: -p[5])
def world(data):
    return {f['properties']['id']: shape(f['geometry']).buffer(0) for f in json.load(open(os.path.join(data, 'world.json'), encoding='utf-8'))['features']}
def land_of(cid, m, w):
    if cid == 'gaza': return shape({'type': 'MultiPolygon', 'coordinates': json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gaza_lines.json')))['strip']})
    g = unary_union([w[i] for i in m['iso'] if i in w])
    if m.get('box'): from shapely.geometry import box; g = g.intersection(box(*m['box']))
    return g
def store(save, cid, m, rev, edited, pts, hist, chg, frames):
    save(f'towns/{cid}.json', {'rev': rev, 'edited': edited, 'src': [f'https://en.wikipedia.org/wiki/Module:{t.replace(" ", "_")}_detailed_map' for t in m['pages']], 'sides': [x[:3] for x in m['sides']], 'pts': [p[:6] + ([p[6]] if len(p) > 6 else []) for p in pts], 'hist': hist, 'chg': tops(chg)})
    save(f'towns/{cid}-zones.json', frames)
    save('towns/index.json', index())

def by_hand(save, data):
    """Wars without a map on Wikipedia: dated reports about single towns in scripts/places.json. Drawn again whenever that file changes."""
    w = None
    for cid, m in HAND.items():
        rev = [zlib.crc32(json.dumps(m, sort_keys=True).encode())]; path = os.path.join(data, 'towns', cid + '.json')
        if os.path.exists(path) and json.load(open(path, encoding='utf-8'))['rev'] == rev: continue
        w = w or world(data); land = land_of(cid, m, w); at = lambda h, d: ([m.get('first', m['sides'][0][0])] + [k for x, k in h if x <= d])[-1]
        days, y, mo = [m['start']], int(m['start'][:4]), int(m['start'][5:7])
        while (d := f'{y + mo // 12}-{mo % 12 + 1:02d}-01') <= m['edited']: days.append(d); y, mo = y + mo // 12, mo % 12 + 1
        days = sorted({*days, *(x for p in m['pts'] for x, _ in p[4])}); hist, fr, chg, pts = [], [], [], []
        for d in days:
            pts = [[p[1], p[2], at(p[4], d), 't', p[0], float(p[3])] for p in m['pts']]; z = zones(pts, land, m['reach'])
            if not fr or z != fr[-1][1]: fr.append([d, z])
            hist.append([d, count(pts)])
        for p, q in zip(m['pts'], pts):
            h = [[m['start'], at([], '')]] + p[4]; past = [[h[i + 1][0], h[i][1]] for i in range(len(h) - 1)]
            chg += [[h[i + 1][0], p[0], h[i][1], h[i + 1][1], p[1], p[2], float(p[3])] for i in range(len(h) - 1)]
            if past: q.append(past)
        save(f'towns/{cid}.json', {'rev': rev, 'edited': m['edited'], 'src': m['src'], 'note': m.get('note', ''), 'sides': m['sides'], 'pts': sorted(pts, key=lambda p: -p[5]), 'hist': hist, 'chg': tops(chg)})
        save(f'towns/{cid}-zones.json', fr); save('towns/index.json', index())
index = lambda: {c: x['iso'] for c, x in {**MAPS, **HAND}.items()}

def towns(get, save, data, today):
    """The daily job: only maps that have changed since the last run."""
    by_hand(save, data); w = None; head = pages(get, sorted({t for m in MAPS.values() for t in m['pages']})); texts = {}
    for cid, m in MAPS.items():
        path = os.path.join(data, 'towns', cid + '.json')
        if not os.path.exists(path): continue
        old = json.load(open(path, encoding='utf-8')); rev = [head[t][0] for t in m['pages'] if t in head]
        if len(rev) < len(m['pages']) or old['rev'] == rev: continue
        w = w or world(data); land = land_of(cid, m, w); day = max(head[t][1] for t in m['pages'])
        for t in m['pages']:
            if t not in texts: texts[t] = pages(get, t, (dt.date.fromisoformat(today) + dt.timedelta(1)).isoformat())[0]
        pts = read(cid, m, [texts[t] for t in m['pages'] if texts[t]], land)
        if len(pts) < max(4, len(old['pts']) * .6): print('  towns', cid, 'looks broken, kept as it was'); continue
        chg = [list(c) for c in old['chg']]; pts = merge(old['pts'], pts, day, chg, cid)
        # one entry a month, the last one is always the newest state
        hist = [h for h in old['hist'] if h[0] < day]; hist = hist[:-1] if len(hist) > 1 and hist[-1][0][:7] == hist[-2][0][:7] == day[:7] else hist; hist.append([day, count(pts)])
        fr = json.load(open(os.path.join(data, 'towns', cid + '-zones.json'), encoding='utf-8')); z = frame(cid, m, pts, land, day)
        if z != fr[-1][1]: fr = [f for f in fr if f[0] < day]; fr = fr[:-1] if len(fr) > 1 and fr[-1][0][:7] == fr[-2][0][:7] == day[:7] else fr; fr.append([day, z])
        store(save, cid, m, rev, day, pts, hist, chg, fr)
