"""Names on the map. 1. corrects old and misspelt names of Natural Earth in data/cities.json and data/geonames.json (scripts/i18n/spelling.json).
2. writes the names of cities, seas and landforms in the other languages from Natural Earth into data/i18n/<language>.json. Czech is not in Natural Earth and is written by hand in scripts/i18n/names.cs.txt.
python scripts/build_names.py FOLDER   (FOLDER holds ne_10m_populated_places, ne_10m_geography_marine_polys and ne_10m_geography_regions_polys as .json)"""
import json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'; J = lambda p: json.load(open(p, encoding='utf-8'))
FIX = J(R + 'scripts/i18n/spelling.json'); L = ['de', 'es', 'fr', 'pt', 'ru', 'zh', 'ja', 'ar', 'hi']
def save(p, d): json.dump(d, open(R + p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for p in ('data/cities.json', 'data/geonames.json'):
    d = J(R + p); new = [[a, b, FIX.get(n, n), *q] for a, b, n, *q in d if FIX.get(n, n)]; print(p, sum(x[2] != y[2] for x, y in zip(d, new)) if len(d) == len(new) else 'changed'); save(p, new)
S = sys.argv[1] + '/'; T = {l: {} for l in L}
def take(p, name):
    q = {k.lower(): v for k, v in p.items()}
    for l in L:
        t = q.get('name_' + l)
        if not t or not name: continue
        t = re.sub(r'\s*[（(].*?[)）]', '', t).strip(); t = t[:1].upper() + t[1:]
        if t and t != name: T[l].setdefault(name, t)
NEW = {'Astana': ['Astana', 'Astaná', 'Astana', 'Astana', 'Астана', '阿斯塔纳', 'アスタナ', 'أستانا', 'अस्ताना'], 'Kyiv': ['Kyjiw', 'Kyiv', 'Kyiv', 'Kiev', 'Киев', '基辅', 'キーウ', 'كييف', 'कीव'], 'Naypyidaw': [None] * 5 + ['内比都', 'ネピドー', 'نايبيداو', 'नेपीडॉ']}  # renamed since
for k, v in NEW.items():
    for l, t in zip(L, v):
        if t: T[l][k] = t
UI = set(J(R + 'scripts/i18n/ui.json')); cit = {}
for x in J(R + 'data/cities.json'): cit.setdefault(x[2], []).append(x)
P = sorted(J(S + 'ne_10m_populated_places.json')['features'], key=lambda f: f['properties'].get('SCALERANK', 9))
for f in P: # the most important city of a name comes first
    p = f['properties']; x, y = f['geometry']['coordinates'][:2]
    for n in {p['NAME'], FIX.get(p['NAME']), p.get('NAMEASCII'), p.get('NAME_EN')} - {None} - UI:
        if any(abs(c[0] - x) < .4 and abs(c[1] - y) < .4 for c in cit.get(n, [])): take(p, n)
geo = {x[2] for x in J(R + 'data/geonames.json')}; back = {v: k for k, v in FIX.items() if v}
for s in ('ne_10m_geography_marine_polys', 'ne_10m_geography_regions_polys'):
    for f in J(S + s + '.json')['features']:
        p = f['properties']; q = {k.lower(): v for k, v in p.items()}; n = q.get('name_en') or q.get('name') or ''; n = n.title() if n.isupper() else n; n = n[:1].upper() + n[1:]; n = FIX.get(n, n)
        if n in geo and n not in UI: take(p, n)
os.makedirs(R + 'data/i18n', exist_ok=True)
for l in L:
    p = f'data/i18n/{l}.json'; d = J(R + p) if os.path.exists(R + p) else {}; n = 0
    for k, v in T[l].items():
        if k not in d: d[k] = v; n += 1
    json.dump(dict(sorted(d.items())), open(R + p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); print(l, len(d), 'texts,', n, 'new names')
