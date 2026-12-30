"""Areas of the Ukrainian front for data/front-history.json, shared by update.py and build_front_history.py. Needs shapely."""
import numpy as np, shapely
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union
none = Polygon()
km2 = lambda g: shapely.transform(g, lambda c: np.column_stack([c[:, 0] * 111.195 * np.cos(np.radians(c[:, 1])), c[:, 1] * 111.195])).area if not g.is_empty else 0
def polys(fc):
    for f in fc['features']:
        for g in f['geometry'].get('geometries') or [f['geometry']]:
            if g['type'] == 'Polygon':
                s = shape({'type': 'Polygon', 'coordinates': [[q[:2] for q in r] for r in g['coordinates']]}).buffer(0)
                if not s.is_empty: yield s, (f['properties'].get('fill') or '').lower(), (f['properties'].get('name') or '').lower()
def rings(g, tol=.006, nd=3, least=3):
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or km2(p) < least: continue
        p = p.simplify(tol); r = [[[round(x, nd), round(y, nd)] for x, y in q.coords] for q in [p.exterior, *[i for i in p.interiors if i.length > .06]]]; out.append([q for q in r if len(q) > 3])
    return out
join = lambda l: unary_union([shape({'type': 'Polygon', 'coordinates': c}).buffer(0) for c in l]) if l else none
before = lambda fc: unary_union([s for s, c, n in polys(fc) if c == '#880e4f' and 'transn' not in n and 'придністров' not in n])
def entry(day, occ, con, ukr, pre):
    occ = occ.difference(pre).buffer(0); con = con.difference(occ).difference(pre).buffer(0)
    e = {'d': day, 'a': round(km2(occ)), 'b': round(km2(pre)), 'o': rings(occ), 'k': rings(con, .01, 2, 12)}
    if km2(ukr) > 25: e['u'] = rings(ukr); e['ua'] = round(km2(ukr))
    return e
def from_deepstate(fc, day, pre, ukraine, russia):
    area = unary_union([ukraine, pre]).buffer(.02); P = list(polys(fc))
    occ = unary_union([s for s, c, n in P if c == '#a52714']).intersection(area); con = unary_union([s for s, c, n in P if c in ('#bcaaa4', '#bdbdbd')]).intersection(area)
    # land in Russia held by Ukraine: the incursion into the Kursk and Belgorod regions
    ukr = unary_union([s for s, c, n in P if c in ('#01579b', '#0288d1', '#0f9d58') and s.area and s.intersection(russia).area / s.area > .6]) if '2024-08' <= day < '2025-06' or day >= '2027' else none
    return entry(day, occ, con, ukr, pre)
