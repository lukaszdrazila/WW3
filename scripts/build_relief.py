#!/usr/bin/env python3
"""One-off: bakes the physical base map from open elevation data (AWS Terrain Tiles, terrarium zoom 5).
Usage: build_relief.py <folder with x_y.png tiles>
  tiles/base/{z}/{x}/{y}.webp    sea depth and land height, opaque
  tiles/relief/{z}/{x}/{y}.webp  hill shading of land only, transparent"""
import json, os, sys, math
import numpy as np
from PIL import Image, ImageDraw
src = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N = 8192
Image.MAX_IMAGE_PIXELS = None
def rows(y0, y1):  # elevation of the pixel rows y0..y1, read tile by tile
    out = np.zeros((y1 - y0, N), np.float32)
    for y in range(max(0, y0)//256, (min(N, y1) - 1)//256 + 1):
        for x in range(32):
            a = np.asarray(Image.open(f'{src}/{x}_{y}.png').convert('RGB'), np.float32); e = a[..., 0]*256 + a[..., 1] + a[..., 2]/256 - 32768
            t0, t1 = max(y0, y*256), min(y1, y*256 + 256); out[t0-y0:t1-y0, x*256:(x+1)*256] = e[t0-y*256:t1-y*256]
    if y0 < 0: out[:-y0] = out[-y0]
    if y1 > N: out[N-y0:] = out[N-y0-1]
    return out
merc = lambda c: ((c[0]+180)/360*N, (1 - math.log(math.tan(math.pi/4 + math.radians(max(-85.05, min(85.05, c[1])))/2))/math.pi)/2*N)
mask = Image.new('L', (N, N), 0); d = ImageDraw.Draw(mask)
for f in json.load(open(ROOT + '/data/world.json'))['features']:
    g = f['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        d.polygon([merc(c) for c in poly[0]], fill=255)
        for h in poly[1:]: d.polygon([merc(c) for c in h], fill=0)
LAT = np.degrees(2*np.arctan(np.exp(math.pi*(1 - 2*(np.arange(N)+.5)/N))) - math.pi/2)
def shade(gx, gy, res, k):
    dx, dy = gx/res*k, gy/res*k; n = np.sqrt(dx*dx + dy*dy + 1); a, h = math.radians(315), math.radians(45)
    lx, ly, lz = math.sin(a)*math.cos(h), -math.cos(a)*math.cos(h), math.sin(h)
    return np.clip((-dx*lx - dy*ly + lz)/n, 0, 1)
def ramp(v, stops):
    xs = [s[0] for s in stops]; cs = np.array([[int(s[1][i:i+2], 16) for i in (1, 3, 5)] for s in stops], np.float32)
    return np.stack([np.interp(v, xs, cs[:, i]).astype(np.float32) for i in range(3)], -1)
SEA = [(-10000, '#04121f'), (-7000, '#071b2c'), (-5500, '#0b2538'), (-4000, '#113247'), (-2500, '#184158'), (-1000, '#22546d'), (-200, '#2f6b85'), (-60, '#3b7d97'), (0, '#4c91a9')]
LAND = [(-400, '#5f8f6a'), (0, '#7d9d72'), (200, '#a0ae7e'), (500, '#c2bb8c'), (1000, '#c2a679'), (2000, '#a68264'), (3500, '#94796a'), (5000, '#d8d3cf'), (7000, '#ffffff')]
flat = math.sin(math.radians(45)); base = Image.new('RGB', (N, N)); rel = Image.new('LA', (N, N)); STEP = 512
for y0 in range(0, N, STEP):
    e = rows(y0 - 1, y0 + STEP + 1); gy, gx = np.gradient(e); e, gx, gy = e[1:-1], gx[1:-1], gy[1:-1]; lat = LAT[y0:y0+STEP]
    res = (40075016.7/N*np.cos(np.radians(lat)))[:, None].astype(np.float32); land = np.asarray(mask.crop((0, y0, N, y0 + STEP))) > 0
    hs, hl = shade(gx, gy, res, 9), shade(gx, gy, res, 11)
    sea = ramp(np.minimum(e, -1), SEA)*(1 + (hs - flat)*.75)[..., None]
    lnd = ramp(e, LAND); lnd[((lat < -60) | (lat > 84))] = (232, 238, 240); lon = np.arange(N)/N*360 - 180; lnd[(e > 1100) & ((lat > 61) & (lat < 82))[:, None] & ((lon > -66) & (lon < -22))[None, :]] = (226, 234, 238); lnd *= (1 + (hl - flat)*.8)[..., None]
    base.paste(Image.fromarray(np.clip(np.where(land[..., None], lnd, sea), 0, 255).astype(np.uint8)), (0, y0))
    k = hl - flat; al = np.where(k < 0, np.clip(-k*1.15, 0, .62), np.clip(k*1.1, 0, .4))*land
    rel.paste(Image.fromarray(np.dstack([np.where(k < 0, 0, 255), al*255]).astype(np.uint8), 'LA'), (0, y0))
def cut(im, name, zmax, q):
    n = tot = 0
    for z in range(zmax + 1):
        s = im.resize((1024 << z,)*2, Image.LANCZOS) if (1024 << z) != N else im
        for x in range(1 << z):
            os.makedirs(f'{ROOT}/tiles/{name}/{z}/{x}', exist_ok=True)
            for y in range(1 << z):
                p = f'{ROOT}/tiles/{name}/{z}/{x}/{y}.webp'; s.crop((x*1024, y*1024, (x+1)*1024, (y+1)*1024)).convert('RGB' if name == 'base' else 'RGBA').save(p, quality=q, method=5, alpha_quality=35); n += 1; tot += os.path.getsize(p)
    print(name, n, 'tiles', tot//1024, 'kB')
cut(base, 'base', 3, 74); cut(rel, 'relief', 3 if '--fine' in sys.argv else 2, 60)
base.resize((1400, 1400)).crop((0, 200, 1400, 1100)).save('/tmp/base.png')
