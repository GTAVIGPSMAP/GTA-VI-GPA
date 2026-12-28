"""Przerabia rozkłady GTFS na małe pliki JSON, które telefon może pobrać.
Każdy region ma osobny katalog, więc telefon pobiera tylko ten, w którym jesteś.
Użycie: python3 ztm.py katalog_wyjsciowy"""
import csv, datetime, io, json, os, sys, urllib.request, zipfile

GZM = 'https://github.com/TransportGZM-GTFS-mirror/TransportGZM-GTFS-extended-ver/releases/latest/download/TransportGZM-GTFS.zip'
KRK = 'https://gtfs.ztp.krakow.pl/GTFS_KRK_%s.zip'
# (przedrostek, nazwa, adresy do wypróbowania po kolei)
REGIONS = {
    'slask': [('g', 'ZTM GZM', [GZM]),
              ('k', 'Koleje Śląskie', ['https://koleje-ks.pl/gtfs/2026-2027.zip', 'https://koleje-ks.pl/gtfs/2025-2026.zip'])],
    'malopolska': [('a', 'Kraków autobusy', [KRK % 'A']), ('t', 'Kraków tramwaje', [KRK % 'T']),
                   ('m', 'Kraków Mobilis', [KRK % 'M'])],
}
DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
TODAY = datetime.date.today()


def download(prefix, urls):
    local = os.environ.get('GTFS_' + prefix.upper())  # do testów bez sieci
    if local:
        return zipfile.ZipFile(local)
    error = None
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'ViceGPS'})
            with urllib.request.urlopen(req, timeout=180) as r:
                return zipfile.ZipFile(io.BytesIO(r.read()))
        except Exception as e:
            error = f'{url}: {e}'
    raise RuntimeError(error)


def rows(z, name):
    if name not in z.namelist():
        return []
    return csv.DictReader(io.TextIOWrapper(z.open(name), 'utf-8-sig'), skipinitialspace=True)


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
    service = {}
    for r in rows(z, 'trips.txt'):
        if r['service_id'] not in used:
            continue  # kurs nie jedzie w najbliższych tygodniach
        line, long_name = lines.get(r['route_id'], ('?', ''))
        head = r.get('trip_headsign') or long_name
        if head not in out['head_ids']:
            out['head_ids'][head] = len(out['heads'])
            out['heads'].append(head)
        out['trips'][f"{p}_{r['trip_id']}"] = [line, out['head_ids'][head]]
        service[r['trip_id']] = f"{p}_{r['service_id']}"

    last = {}
    for r in rows(z, 'stop_times.txt'):
        seq = int(r['stop_sequence'])
        if seq > last.get(r['trip_id'], -1):
            last[r['trip_id']] = seq
    served = set()
    for r in rows(z, 'stop_times.txt'):
        trip, seq = r['trip_id'], int(r['stop_sequence'])
        # pomijamy kursy spoza terminu, przystanki końcowe i te bez wsiadania
        if trip not in service or r.get('pickup_type') == '1' or seq == last[trip] or not r['departure_time']:
            continue
        h, m = r['departure_time'].split(':')[:2]
        stop = f"{p}_{r['stop_id']}"
        served.add(stop)
        out['board'].setdefault(stop, []).append([int(h) * 60 + int(m), service[trip], f'{p}_{trip}', seq])
    for r in rows(z, 'stops.txt'):
        stop = f"{p}_{r['stop_id']}"
        if stop in served:
            out['stops'].append([stop, r['stop_name'], round(float(r['stop_lat']), 6), round(float(r['stop_lon']), 6)])


def save(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


for region, feeds in REGIONS.items():
    out = {'days': {}, 'heads': [], 'head_ids': {}, 'trips': {}, 'board': {}, 'stops': []}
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
    for stop, times in out['board'].items():
        save(f"{base}/d/{stop.replace('/', '-')}.json", sorted(times))
    save(base + '/stops.json', out['stops'])
    save(base + '/trips.json', {'heads': out['heads'], 'trips': out['trips']})
    save(base + '/meta.json', {'built': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),
                               'feeds': loaded, 'days': dict(sorted(out['days'].items()))})
    dates = sorted(out['days'])
    print(f"::notice::{region}: {', '.join(loaded)}; {len(out['stops'])} przystanków, "
          f"{len(out['trips'])} kursów, dni {dates[0] if dates else '-'}-{dates[-1] if dates else '-'}")
