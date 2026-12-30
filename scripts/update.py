#!/usr/bin/env python3
"""Refreshes the automatic data of the atlas. Run by .github/workflows/update.yml.

  front   data/front.json          DeepStateMap: occupied area, attack directions, units
  events  data/events/YYYY-MM.json structured events from Wikipedia's Current events portal
  feed    data/feed.json           headlines with links from public RSS feeds
  pulse   data/pulse.json          reports per crisis in the last 28 days and in the five periods before
  markets data/markets.json        prices of prediction markets listed in scripts/markets.json (Polymarket, public API)
  towns   data/towns/<war>.json    who holds which town in other wars (Wikipedia, scripts/towns.py, needs shapely)
  calendar data/calendar.json      last and next national election of every country (Wikipedia, once a day)

Each source is independent: when one fails, its last good file stays in place.
Curated files (countries, pacts, elections, scenarios...) are never touched here.
"""
import datetime as dt, html, json, math, os, re, sys, time, urllib.error, urllib.request, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
UA = {'User-Agent': 'WW3-map/2.0 (https://github.com/lukaszdrazila/WW3)'}
now = lambda: dt.datetime.now(dt.timezone.utc)

def get(url, timeout=60):
    for t in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
        except urllib.error.HTTPError as e:  # Wikipedia asks to wait when several pages are read in a row
            if e.code != 429 or t == 3: raise
            time.sleep(min(70, int(e.headers.get('Retry-After') or 0) or 20 * (t + 1)))

def save(name, obj):
    path = os.path.join(DATA, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(path + '.tmp', path)
    print('saved', name, os.path.getsize(path) // 1024, 'kB')

# ---------------------------------------------------------------- front line
def simplify(pts, tol):
    """Douglas-Peucker without recursion."""
    if len(pts) < 5: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    # a ring starts and ends in the same point, so split it at the farthest one
    far = max(range(len(pts)), key=lambda i: (pts[i][0]-pts[0][0])**2 + (pts[i][1]-pts[0][1])**2)
    keep[far] = True
    stack = [(0, far), (far, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2: continue
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy)
        best, bi = 0, a
        for i in range(a + 1, b):
            x, y = pts[i]
            d = abs(dy*x - dx*y + x2*y1 - y2*x1) / L if L else math.hypot(x-x1, y-y1)
            if d > best: best, bi = d, i
        if best > tol:
            keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

def ring(r, tol, nd):
    p = simplify([[q[0], q[1]] for q in r], tol)
    p = [[round(x, nd), round(y, nd)] for x, y in p]
    return p if len(p) >= 4 else None

EXTRA = {'transnistria': 'Transnistria', 'tskhinvali': 'South Ossetia', 'abkhazia': 'Abkhazia'}

def front_from(fc, tol=0.0012, nd=4, full=True):
    out = {'occupied': [], 'pre2022': [], 'contested': [], 'other': [], 'arrows': [], 'units': [], 'airfields': []}
    flat = [(g, f['properties']) for f in fc['features'] for g in (f['geometry'].get('geometries') or [f['geometry']])]
    for g, p in flat:
        name = p.get('name') or ''
        if g['type'] == 'Polygon':
            fill = (p.get('fill') or '').lower(); key = None
            if fill == '#a52714': key = 'occupied'
            elif fill == '#880e4f' or 'crimea' in name.lower() or 'ordlo' in name.lower(): key = 'pre2022'
            elif fill in ('#bcaaa4', '#bdbdbd'): key = 'contested'
            rings = [x for x in (ring(r, tol, nd) for r in g['coordinates']) if x]
            if not rings: continue
            if key: out[key].append(rings)
            elif full:
                for k, label in EXTRA.items():
                    if k in name.lower(): out['other'].append({'name': label, 'c': rings})
        elif g['type'] == 'Point' and full:
            lon, lat = round(g['coordinates'][0], 4), round(g['coordinates'][1], 4)
            ic = re.search(r'icon=([\w-]+)', p.get('description') or ''); ic = ic.group(1) if ic else ''
            parts = [re.sub(r'\s+', ' ', x).strip() for x in name.split('///')]
            en = next((x for x in parts[1:] if x and not x.startswith('geoJSON')), parts[0])
            if ic.startswith('arrow_'): out['arrows'].append([lon, lat, int(ic[6:]) * 22.5 % 360])
            elif ic in ('enemy', 'headquarter'): out['units'].append([lon, lat, 'hq' if ic == 'headquarter' else 'unit', en[:90]])
            elif ic == 'airport': out['airfields'].append([lon, lat, re.split(r'\.|\(', en)[0].strip()[:60]])
    return out

def front():
    d = json.loads(get('https://deepstatemap.live/api/history/last'))
    out = front_from(d['map'])
    if len(out['occupied']) < 3: raise ValueError('front looks empty, keeping the old file')
    out['id'] = d['id']
    out['updated'] = dt.datetime.fromtimestamp(d['id'], dt.timezone.utc).isoformat()
    out['changes'] = changes(json.loads(get('https://deepstatemap.live/api/history/public')))
    save('front.json', out)
    try: front_step(d['map'], out['updated'][:10])
    except Exception as e: print('history not extended', repr(e)[:160])

def front_step(fc, day):
    """Every two weeks the state of the day joins data/front-history.json."""
    path = os.path.join(DATA, 'front-history.json'); h = json.load(open(path, encoding='utf-8'))
    if (dt.date.fromisoformat(day) - dt.date.fromisoformat(h['f'][-1]['d'])).days < 13: return
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fronts as F, towns as T
    w = T.world(DATA); pre = F.before(fc); e = F.from_deepstate(fc, day, pre, w['UKR'], w['RUS'].difference(pre.buffer(.05)))
    if abs(e['a'] / h['f'][-1]['a'] - 1) > .1: raise ValueError('the area jumped by more than a tenth')
    h['f'].append(e); save('front-history.json', h)

def changes(hist, n=40):
    res = []
    for h in reversed(hist):
        t = h.get('descriptionEn') or ''
        m = re.search(r'#\d+(?:\.\d+)?/(-?\d+\.\d+)/(-?\d+\.\d+)', t)
        t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', t))).strip()
        if not t: continue
        res.append({'t': dt.datetime.fromtimestamp(h['id'], dt.timezone.utc).isoformat(), 'x': t[:220],
                    'c': [round(float(m.group(2)), 4), round(float(m.group(1)), 4)] if m else None})
        if len(res) >= n: break
    return res

# ---------------------------------------------------------------- places
GAZ = None
def gaz():
    global GAZ
    if GAZ is None: GAZ = json.load(open(os.path.join(ROOT, 'scripts', 'gazetteer.json'), encoding='utf-8'))
    return GAZ
fold = lambda s: re.sub(r'\s+', ' ', s.replace('’', "'")).strip().lower()

def place_from_names(names):
    """Most specific place among the given names: special spots, cities, regions, then countries."""
    g = gaz()
    for layer in ('special', 'city', 'region', 'country'):
        for n in names:
            v = g[layer].get(fold(n))
            if v: return v
    return None

def place_from_text(text):
    g = gaz(); words = re.findall(r"[A-ZÀ-Ž][\w'’.-]*(?:\s+(?:of|al|el|de|the)?\s*[A-ZÀ-Ž][\w'’.-]*){0,3}", text)
    cand = []
    for w in words:
        w = re.sub(r"['’]s\b", '', w).rstrip('.'); toks = w.split()
        for L in range(len(toks), 0, -1):
            for i in range(len(toks) - L + 1): cand.append(' '.join(toks[i:i+L]))
    cand += [adj for a, adj in ADJ.items() if re.search(r'\b' + a + r'\b', text)]
    cand = [c for c in cand if c not in ('Federal', 'General', 'Central')]
    big = [c for c in cand if fold(c) in g['city'] and g['city'][fold(c)][3] <= 6]
    return next((g['special'][fold(c)] for c in cand if fold(c) in g['special']), None) \
        or (g['city'][fold(big[0])] if big else None) \
        or next((g['region'][fold(c)] for c in cand if fold(c) in g['region'] and len(c) > 4), None) \
        or next(iter(sorted((g['country'][fold(c)] for c in cand if fold(c) in g['country']), key=lambda v: v[4] == 'USA')), None)

ADJ = {'Russian': 'Russia', 'Ukrainian': 'Ukraine', 'Iranian': 'Iran', 'Israeli': 'Israel', 'Chinese': 'China', 'Houthis?': 'Yemen',
       'Taiwanese': 'Taiwan', 'Cuban': 'Cuba', 'Saudi': 'Saudi Arabia', 'Syrian': 'Syria', 'Sudanese': 'Sudan', 'Pakistani': 'Pakistan',
       'Indian': 'India', 'Polish': 'Poland', 'Finnish': 'Finland', 'German': 'Germany', 'French': 'France', 'Turkish': 'Turkey',
       'Japanese': 'Japan', 'North Korean': 'North Korea', 'South Korean': 'South Korea', 'Venezuelan': 'Venezuela', 'Hezbollah': 'Lebanon', 'Nigerian': 'Nigeria', 'Ethiopian': 'Ethiopia', 'Egyptian': 'Egypt', 'Iraqi': 'Iraq', 'Afghan': 'Afghanistan',
       'Kremlin': 'Russia', 'Putin': 'Russia', 'Zelensky\\w?': 'Ukraine', 'Hamas': 'Gaza', 'British': 'United Kingdom', 'Philippine': 'Philippines', 'Serbian': 'Serbia',
       'Hungarian': 'Hungary', 'Romanian': 'Romania', 'Lithuanian': 'Lithuania', 'Latvian': 'Latvia', 'Estonian': 'Estonia', 'Brazilian': 'Brazil', 'Colombian': 'Colombia'}

# ---------------------------------------------------------------- events
NUM = {w: i for i, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split())}
NRE = r'(\d[\d,]*|' + '|'.join(NUM) + r')'
def num(s): s = s.lower(); return NUM[s] if s in NUM else int(s.replace(',', ''))
# Running totals and years are not the toll of one event
TOTAL = re.compile(r"death toll|total (?:number|of|death)|since (?:the|\w+ \d|\d|january|february|march|april|may|june|july|august|september|october|november|december)|(?:rise|rises|risen|rose|reach\w*|surpass\w*|exceed\w*|climb\w*|increas\w*) to|update\w* the (?:toll|losses|casualt)|(?:have|has) been killed (?:since|in|during|by|under)|over the (?:past|last|course)|(?:past|last|within) (?:\w+ )?(?:weeks|months|years)|(?:week|month|year)-long|(?:week|month) operation|killed or (?:injured|wounded)|every day|per day|defen[cs]e for children|so far|overall|in the first \w+ days|between (?:january|february|march|april|may|june|july|august|september|october|november|december)|in (?:two|three|four|five|six|seven|eight|nine|ten|\d+) (?:days|weeks|months)|during (?:january|february|march|april|may|june|july|august|september|october|november|december)|\bin 20\d\d\b|(?:last|this) (?:month|year)|since \w+ began|we.ve killed", re.I)
def casualties(t):
    q = r'(?:at least |over |more than |around |nearly |about |up to )?'
    k = re.search(r'\bkill(?:s|ed|ing)?\s+' + q + NRE + r'\b(?! others? (?:injur|wound))', t, re.I) or \
        re.search(r'\b' + NRE + r'\s+(?:[\w\-,\']+\s+){0,6}?(?:is|are|were|was)?\s*killed', t, re.I)
    w = re.search(r'\b(?:wound|injur)(?:s|ed|ing)\s+' + q + NRE + r'\b', t, re.I) or \
        re.search(r'\b' + NRE + r'\s+(?:others?|more|people|additional)?\s*(?:[\w\-]+\s+){0,2}?(?:is|are|were|was)?\s*(?:injured|wounded)', t, re.I)
    val = lambda m: 0 if not m or re.fullmatch(r'(?:19|20)\d\d,?', m.group(1)) else num(m.group(1))
    k, w = val(k), val(w)
    if k > 999 or k > 40 and TOTAL.search(t): k = 0  # nothing above a thousand is the toll of one day in these reports
    if w > 2999 or w > 40 and TOTAL.search(t): w = 0
    return k, w
# A figure or claim that rests on one side of a war or on media run or paid by a state: shown as unverified
PARTY = re.compile(r"health ministry|ministry of health|civil defen[cs]e|hamas|houthi|hezbollah|al[- ]masirah|media office|(?:military|army|forces|idf|irgc|junta|rsf|ministry of defen[cs]e|defen[cs]e ministry|general staff|taliban|rebels|insurgents|militants) (?:say|says|said|claim|claims|claimed|report|reports|reported|announce|announces|announced)|state media|state television|\bclaim(?:s|ed|ing)?\b(?! responsib)|alleg\w+|accus\w+|says? (?:that )?(?:it|they|its \w+) (?:has |have )?killed|(?:troops|army|soldiers|armed forces|military|air force|air ?strikes?)\b.{0,90}\bkill\w*\b.{0,50}(?:militants|insurgents|terrorists|suspected|gunmen|rebels|bandits)", re.I)
STATE = re.compile(r"al jazeera|aje\.|aljazeera|al arabiya|al[- ]mayadeen|al[- ]manar|al[- ]masirah|trt|anadolu|\baa\b|aa\.com\.tr|xinhua|news\.cn|cgtn|global times|china daily|people.s daily|tass|\brt\b|rt\.com|ria novosti|sputnik|izvestia|press ?tv|irna|tasnim|fars|mehr news|isna|telesur|prensa latina|granma|kcna|\bsana\b|wafa|palestine chronicle|saba|quds|the new arab|middle east eye|middle east monitor|antara|spa\.gov|wam\b|ukrinform", re.I)

GAZA = {'Gaza', 'Gaza Strip', 'Gaza City', 'Khan Younis', 'Rafah', 'Jabalia', 'Deir al-Balah', 'Beit Hanoun', 'Beit Lahia'}  # tolls from here go back to offices run by Hamas, whoever prints them
def kind(t, sec):
    if sec == 'diplomacy' or sec == 'politics': return sec
    if re.search(r'tanker|vessel|\bships?\b|naval|seafarer|warship|blockade', t, re.I): return 'naval'
    if re.search(r'missile|drone|air ?strike|airstrikes|shelling|warplane|bombard', t, re.I): return 'strike'
    if re.search(r'captur|clash|offensive|advance|seiz|recaptur|fighting|incursion|ambush', t, re.I): return 'ground'
    if re.search(r'kill|attack|explo|bomb|shoot|shot|gunm|injur|wound|assassin|strike', t, re.I): return 'attack'
    return 'other'

RED = r'(?:Russian?s?|Russia|Houthis?|Iran(?:ian)?s?|Hezbollah|IRGC|Revolutionary Guard|North Korean?|Chinese|Belarusian)'
BLUE = r"(?:Ukrain(?:e|ian)s?|Israel(?:i)?s?|United States|U\.S\.|US|Saudi(?: Arabian?)?|NATO|Finnish|Polish)"
def actor(t):
    if re.search(r'accus|blame|alleg|unidentified|unknown', t, re.I): return ''
    act = r"(?:'s|’s)?(?:\s+[\w\-]+){0,3}\s+(?:missiles?|drones?|air ?strikes?|strikes?|attacks?|shelling|forces|troops|warplanes?|launch|artillery|navy|military)"
    r, b = re.search(RED + act, t), re.search(BLUE + act, t)
    if r and (not b or r.start() < b.start()): return 'red'
    return 'blue' if b else ''

SKIP = re.compile(r'gang rape|mass shooting|school shooting|Bangladesh political violence|execution|prison riot', re.I)
MONTHS = 'January February March April May June July August September October November December'.split()

def parse_events(page, year, month):
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(page, 'html.parser'); out = []
    for box in soup.select('.current-events-main'):
        day = re.search(r'\b(\d{1,2})\b', (box.get('aria-label') or box.get_text(' ', strip=True)[:60]).replace(str(year), ''))
        c = box.select_one('.current-events-content')
        if not day or not c: continue
        date = f'{year}-{month:02d}-{int(day.group(1)):02d}'; sec = None
        for el in c.find_all(['p', 'li']):
            if el.name == 'p':
                h = el.get_text(' ', strip=True).lower()
                sec = 'conflict' if h.startswith('armed') else 'diplomacy' if h.startswith('international') else 'politics' if h.startswith('politics') else None if h else sec
                continue
            if not sec or el.find('ul'): continue
            par, topics, tnames = el.find_parent('li'), [], []
            while par is not None:
                for a in par.find_all('a', recursive=False):
                    topics.insert(0, a.get_text(' ', strip=True)); tnames.append(a.get('title') or '')
                par = par.find_parent('li')
            text = re.sub(r'\s+([,.;])', r'\1', el.get_text(' ', strip=True)); topic = topics[-1] if topics else ''
            if SKIP.search(topic) or SKIP.search(text[:90]): continue
            ext = el.select('a.external')
            if not ext: continue
            if sec == 'politics' and not re.search(r'elect|president|prime minister|coup|parliament|impeach|resign', text, re.I): continue
            names = [a.get_text(' ', strip=True) for a in el.find_all('a') if 'external' not in (a.get('class') or [])]
            pl = place_from_names(names) or place_from_names([re.sub(r'(strikes?|war|conflict|campaign|crisis|insurgency)\b.*', '', x).strip() for x in topics]) or place_from_text(re.sub(r'\([^)]*\)', '', text) + ' ' + topic)
            if not pl: continue
            k, w = casualties(text) if sec == 'conflict' else (0, 0)
            out.append([date, kind(text, sec), pl[0], pl[1], pl[2], pl[4] if len(pl) > 4 else '', topic, k, w,
                        actor(text) if sec == 'conflict' else '', (src := ext[0].get_text(' ', strip=True).strip('() ')), ext[0]['href']])
            if (k or w) and (pl[2] in GAZA and not re.search(r'israeli (?:soldiers?|civilians?|hostages?)|idf soldiers?|united nations|\bUN\b', text, re.I) or PARTY.search(text) or STATE.search(src) or STATE.search(ext[0]['href'][:60])): out[-1].append(1)
    seen, res = set(), []
    for e in out:
        key = (e[0], e[11], e[4])
        if key not in seen: seen.add(key); res.append(e)
    return res

def events(when=None):
    t = when or now()
    months = {(t.year, t.month)}; prev = t.replace(day=1) - dt.timedelta(days=1)
    if t.day <= 4: months.add((prev.year, prev.month))
    for y, m in sorted(months):
        page = get(f'https://en.wikipedia.org/wiki/Portal:Current_events/{MONTHS[m-1]}_{y}').decode()
        ev = parse_events(page, y, m)
        if ev or t.day > 2: save(f'events/{y}-{m:02d}.json', ev)
    index()

def index():
    d = os.path.join(DATA, 'events')
    save('events/index.json', sorted(f[:-5] for f in os.listdir(d) if re.match(r'\d{4}-\d\d\.json', f)))

# ---------------------------------------------------------------- headlines
FEEDS = [('BBC', 'https://feeds.bbci.co.uk/news/world/rss.xml'), ('Sky News', 'https://feeds.skynews.com/feeds/rss/world.xml'), ('CBS News', 'https://www.cbsnews.com/latest/rss/world'), ('Long War Journal', 'https://www.longwarjournal.org/feed'),
         ('Focus Taiwan', 'https://feeds.feedburner.com/rsscna/engnews'), ('The Irrawaddy', 'https://www.irrawaddy.com/feed'), ('InSight Crime', 'https://insightcrime.org/feed/'), ('Crisis Group', 'https://www.crisisgroup.org/rss'),
         ('Guardian', 'https://www.theguardian.com/world/rss'), ('France 24', 'https://www.france24.com/en/rss'),
         ('DW', 'https://rss.dw.com/rdf/rss-en-world'), ('Kyiv Independent', 'https://kyivindependent.com/news-archive/rss/'),
         ('USNI News', 'https://news.usni.org/feed'), ('Defense News', 'https://www.defensenews.com/arc/outboundfeeds/rss/?outputType=xml'),
         ('Breaking Defense', 'https://breakingdefense.com/feed/'), ('Yonhap', 'https://en.yna.co.kr/RSS/nk.xml')]
HOT = re.compile(r"\b(war|insurgen\w+|jihadists?|rebels?|cartels?|gangs?|militants?|missiles?|drones?|strikes?|airstrikes?|attack\w*|troops|military|nuclear|nato|army|navy|naval|blockade|invasion|ceasefire|truce|"
                 r"sanctions?|defen[cs]e|houthis?|hezbollah|hamas|kremlin|putin|zelensk\w+|hormuz|taiwan|pyongyang|election|coup|security council|"
                 r"weapons?|warships?|tankers?|carrier|fighter|pla|offensive|front ?line|troop|bomb\w*)\b", re.I)

NOISE = re.compile(r'jetski|storm|plane crash|shark|football|cricket|movie|celebrit|school shooting|temple shooting|stabbing', re.I)

def feed():
    items, ok = [], []
    for name, url in FEEDS:
        try: root = ET.fromstring(get(url, 25))
        except Exception as e: print('  feed failed', name, str(e)[:80]); continue
        n = 0
        for it in root.iter():
            if not it.tag.endswith('item'): continue
            v = {c.tag.split('}')[-1]: (c.text or '').strip() for c in it}
            title, link, when = html.unescape(v.get('title', '')), v.get('link', ''), v.get('pubDate') or v.get('date')
            if not title or not link.startswith('http') or not HOT.search(title) or NOISE.search(title): continue
            try: t = parsedate_to_datetime(when)
            except Exception:
                try: t = dt.datetime.fromisoformat(when.replace('Z', '+00:00'))
                except Exception: continue
            if t.tzinfo is None: t = t.replace(tzinfo=dt.timezone.utc)
            pl = place_from_text(title)
            items.append({'t': t.astimezone(dt.timezone.utc).isoformat(timespec='minutes'), 'x': title[:180], 's': name, 'u': link,
                          'c': pl[:2] if pl else None, 'p': pl[2] if pl else '', 'i': pl[4] if pl and len(pl) > 4 else ''})
            n += 1
        ok.append(name); print('  ', name, n)
    if not ok: raise ValueError('no feed answered')
    path = os.path.join(DATA, 'feed.json')
    old = json.load(open(path, encoding='utf-8'))['items'] if os.path.exists(path) else []
    limit = (now() - dt.timedelta(days=5)).isoformat(); merged = {}
    for x in items + old:
        if limit < x['t'] <= (now() + dt.timedelta(hours=1)).isoformat(): merged.setdefault(x['u'], x)
    save('feed.json', {'updated': now().isoformat(timespec='minutes'), 'sources': ok,
                       'items': sorted(merged.values(), key=lambda x: x['t'], reverse=True)[:260]})

# ---------------------------------------------------------------- prediction markets
def markets():
    import gzip, time
    path = os.path.join(DATA, 'markets.json'); old = json.load(open(path, encoding='utf-8'))['m'] if os.path.exists(path) else {}
    out, today, ok = {}, now().date().isoformat(), 0
    for w in json.load(open(os.path.join(ROOT, 'scripts', 'markets.json'), encoding='utf-8')):
        keep = old.get(w['id'], {}); hist = keep.get('h', []) if keep.get('q') == w['q'] else []
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://gamma-api.polymarket.com/events/keyset?slug=' + w['slug'], headers={**UA, 'Accept': 'application/json', 'Accept-Encoding': 'gzip'}), timeout=40).read()
            ev = json.loads(gzip.decompress(r) if r[:2] == b'\x1f\x8b' else r)['events'][0]
            m = next(x for x in ev['markets'] if (x.get('groupItemTitle') or '') == w['item'] or not w['item'])
            p = float(json.loads(m['outcomePrices'])[0]); p = round(1 - p if w.get('inv') else p, 3)
            hist = [h for h in hist if h[0] != today] + [[today, p]]
            out[w['id']] = {'q': w['q'], 'p': p, 'vol': round(float(m.get('volume') or 0)), 'closed': bool(m.get('closed')), 'u': 'https://polymarket.com/event/' + w['slug'], 't': now().isoformat(timespec='minutes'), 'h': hist[-400:]}; ok += 1
        except Exception as e:
            print('  ', w['id'], repr(e)[:120])
            if keep: out[w['id']] = keep
        time.sleep(.4)
    if not ok: raise ValueError('no market could be read')
    save('markets.json', {'updated': now().isoformat(timespec='minutes'), 'm': out})

# ---------------------------------------------------------------- how much is going on in each crisis: reports in the last 28 days and in the five periods before
PULSE = {
    'hormuz': (('IRN', 'OMN', 'QAT', 'ARE', 'KWT', 'BHR'), r'Iran|Hormuz'), 'yemen': (('YEM', 'SAU'), r'Houthi|Yemen|Red Sea'), 'cuba': (('CUB',), r'Cuba'), 'taiwan': (('TWN',), r'Taiwan'),
    'georgia': (('GEO',), r'Ossetia|Abkhaz'), 'korea': (('PRK',), r'Korea'), 'kashmir': ((), r'Kashmir|India.*Pakistan|Pakistan.*India'), 'baltic': (None, r'Russia|NATO|sabotage|drone|hybrid'),
    'levant': (('LBN', 'SYR', 'ISR'), r'Hezbollah|Lebanon'), 'horn': (('SDN', 'ETH', 'ERI'), r'Sudan|Ethiopia|Eritrea'), 'scs': (('PHL',), r'South China Sea|Scarborough|Spratly'), 'afpak': (('AFG',), r'Afghan|Taliban'),
    'congo': (('COD', 'RWA', 'BDI'), r'M23|Kivu'), 'sahel': (('MLI', 'BFA', 'NER'), r'Sahel|JNIM'), 'balkans': (('BIH', 'KOS', 'SRB'), r'Srpska|Kosovo'), 'moldova': (('MDA',), r'Transnistria|Moldova')}
EU_EAST = ('EST', 'LVA', 'LTU', 'FIN', 'POL', 'SWE', 'DNK', 'DEU', 'ROU')
def pulse():
    today = now().date(); ev = []
    for i in range(7):
        y, m = divmod(today.year * 12 + today.month - 1 - i, 12); path = os.path.join(DATA, 'events', f'{y}-{m + 1:02d}.json')
        if os.path.exists(path): ev += json.load(open(path, encoding='utf-8'))
    c = {}
    for k, (isos, rx) in PULSE.items():
        hit = lambda e: (e[5] in EU_EAST and re.search(rx, e[6] or '', re.I)) if isos is None else (e[5] in isos or re.search(rx, e[6] or ''))
        days = [(today - dt.date.fromisoformat(e[0])).days for e in ev if hit(e)]; c[k] = [sum(28 * i <= d < 28 * (i + 1) for d in days) for i in range(6)]
    save('pulse.json', {'updated': today.isoformat(), 'c': c})

# ---------------------------------------------------------------- election calendar
CAL = 'https://en.wikipedia.org/wiki/List_of_next_general_elections'
ALIAS = {'Cape Verde': 'CPV', 'Democratic Republic of the Congo': 'COD', 'Republic of the Congo': 'COG', 'Ivory Coast': 'CIV', 'Sahrawi Arab Democratic Republic': 'ESH',
         'Sao Tome and Principe': 'STP', 'Somaliland': 'SLD', 'Abkhazia': 'ABK', 'South Ossetia': 'SOS', 'Czech Republic': 'CZE', 'Transnistria': 'PMR', 'Vatican City': 'VAT'}
MON = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
def cal_date(cell):
    """[sortable date, link]. A date without a day keeps the form YYYY-MM."""
    if cell is None: return None
    t = cell.get_text(' ', strip=True); m = re.search(r'(?:(\d{1,2}) )?([A-Z][a-z]{2})[a-z]* (\d{4})', t); a = cell.find('a', href=re.compile(r'wiki/.*lection'))
    if m and m[2] in MON: d = f'{m[3]}-{MON[m[2]]:02d}' + (f'-{int(m[1]):02d}' if m[1] else '')
    elif re.search(r'\b(20\d\d)\b', t): d = re.search(r'\b(20\d\d)\b', t)[1]
    else: return None
    page = a['href'].split('/wiki/')[-1] if a and 'redlink' not in a['href'] else ''
    return [d, page] if page else [d]
def calendar():
    from bs4 import BeautifulSoup
    path = os.path.join(DATA, 'calendar.json')
    if os.path.exists(path) and json.load(open(path, encoding='utf-8'))['updated'] == now().date().isoformat() and '--force' not in sys.argv: return print('already updated today')
    names = {v['n']: k for k, v in json.load(open(os.path.join(DATA, 'countries.json'), encoding='utf-8')).items()} | ALIAS
    soup = BeautifulSoup(get(CAL), 'html.parser'); out = {}
    for x in soup.select('sup.reference,style'): x.decompose()
    for t in soup.select('table.wikitable'):
        if 'Legislative election' not in t.get_text(' ')[:200]: continue
        for r in t.select('tr')[2:]:
            cells = []
            for c in r.find_all(['th', 'td']): cells += [c] + [None] * (int(c.get('colspan') or 1) - 1)
            iso = names.get(cells[0].get_text(' ', strip=True)) if len(cells) >= 9 else None
            if not iso: print('  skipped', cells[0].get_text(' ', strip=True)[:40]); continue
            txt = lambda c: re.sub(r'\s+([,.;)])', r'\1', re.sub(r'\(\s+', '(', c.get_text(' ', strip=True))) if c else ''
            e = {}
            for k, i in (('l', 1), ('p', 4)):
                term = txt(cells[i]); last, nxt = cal_date(cells[i + 1]), cal_date(cells[i + 2])
                if last or nxt: e[k] = {'term': term if re.match(r'\d', term) else '', 'last': last, 'next': nxt}
            if txt(cells[7]): e['note'] = txt(cells[7])[:120]
            if txt(cells[8]): e['gov'] = txt(cells[8])[:120]
            out[iso] = e
    if len(out) < 150: raise ValueError(f'only {len(out)} countries parsed')
    save('calendar.json', {'updated': now().date().isoformat(), 'src': CAL, 'c': out})

def towns():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import towns as t; t.towns(get, save, DATA, now().date().isoformat())

if __name__ == '__main__':
    jobs = {'front': front, 'events': events, 'feed': feed, 'calendar': calendar, 'markets': markets, 'pulse': pulse, 'towns': towns}; failed = 0; want = [a for a in sys.argv[1:] if a in jobs] or list(jobs)
    for j in want:
        try: print('==', j); jobs[j]()
        except Exception as e: failed += 1; print('FAILED', j, repr(e)[:200])
    sys.exit(1 if failed == len(want) else 0)
