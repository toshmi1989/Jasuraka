#!/usr/bin/env python3
"""Build data/geo.json (simplified, public-domain Natural Earth 10m boundaries) for the situation map.
Usage: geo_build.py <dir-with ne_10m_admin_1_states_provinces.geojson ne_10m_admin_0_countries.json ne_10m_lakes.json ne_10m_rivers_lake_centerlines.json>
Natural Earth is public domain: https://www.naturalearthdata.com/about/terms-of-use/"""
import json, math, os, sys

src = sys.argv[1]
BB = (55.0, 36.2, 74.2, 46.3)  # lon0, lat0, lon1, lat1 (kept slightly larger than the view)
ld = lambda n: json.load(open(os.path.join(src, n)))

def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop(); ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy; m, mi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = math.hypot(px - ax, py - ay) if L == 0 else abs(dy * px - dx * py + bx * ay - by * ax) / math.sqrt(L)
            if d > m: m, mi = d, i
        if m > tol: keep[mi] = True; st += [(a, mi), (mi, b)]
    return [p for p, k in zip(pts, keep) if k]

def rings(g):
    if g['type'] == 'Polygon': return [g['coordinates'][0]]
    if g['type'] == 'MultiPolygon': return [p[0] for p in g['coordinates']]
    return []
def lines(g):
    if g['type'] == 'LineString': return [g['coordinates']]
    if g['type'] == 'MultiLineString': return g['coordinates']
    return []
def inbb(pts): return any(BB[0] <= x <= BB[2] and BB[1] <= y <= BB[3] for x, y in pts)
def rnd(pts): return [[round(x, 3), round(y, 3)] for x, y in pts]
def area(r): return abs(sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))) / 2

NAMES = {  # NE name -> (id, ru, uz, pop_k approx. 2023, capital lon, lat)
 'Karakalpakstan': ('QR', 'Республика Каракалпакстан', 'Қорақалпоғистон Республикаси', 2100),
 'Khorezm': ('XO', 'Хорезмская область', 'Хоразм вилояти', 1950),
 'Navoi': ('NW', 'Навоийская область', 'Навоий вилояти', 1050),
 'Bukhoro': ('BU', 'Бухарская область', 'Бухоро вилояти', 2050),
 'Samarkand': ('SA', 'Самаркандская область', 'Самарқанд вилояти', 4100),
 'Kashkadarya': ('QA', 'Кашкадарьинская область', 'Қашқадарё вилояти', 3500),
 'Surkhandarya': ('SU', 'Сурхандарьинская область', 'Сурхондарё вилояти', 2650),
 'Jizzakh': ('JI', 'Джизакская область', 'Жиззах вилояти', 1450),
 'Sirdaryo': ('SI', 'Сырдарьинская область', 'Сирдарё вилояти', 900),
 'Tashkent': ('TO', 'Ташкентская область', 'Тошкент вилояти', 2950),
 'Namangan': ('NG', 'Наманганская область', 'Наманган вилояти', 2800),
 'Ferghana': ('FA', 'Ферганская область', 'Фарғона вилояти', 4000),
 'Andijon': ('AN', 'Андижанская область', 'Андижон вилояти', 3350),
}
regions = []
for f in ld('ne_10m_admin_1_states_provinces.geojson')['features']:
    p = f['properties']
    if p.get('admin') != 'Uzbekistan': continue
    rs = rings(f['geometry']); name = p['name']
    if name == 'Tashkent' and sum(area(r) for r in rs) < 0.1: rid, ru, uz, pop = 'TK', 'г. Ташкент', 'Тошкент шаҳри', 2950
    else: rid, ru, uz, pop = NAMES[name]
    regions.append({'id': rid, 'en': name if rid != 'TK' else 'Tashkent city', 'ru': ru, 'uz': uz, 'pop': pop, 'rings': [rnd(dp(r, 0.008)) for r in rs if area(r) > 0.0004]})
assert len(regions) == 14, len(regions)

nb = {}
for f in ld('ne_10m_admin_0_countries.json')['features']:
    n = f['properties']['NAME']
    if n in ('Kazakhstan', 'Kyrgyzstan', 'Tajikistan', 'Turkmenistan', 'Afghanistan', 'China', 'Iran'):
        nb[n] = [rnd(dp(r, 0.02)) for r in rings(f['geometry']) if inbb(r) and area(r) > 0.05]
lakes = []
for f in ld('ne_10m_lakes.json')['features']:
    for r in rings(f['geometry']):
        if inbb(r) and area(r) > 0.004 and 55 < sum(x for x, _ in r) / len(r) < 74 and 36 < sum(y for _, y in r) / len(r) < 46 and 'Balkhash' not in str(f['properties'].get('name')):
            lakes.append({'n': f['properties'].get('name') or '', 'r': rnd(dp(r, 0.006))})
rivers = []
for f in ld('ne_10m_rivers_lake_centerlines.json')['features']:
    n = f['properties'].get('name') or ''
    if not any(k in n for k in ('Amu', 'Syr', 'Zarafshon', 'Panj', 'Naryn', 'Kashka', 'Surkhan', 'Chirchiq')): continue
    for l in lines(f['geometry']):
        if inbb(l): rivers.append({'n': n.replace('  ', ' '), 'l': rnd(dp(l, 0.008))})
cities = [  # approximate coordinates of regional centres
 ('Ташкент', 'Тошкент', 69.24, 41.30, 1), ('Самарканд', 'Самарқанд', 66.96, 39.65, 1), ('Бухара', 'Бухоро', 64.42, 39.77, 1), ('Наманган', 'Наманган', 71.67, 41.00, 1),
 ('Андижан', 'Андижон', 72.34, 40.78, 1), ('Фергана', 'Фарғона', 71.78, 40.38, 1), ('Нукус', 'Нукус', 59.61, 42.46, 1), ('Ургенч', 'Урганч', 60.63, 41.55, 1),
 ('Термез', 'Термиз', 67.28, 37.22, 1), ('Навои', 'Навоий', 65.38, 40.08, 1), ('Карши', 'Қарши', 65.79, 38.86, 1), ('Джизак', 'Жиззах', 67.84, 40.12, 1), ('Гулистан', 'Гулистон', 68.78, 40.49, 1)]
out = {'bbox': [55.8, 37.0, 73.4, 45.7], 'regions': regions, 'neighbors': nb, 'lakes': lakes, 'rivers': rivers, 'cities': cities}
json.dump(out, open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'geo.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('regions', len(regions), 'neighbors', {k: len(v) for k, v in nb.items()}, 'lakes', len(lakes), 'rivers', len(rivers))
