"""Builds data/front-history.json, the Ukrainian front since the first day of the full invasion. Run by hand. Needs shapely.
python scripts/build_front_history.py <DeepState folder> <folder of build_towns.py>
From 3 April 2022: archive of DeepStateMap (api/history/<id>/geojson, one YYYY-MM-DD.json per date), every five days in 2022 and every two weeks later.
Before: towns held by Russia in past versions of the Wikipedia map, drawn as areas of the nearest known town, so less exact.
scripts/update.py adds a new entry every two weeks."""
import glob, json, os, sys
import fronts as F, towns as T
DS, WK = sys.argv[1:3]; DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); w = T.world(DATA)
files = sorted(glob.glob(DS + '/20*.json')); PRE = F.before(json.load(open(files[-1]))); RU = w['RUS'].difference(PRE.buffer(.05)); out = []; prev = None
m = dict(pages=['Russo-Ukrainian war'], iso=['UKR'], reach=.32, sides=[('rus', 'Russia', '', r'red|pink'), ('ukr', 'Ukraine', '', r'yellow|blue|ff4|gold')]); idx = json.load(open(WK + '/Russo-Ukrainian_war.idx.json')); land = w['UKR']
for day in sorted(idx):
    f = f'{WK}/{idx[day][0]}.lua'
    if day >= '2022-04-03' or idx[day][0] == prev or not os.path.exists(f): continue
    prev = idx[day][0]; pts = T.read('ukraine', m, [open(f, encoding='utf-8').read()], land); z = dict((k, v) for k, v in T.zones(pts, land, m['reach']))
    e = F.entry(day, F.join(z.get('rus')), F.join(z.get('mix')), F.none, PRE); e['r'] = 1; out.append(e); print(day, idx[day], T.count(pts), e['a'])
for f in files: out.append(F.from_deepstate(json.load(open(f)), os.path.basename(f)[:10], PRE, w['UKR'], RU))
json.dump({'p': F.rings(PRE), 'f': out}, open(DATA + '/front-history.json', 'w'), separators=(',', ':')); print(len(out), os.path.getsize(DATA + '/front-history.json') // 1024, 'kB')
