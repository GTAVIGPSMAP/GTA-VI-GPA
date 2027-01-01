"""Przerabia rozkłady GTFS na małe pliki JSON, które telefon może pobrać.
Każdy region ma osobny katalog, więc telefon pobiera tylko ten, w którym jesteś.
Użycie: python3 ztm.py katalog_wyjsciowy [katalog_z_siecią plik_pamięci]
Sieć (gałąź polska-tory) pozwala ułożyć przebiegi na prawdziwych ulicach i torach, patrz trasy.py."""
import csv, datetime, gzip, io, json, os, re, sys, urllib.request, zipfile, zlib

import trasy

GZM = 'https://github.com/TransportGZM-GTFS-mirror/TransportGZM-GTFS-extended-ver/releases/latest/download/TransportGZM-GTFS.zip'
KRK = 'https://gtfs.ztp.krakow.pl/GTFS_KRK_%s.zip'
# (przedrostek, nazwa, adresy do wypróbowania po kolei)
REGIONS = {
    'slask': [('g', 'ZTM GZM', [GZM]),
              ('k', 'Koleje Śląskie', ['https://koleje-ks.pl/gtfs/2026-2027.zip', 'https://koleje-ks.pl/gtfs/2025-2026.zip'])],
    'malopolska': [('a', 'Kraków autobusy', [KRK % 'A']), ('t', 'Kraków tramwaje', [KRK % 'T']),
                   ('m', 'Kraków Mobilis', [KRK % 'M'])],
}
# rodzaj pojazdu z vehicles_ext (GZM): klasa taboru -> model w transit3d.js
TRAM = {'105HF': 'h', '105Na': 'h', '105N': 'h', '2x105HF': 'hh', 'E1': 'h', 'PT-8': 'h', 'N': 'h'}


def vehicle_codes(z):
    codes = {}
    for r in rows(z, 'vehicles_ext.txt'):
        short, long_name = r['vehicle_short_name'].strip(), r['vehicle_long_name']
        metres = re.search(r'ok\.? ?(\d+) metr|około (\d+) metr', long_name)
        if 'trolejbus' in long_name:
            code = 'r12'
        elif metres:
            m = int(metres.group(1) or metres.group(2))
            code = 'b8' if m < 10 else 'b11' if m < 12 else 'b12' if m < 15 else 'b18'
            if code == 'b12' and short.endswith(' e'):
                code = 'e12'
        else:
            code = TRAM.get(short, 't')
        codes[r['vehicle_class_id']] = code
    return {r['trip_id']: codes[r['vehicle_class_id']] for r in rows(z, 'trips_ext.txt') if r.get('vehicle_class_id') in codes}


SHARDS = 512  # przebiegi kursów dzielimy na pliki, telefon pobiera tylko potrzebny
DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
TODAY = datetime.date.today()


def download(prefix, urls):
    local = os.environ.get('GTFS_' + prefix.upper())  # do testów bez sieci
    if local:
        return zipfile.ZipFile(local)
    error = None
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Neonav'})
            with urllib.request.urlopen(req, timeout=180) as r:
                return zipfile.ZipFile(io.BytesIO(r.read()))
        except Exception as e:
            error = f'{url}: {e}'
    raise RuntimeError(error)


def rows(z, name):
    if name not in z.namelist():
        return []
    return csv.DictReader(io.TextIOWrapper(z.open(name), 'utf-8-sig'), skipinitialspace=True)


def thin(line, tolerance=0.00007):
    """Usuwa punkty, które odchylają linię o mniej niż kilka metrów."""
    if len(line) < 3:
        return line
    keep, todo = {0, len(line) - 1}, [(0, len(line) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = line[a], line[b]
        dx, dy = bx - ax, by - ay
        length = dx * dx + dy * dy
        worst, at = 0, None
        for i in range(a + 1, b):
            x, y = line[i]
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / length)) if length else 0
            off = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2
            if off > worst:
                worst, at = off, i
        if worst > tolerance ** 2:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [line[i] for i in sorted(keep)]


def add_feed(z, p, out):
    day = lambda s: datetime.datetime.strptime(s, '%Y%m%d').date()
    services = {}
    for r in rows(z, 'calendar.txt'):
        d = max(day(r['start_date']), TODAY - datetime.timedelta(1))
        while d <= min(day(r['end_date']), TODAY + datetime.timedelta(20)):
            if r[DAYS[d.weekday()]] == '1':
                services.setdefault(d, set()).add(r['service_id'])
            d += datetime.timedelta(1)
    for r in rows(z, 'calendar_dates.txt'):
        d = day(r['date'])
        if TODAY - datetime.timedelta(1) <= d <= TODAY + datetime.timedelta(20):
            s = services.setdefault(d, set())
            s.add(r['service_id']) if r['exception_type'] == '1' else s.discard(r['service_id'])
    for d, s in services.items():
        out['days'].setdefault(d.strftime('%Y%m%d'), []).extend(f'{p}_{x}' for x in sorted(s))
    used = set().union(*services.values()) if services else set()

    lines = {r['route_id']: (r.get('route_short_name') or r.get('route_long_name') or '?', r.get('route_long_name') or '')
             for r in rows(z, 'routes.txt')}
    mode_of = {r['route_id']: {'0': 't', '2': 'k'}.get(r.get('route_type'), 't' if p == 't' else 'k' if p == 'k' else 'd') for r in rows(z, 'routes.txt')}
    service, shape_of, mode = {}, {}, {}
    vehicle = vehicle_codes(z)
    for r in rows(z, 'trips.txt'):
        if r['service_id'] not in used:
            continue  # kurs nie jedzie w najbliższych tygodniach
        line, long_name = lines.get(r['route_id'], ('?', ''))
        head = r.get('trip_headsign') or long_name
        if head not in out['head_ids']:
            out['head_ids'][head] = len(out['heads'])
            out['heads'].append(head)
        # kursy o tym samym kształcie trasy trafiają do jednego pliku
        shape = f"{p}_{r['shape_id']}" if r.get('shape_id') else ''
        shard = zlib.crc32((shape or f"{p}_{r['route_id']}").encode()) % SHARDS
        out['trips'][f"{p}_{r['trip_id']}"] = [line, out['head_ids'][head], shard] + ([vehicle[r['trip_id']]] if r['trip_id'] in vehicle else [])
        shape_of[r['trip_id']] = shape
        mode[shape] = mode_of.get(r['route_id'], 'd')
        service[r['trip_id']] = f"{p}_{r['service_id']}"

    last = {}
    for r in rows(z, 'stop_times.txt'):
        seq = int(r['stop_sequence'])
        if seq > last.get(r['trip_id'], -1):
            last[r['trip_id']] = seq
    served, path = set(), {}
    for r in rows(z, 'stop_times.txt'):
        trip, seq = r['trip_id'], int(r['stop_sequence'])
        when = r['departure_time'] or r.get('arrival_time')
        if trip not in service or not when:
            continue  # kurs spoza terminu
        h, m = when.split(':')[:2]
        stop = f"{p}_{r['stop_id']}"
        path.setdefault(trip, []).append((seq, stop, int(h) * 60 + int(m)))
        if r.get('pickup_type') == '1' or seq == last[trip]:
            continue  # przystanek końcowy albo bez wsiadania
        served.add(stop)
        out['board'].setdefault(stop, []).append([int(h) * 60 + int(m), service[trip], f'{p}_{trip}', seq])
    used_stops = {s for visits in path.values() for _, s, _ in visits}
    coords = {}
    for r in rows(z, 'stops.txt'):
        stop = f"{p}_{r['stop_id']}"
        if stop in used_stops:
            coords[stop] = [round(float(r['stop_lon']), 5), round(float(r['stop_lat']), 5), r['stop_name']]
        if stop in served:
            out['stops'].append([stop, r['stop_name'], round(float(r['stop_lat']), 6), round(float(r['stop_lon']), 6)])

    wanted = set(shape_of.values()) - {''}
    shapes = {}
    for r in rows(z, 'shapes.txt'):
        shape = f"{p}_{r['shape_id']}"
        if shape in wanted:
            shapes.setdefault(shape, []).append(
                (int(r['shape_pt_sequence']), round(float(r['shape_pt_lon']), 5), round(float(r['shape_pt_lat']), 5)))
    shapes = {k: [[x, y] for _, x, y in sorted(v)] for k, v in shapes.items()}
    good = {}
    if NETWORK:
        try:
            good = trasy.match_all({k: (mode[k], v) for k, v in shapes.items()}, NETWORK, CACHE, p)
        except Exception as e:
            print(f'::warning::{p}: trasy bez układania na ulicach ({e!r})')
    out['matched'].update(good)
    shapes = {k: good.get(k) or thin(v) for k, v in shapes.items()}

    for trip, visits in path.items():
        visits.sort()
        shape = shape_of[trip] if shape_of[trip] in shapes else ''
        shard = out['shards'].setdefault(out['trips'][f'{p}_{trip}'][2], {'shapes': {}, 'stops': {}, 'trips': {}})
        shard['trips'][f'{p}_{trip}'] = [shape, [s for _, s, _ in visits], [t for _, _, t in visits]]
        if shape:
            shard['shapes'][shape] = shapes[shape]
            if shape in out['matched']:
                shard.setdefault('ok', {})[shape] = 1  # leży na ulicach, telefon nie musi dopasowywać
        for _, s, _ in visits:
            if s in coords:
                shard['stops'][s] = coords[s]


def save(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


NETWORK = sys.argv[2] if len(sys.argv) > 2 and os.path.isdir(sys.argv[2]) else None
CACHE = {}
if NETWORK and os.path.exists(sys.argv[3]):
    with gzip.open(sys.argv[3], 'rt') as f:
        CACHE = json.load(f)
for region, feeds in REGIONS.items():
    out = {'matched': {}, 'days': {}, 'heads': [], 'head_ids': {}, 'trips': {}, 'board': {}, 'stops': [], 'shards': {}}
    loaded = []
    for prefix, name, urls in feeds:
        try:
            add_feed(download(prefix, urls), prefix, out)
            loaded.append(name)
        except Exception as e:
            print(f'::warning::{name}: nie udało się ({e})')
            if prefix == 'g':
                raise  # bez głównego rozkładu nie nadpisujemy danych
    if not loaded:
        continue
    base = f'{sys.argv[1]}/{region}'
    os.makedirs(base + '/d', exist_ok=True)
    os.makedirs(base + '/x', exist_ok=True)
    for shard, data in out['shards'].items():
        save(f'{base}/x/{shard}.json', data)
    for stop, times in out['board'].items():
        save(f"{base}/d/{stop.replace('/', '-')}.json", sorted(times))
    save(base + '/stops.json', out['stops'])
    save(base + '/trips.json', {'heads': out['heads'], 'trips': out['trips']})
    save(base + '/meta.json', {'built': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),
                               'feeds': loaded, 'days': dict(sorted(out['days'].items()))})
    dates = sorted(out['days'])
    print(f"::notice::{region}: {', '.join(loaded)}; {len(out['stops'])} przystanków, "
          f"{len(out['trips'])} kursów, dni {dates[0] if dates else '-'}-{dates[-1] if dates else '-'}")
if NETWORK:
    with gzip.open(f'{sys.argv[1]}/trasy.json.gz', 'wt') as f:
        json.dump(CACHE, f, separators=(',', ':'))
