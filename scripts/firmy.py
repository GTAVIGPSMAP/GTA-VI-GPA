#!/usr/bin/env python3
"""Spis firm i miejsc w Polsce z Overture Maps (motyw places) pocięty tak, żeby telefon szukał po nazwie bez serwera.

  python3 scripts/firmy.py --wersja 2026-12-16.0 --out /tmp/firmy

Wynik:
  manifest.json          {v, wersja, ile}
  i/<dwa znaki>.json     {klucz: liczba wpisów}; klucz = początek słowa, na końcu "_" gdy to całe słowo, "@lon_lat" gdy słowo jest częste i pocięte na kwadraty
  s/<dwa znaki>/<klucz>.json  [[nazwa, lon, lat, ulica, miejscowość, rodzaj]...]
Bierzemy tylko nazwę, adres, położenie i rodzaj. Telefonów, maili i profili nie zapisujemy.
"""
import argparse, json, math, os, re, unicodedata
from collections import defaultdict
MAX = 1200
STOP = set('sp z o oo zoo sa s c i w we na przy ul ulica al do the of and dla od'.split())

def norm(s):
    s = unicodedata.normalize('NFD', s.lower().replace('ł', 'l'))
    return re.sub(r'[^a-z0-9]+', ' ', re.sub(r'[\u0300-\u036f]', '', s)).strip()

def words(name):
    w = [x for x in norm(name).split() if x not in STOP]
    out = [x[:24] for x in w if len(x) > 1]
    if 1 < len(w) <= 4: out.append(''.join(w)[:24])          # „auto komis” znajdzie się też jako „autokomis”
    return list(dict.fromkeys(out))[:9]

def cell(lon, lat): return f'{math.floor(lon)}_{math.floor(lat * 2)}'

def split(rows, items, prefix, out):
    """rows: [(słowo, nr)]; dzieli po kolejnej literze, aż kawałek jest mały."""
    if len(rows) <= MAX and len(prefix) >= 2: out[prefix] = [n for _, n in rows]; return
    groups = defaultdict(list)
    for w, n in rows: groups[w[len(prefix)] if len(w) > len(prefix) else ''].append((w, n))
    for ch, g in groups.items():
        if ch: split(g, items, prefix + ch, out)
        elif len(g) <= MAX: out[prefix + '_'] = [n for _, n in g]
        else:
            cells = defaultdict(list)
            for _, n in g: cells[cell(items[n][1], items[n][2])].append(n)
            for c, l in cells.items(): out[f'{prefix}_@{c}'] = l

def build(items, out_dir, version):
    rows = [(w, n) for n, it in enumerate(items) for w in words(it[0])]
    shards = {}; split(rows, items, '', shards)
    index = defaultdict(dict); total = 0
    for k, l in shards.items():
        l = list(dict.fromkeys(l)); d = f'{out_dir}/s/{k[:2]}'; os.makedirs(d, exist_ok=True)
        with open(f'{d}/{k}.json', 'w', encoding='utf-8') as f: total += f.write(json.dumps([items[n] for n in l], ensure_ascii=False, separators=(',', ':')))
        index[k[:2]][k] = len(l)
    os.makedirs(f'{out_dir}/i', exist_ok=True)
    for k, v in index.items(): json.dump(v, open(f'{out_dir}/i/{k}.json', 'w'), separators=(',', ':'))
    json.dump({'v': 1, 'wersja': version, 'ile': len(items)}, open(f'{out_dir}/manifest.json', 'w'))
    print('wpisów', len(items), 'plików', len(shards), 'MB', round(total / 1e6), 'największy', max(map(len, shards.values())))

def fetch(version):
    import duckdb
    c = duckdb.connect(); c.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'; SET http_retries=8")
    src = f"read_parquet('s3://overturemaps-us-west-2/release/{version}/theme=places/type=place/*')"
    print([r[:2] for r in c.execute(f'DESCRIBE SELECT * FROM {src}').fetchall()])
    c.execute(f"""CREATE TABLE p AS SELECT names.primary AS n, ST_X(geometry) AS x, ST_Y(geometry) AS y, addresses[1].freeform AS a, addresses[1].locality AS t, addresses[1].country AS k,
      coalesce(basic_category, taxonomy.primary, '') AS b, confidence AS q, operating_status AS o FROM {src} WHERE bbox.xmin BETWEEN 14.05 AND 24.2 AND bbox.ymin BETWEEN 48.95 AND 54.9""")
    print('w prostokącie', c.execute('SELECT count(*) FROM p').fetchone(), 'kraje', c.execute('SELECT k,count(*) FROM p GROUP BY 1 ORDER BY 2 DESC LIMIT 8').fetchall())
    print('stan', c.execute('SELECT o,count(*) FROM p GROUP BY 1').fetchall(), 'pewność', c.execute("SELECT round(q,1),count(*) FROM p WHERE k='PL' GROUP BY 1 ORDER BY 1").fetchall())
    print('rodzaje', c.execute("SELECT b,count(*) FROM p WHERE k='PL' GROUP BY 1 ORDER BY 2 DESC LIMIT 170").fetchall())
    return c.execute("""SELECT n,x,y,coalesce(a,''),coalesce(t,''),b FROM p WHERE k='PL' AND n IS NOT NULL AND length(n) BETWEEN 2 AND 100
      AND coalesce(q,1)>=0.3 AND coalesce(o,'open')='open' ORDER BY coalesce(q,0.5) DESC""").fetchall()

def clean(rows):
    out, seen = [], set()
    for n, x, y, a, t, b in rows:
        n = re.sub(r'\s+', ' ', n).strip(); k = norm(n)
        if not k: continue
        near = [(k, round(x * 700) + i, round(y * 1100) + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        if any(s in seen for s in near): continue                          # to samo miejsce z kilku źródeł, ok. 100 m
        seen.add(near[4]); a = re.sub(r'^(ul|ulica)\.?\s+', '', re.sub(r',?\s*\d\d-\d{3}.*$', '', a), flags=re.I).strip(' ,')
        out.append([n, round(x, 5), round(y, 5), '' if norm(a) == norm(t) else a[:60], t[:40], b])
    return out

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--wersja', required=True); p.add_argument('--out', required=True); A = p.parse_args()
    items = clean(fetch(A.wersja)); build(items, A.out, A.wersja)
    for city in ('Gliwice', 'Knurów', 'Zabrze', 'Warszawa'): print(city, sum(i[4] == city for i in items))
