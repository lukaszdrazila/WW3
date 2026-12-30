"""Builds data/towns from past versions of the maps, one per month since March 2022. Run by hand, only when a war is added to MAPS in towns.py.
python scripts/build_towns.py <folder> [war …]   The folder holds <page>.idx.json (day -> [revision, date]) and <revision>.lua."""
import json, os, sys
import towns as T
D, want = sys.argv[1], sys.argv[2:] or list(T.MAPS); DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); os.makedirs(DATA + '/towns', exist_ok=True)
def save(n, o):
    with open(os.path.join(DATA, n), 'w', encoding='utf-8') as f: json.dump(o, f, ensure_ascii=False, separators=(',', ':'))
w = T.world(DATA)
for cid in want:
    m = T.MAPS[cid]; land = T.land_of(cid, m, w); idx = [json.load(open(f'{D}/{t.replace(" ", "_")}.idx.json')) for t in m['pages']]; days = sorted({d for i in idx for d in i if d >= m.get('since', '')}); hist, chg, fr, pts, last = [], [], [], None, None
    for day in days:
        revs = [i.get(day) for i in idx]; text = [open(f'{D}/{r[0]}.lua', encoding='utf-8').read() for r in revs if r and os.path.exists(f'{D}/{r[0]}.lua')]
        if not text: continue
        if revs != last:
            new = T.read(cid, m, text, land)
            if len(new) < 4 or pts and len(new) < len(pts) * .5: print('  skipped', cid, day, len(new)); continue
            pts = T.merge(pts, new, day, chg, cid) if pts else new
        last = revs; when = max(r[1] for r in revs if r) if day == days[-1] else day
        z = T.frame(cid, m, pts, land, day)
        if not fr or z != fr[-1][1]: fr.append([when, z])
        while hist and hist[-1][0] >= when: hist.pop()
        hist.append([when, T.count(pts)])
    T.store(save, cid, m, [r[0] for r in last], max(r[1] for r in last), pts, hist, chg, fr)
    print(cid, 'points', len(pts), 'frames', len(fr), 'changes', len(chg), hist[0], hist[-1], [os.path.getsize(f'{DATA}/towns/{cid}{x}.json') // 1024 for x in ('', '-zones')], flush=True)
