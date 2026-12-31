#!/usr/bin/env python3
"""Odjazdy z całej Polski: rozkłady GTFS miast i kolei → małe pliki według miejsca. Tylko źródła urzędowe lub z podaną otwartą licencją.

  python3 scripts/rozklady.py /tmp/rozklady

  manifest.json            {v, od:'YYYYMMDD' (dzień 0 = wczoraj), dni, zrodla:[{nazwa, licencja, do}]}
  k/<x>_<y>.json           kafel 0,02° x 0,01°: {l:[linie], h:[kierunki], s:[[id, nazwa, lon, lat, rodzaj, [[l, h, maska dni, [minuta, +ile, +ile...]]...]]...]}
rodzaj: 0 tramwaj, 1 metro, 2 kolej, 3 autobus. Śląsk (ZTM GZM) i Kraków mają osobne, dokładniejsze dane z opóźnieniami na żywo: scripts/ztm.py.
"""
import csv, datetime, io, json, math, os, re, sys, urllib.parse, urllib.request, zipfile
from collections import defaultdict
DAYS = 10
WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
START = datetime.date.today() - datetime.timedelta(1)
MDB = 'https://files.mobilitydatabase.org/%s/latest.zip'
MK = 'https://mkuran.pl/gtfs/%s.zip'
CC0 = 'CC0'
# (skrót, nazwa do podpisu, licencja/warunki, adresy po kolei albo funkcja listująca pliki od najnowszego)
FEEDS = [
    ('waw', 'ZTM Warszawa, oprac. Mikołaj Kuranowski, trasy © OpenStreetMap', 'warunki ZTM Warszawa', [MK % 'warsaw', MDB % 'mdb-2092']),
    ('kol', 'PKP PLK S.A., oprac. Mikołaj Kuranowski', 'ponowne wykorzystywanie PKP PLK', [MK % 'polish_trains', MDB % 'mdb-3191']),
    ('poz', 'ZTM Poznań', 'otwarte dane ZTM Poznań', ('https://www.ztm.poznan.pl/otwarte-dane/gtfsfiles/', r'[^"\']*getGTFSFile/?\?file=[^"\']+', MDB % 'mdb-982')),
    ('wro', 'Urząd Miejski Wrocławia', CC0, ('https://open-data.cui.wroclaw.pl/hdb/ft/6/', r'[^"\']*(?:GTFS[^"\']*\.zip|/hdb/(?:pobierz|download|plik)[^"\']*)', MDB % 'mdb-980')),
    ('lod', 'Miasto Łódź', 'otwarte dane Łodzi', ('https://otwarte.miasto.lodz.pl/transport_komunikacja/', r'[^"\']*GTFS[^"\']*\.zip', None)),
    ('gda', 'ZTM w Gdańsku', 'CC BY', ['https://ckan.multimediagdansk.pl/dataset/c24aa637-3619-4dc2-a171-a23eec8f2172/resource/30e783e4-2bec-4a7d-bb22-ee3e3b26ca96/download/gtfsgoogle.zip', MDB % 'mdb-2093']),
    ('gdy', 'ZDiZ Gdynia', 'CC BY', ['https://api.zdiz.gdynia.pl/pt/gtfs.zip', MDB % 'mdb-2094']),
    ('szc', 'ZDiTM Szczecin', CC0, ['https://www.zditm.szczecin.pl/storage/gtfs/gtfs.zip', MDB % 'mdb-981']),
    ('byd', 'ZDMiKP Bydgoszcz, oprac. Mikołaj Kuranowski', CC0, [MK % 'bydgoszcz', MDB % 'mdb-1009']),
    ('lub', 'ZTM Lublin, oprac. Mikołaj Kuranowski', 'mkuran.pl/gtfs', [MK % 'lublin', MDB % 'mdb-1013']),
    ('bia', 'Białostocka Komunikacja Miejska', 'dane BKM', ['https://komunikacja.bialystok.pl/cms/File/download/gtfs/google_transit.zip', MDB % 'mdb-1907']),
    ('tor', 'MZK Toruń, oprac. Mikołaj Kuranowski', CC0, [MK % 'torun', MDB % 'mdb-2089']),
    ('rad', 'MZDiK Radom, oprac. Mikołaj Kuranowski', CC0, [MK % 'radom', MDB % 'mdb-2090']),
    ('rze', 'ZTM Rzeszów', 'otwarte dane MPK Rzeszów', ['https://www.mpkrzeszow.pl/gtfs/latest.zip', MK % 'rzeszow', MDB % 'mdb-3156']),
    ('prz', 'PKS w Rzeszowie S.A.', 'otwarte dane MPK Rzeszów', ['https://www.mpkrzeszow.pl/gtfs-pks/latest.zip', MDB % 'mdb-3180']),
    ('kie', 'ZTM w Kielcach, oprac. Mikołaj Kuranowski', 'mkuran.pl/gtfs', [MK % 'kielce', MDB % 'tld-6064']),
    ('elb', 'ZKM Elbląg, oprac. Mikołaj Kuranowski', CC0, [MK % 'elblag', MDB % 'mdb-2597']),
    ('elk', 'MZK Ełk, oprac. Mikołaj Kuranowski', CC0, [MK % 'elk', MDB % 'mdb-2086']),
    ('wej', 'MZK Wejherowo, oprac. Mikołaj Kuranowski', CC0, [MK % 'wejherowo', MDB % 'mdb-2084']),
    ('swi', 'KA Świnoujście, oprac. Mikołaj Kuranowski', CC0, [MK % 'swinoujscie', MDB % 'mdb-2085']),
    ('wkd', 'WKD, oprac. Mikołaj Kuranowski', CC0, [MK % 'wkd', MDB % 'mdb-2091']),
    ('zyr', 'Żyrardowskie Przewozy Autobusowe', CC0, ['https://github.com/minkowskimaciej/zyrardow/raw/main/zyrardow.zip', MDB % 'mdb-3651']),
    ('kro', 'MKS Krosno', 'dane MKS Krosno', ['https://mks.ekrosno.pl/GTFS-ST/GTFS.zip', MDB % 'mdb-3539']),
    ('ols', 'ZDZiT Olsztyn', 'dane rozkładowe ZDZiT', ('https://www.zdzit.olsztyn.eu/pl/transport-publiczny/dane-rozkladowe', r'[^"\']*GTFS[^"\']*\.zip', MDB % 'mdb-1175')),
    ('mal', 'Koleje Małopolskie, linie dowozowe', 'dane Kolei Małopolskich', ['https://kolejemalopolskie.com.pl/rozklady_jazdy/ald-gtfs.zip', MDB % 'tld-6055']),
]

def get(url, timeout=240):
    req = urllib.request.Request(urllib.parse.quote(url, safe=":/?=&%~+,;@#"), headers={'User-Agent': 'Neonav (nawigacja, github.com/GTAVIGPSMAP/Neonav)'})
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.read()

def archives(where):
    """Kolejne archiwa danego miasta; błąd jednego adresu nie przerywa."""
    if isinstance(where, tuple):
        page, pattern, spare = where; urls = []
        try:
            html = get(page, 60).decode('utf-8', 'replace').replace('&amp;', '&')
            urls = list(dict.fromkeys(urllib.parse.urljoin(page, u) for u in re.findall(r'href=["\'](' + pattern + ')["\']', html)))[:7]
            print('  na stronie:', urls[:4] or re.findall(r'href=["\']([^"\']+)', html)[-25:])
        except Exception as e: print('  strona:', e)
        where, many = urls + ([spare] if spare else []), True
    else: many = False
    for u in where:
        try: z = zipfile.ZipFile(io.BytesIO(get(u)))
        except Exception as e: print('  ', u[:90], e); continue
        yield z
        if not many: return

def rows(z, name):
    full = next((n for n in z.namelist() if n.split('/')[-1] == name), None)
    return csv.DictReader(io.TextIOWrapper(z.open(full), 'utf-8-sig'), skipinitialspace=True) if full else []

def made(z):
    """Kiedy przygotowano archiwum: najnowszy plik w środku."""
    return max(datetime.date(*i.date_time[:3]) for i in z.infolist())

def starts(z):
    d = [day(r['start_date']) for r in rows(z, 'calendar.txt')] or [day(r['date']) for r in rows(z, 'calendar_dates.txt')]
    return min(d) if d else START

def day(s): return datetime.datetime.strptime(s.strip(), '%Y%m%d').date()

def services(z):
    """service_id → maska najbliższych DAYS dni (bit 0 = wczoraj)."""
    m = defaultdict(int); last = START
    for r in rows(z, 'calendar.txt'):
        a, b = day(r['start_date']), day(r['end_date']); last = max(last, b)
        for i in range(DAYS):
            d = START + datetime.timedelta(i)
            if a <= d <= b and r[WEEK[d.weekday()]] == '1': m[r['service_id']] |= 1 << i
    for r in rows(z, 'calendar_dates.txt'):
        d = day(r['date']); i = (d - START).days
        if r['exception_type'] == '1': last = max(last, d)
        if 0 <= i < DAYS: m[r['service_id']] = m[r['service_id']] | 1 << i if r['exception_type'] == '1' else m[r['service_id']] & ~(1 << i)
    return {k: v for k, v in m.items() if v}, last

def kind(t):
    t = int(t or 3)
    return 0 if t == 0 or 900 <= t < 1000 else 1 if t == 1 or 400 <= t < 405 else 2 if t == 2 or 100 <= t < 200 else 3

def add(z, p, free, stops, boards, skip_agency=None):
    """Dokłada kursy tylko na dni, których nie dało wcześniejsze (nowsze) archiwum. Zwraca maskę pokrytych dni i ostatni dzień."""
    serv, last = services(z); serv = {k: v & free for k, v in serv.items() if v & free}
    if not serv: return 0, last
    agency = {r.get('agency_id', ''): r['agency_name'] for r in rows(z, 'agency.txt')}
    routes = {r['route_id']: ((r.get('route_short_name') or r.get('route_long_name') or '?').strip()[:12], kind(r.get('route_type')), r.get('route_long_name') or '')
              for r in rows(z, 'routes.txt') if not (skip_agency and skip_agency in agency.get(r.get('agency_id', ''), ''))}
    trips = {r['trip_id']: (routes[r['route_id']], (r.get('trip_headsign') or '').strip(), serv[r['service_id']]) for r in rows(z, 'trips.txt') if r['service_id'] in serv and r['route_id'] in routes}
    names, parent = {}, {}
    for r in rows(z, 'stops.txt'):
        names[r['stop_id']] = (r.get('stop_name') or '', r.get('stop_lon'), r.get('stop_lat')); parent[r['stop_id']] = r.get('parent_station') or ''
    end = {}
    for r in rows(z, 'stop_times.txt'):
        t = r['trip_id']
        if t in trips and int(r['stop_sequence']) >= end.get(t, (-1,))[0]: end[t] = (int(r['stop_sequence']), r['stop_id'])
    for r in rows(z, 'stop_times.txt'):
        t = trips.get(r['trip_id']); when = r.get('departure_time') or r.get('arrival_time')
        if not t or not when or r.get('pickup_type') == '1' or int(r['stop_sequence']) == end[r['trip_id']][0]: continue
        (line, k, _), head, mask = t; s = r['stop_id']
        if k == 2 and parent.get(s): s = parent[s]                          # dworzec zamiast peronów
        head = head or names.get(end[r['trip_id']][1], ('',))[0] or r.get('stop_headsign') or ''
        h, m = when.split(':')[:2]; key = f'{p}_{s}'
        if key not in stops:
            n, x, y = names.get(s, ('', None, None))
            if not x or not y: continue
            x, y = float(x), float(y)
            if not (14 < x < 24.3 and 48.9 < y < 55): continue
            stops[key] = [n[:60], round(x, 5), round(y, 5), k]
        boards[key][(line, head[:48], mask)].append(int(h) * 60 + int(m))
    done = 0
    for v in serv.values(): done |= v
    return done, last

def write(stops, boards, out):
    tiles = defaultdict(list)
    for key, s in stops.items(): tiles[f'{math.floor(s[1] * 50)}_{math.floor(s[2] * 100)}'].append(key)
    os.makedirs(out + '/k', exist_ok=True); size = big = 0
    for t, keys in tiles.items():
        L, H, S = {}, {}, []
        for key in keys:
            g = []
            for (l, h, mask), mins in sorted(boards[key].items()):
                mins = sorted(set(mins)); g.append([L.setdefault(l, len(L)), H.setdefault(h, len(H)), mask, [mins[0]] + [b - a for a, b in zip(mins, mins[1:])]])
            S.append([key, *stops[key], g])
        n = open(f'{out}/k/{t}.json', 'w', encoding='utf-8').write(json.dumps({'l': list(L), 'h': list(H), 's': S}, ensure_ascii=False, separators=(',', ':'))); size += n; big = max(big, n)
    print(f'przystanków {len(stops)}, kafli {len(tiles)}, razem {size / 1e6:.0f} MB, największy {big / 1000:.0f} kB')

def main(out):
    stops, boards, sources = {}, defaultdict(lambda: defaultdict(list)), []
    for p, name, licence, where in FEEDS:
        print('##', p, name, flush=True); free, before, last = (1 << DAYS) - 1, len(stops), None
        try:
            age = None; packs = list(archives(where))
            # przy kilku archiwach pierwszeństwo ma to, które zaczęło obowiązywać najpóźniej, ale już obowiązuje
            if len(packs) > 1: packs.sort(key=lambda z: (starts(z) <= START + datetime.timedelta(1), starts(z), made(z)), reverse=True)
            for z in packs:
                print('   plik z', made(z), 'od', starts(z), 'wersja', next((r.get('feed_version') for r in rows(z, 'feed_info.txt')), ''))
                got, end = add(z, p, free, stops, boards, 'Koleje Śląskie' if p == 'kol' else None); free &= ~got; last = max(last or end, end) if got else last; age = made(z) if got and not age else age
                print('   dni', bin(got)[2:].zfill(DAYS)[::-1], 'do', end, flush=True)
                if not free: break
        except Exception as e: print('::warning::', p, repr(e)); 
        today = not (free >> 1) & 1
        print('   przystanków', len(stops) - before, 'dziś:', 'tak' if today else 'NIE')
        if len(stops) > before: sources.append({'nazwa': name, 'licencja': licence, 'do': str(last), 'dzis': today, 'z': str(age), 'skrot': p})
    if len(stops) < 20000: raise SystemExit('za mało danych, nie nadpisuję')
    write(stops, boards, out)
    json.dump({'v': 1, 'od': START.strftime('%Y%m%d'), 'dni': DAYS, 'zrodla': sources}, open(out + '/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False)

if __name__ == '__main__': os.makedirs(sys.argv[1], exist_ok=True); main(sys.argv[1])
