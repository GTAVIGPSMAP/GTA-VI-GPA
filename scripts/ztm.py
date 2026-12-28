"""Przerabia rozkład GTFS ZTM GZM na małe pliki JSON, które telefon może pobrać.
Użycie: python3 ztm.py rozklad.zip katalog_wyjsciowy"""
import csv, datetime, io, json, os, sys, zipfile

z = zipfile.ZipFile(sys.argv[1])
out = sys.argv[2]
os.makedirs(out + '/d', exist_ok=True)

def rows(name):
    if name not in z.namelist():
        return []
    return csv.DictReader(io.TextIOWrapper(z.open(name), 'utf-8-sig'))

def save(path, data):
    with open(f'{out}/{path}', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

# które kursy (service_id) jeżdżą którego dnia
days = {}
day = lambda s: datetime.datetime.strptime(s, '%Y%m%d').date()
names = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
for r in rows('calendar.txt'):
    d = day(r['start_date'])
    while d <= day(r['end_date']):
        if r[names[d.weekday()]] == '1':
            days.setdefault(d.strftime('%Y%m%d'), set()).add(r['service_id'])
        d += datetime.timedelta(1)
for r in rows('calendar_dates.txt'):
    s = days.setdefault(r['date'], set())
    s.add(r['service_id']) if r['exception_type'] == '1' else s.discard(r['service_id'])

lines = {r['route_id']: r['route_short_name'] for r in rows('routes.txt')}
heads, head_ids, trips, service = [], {}, {}, {}
for r in rows('trips.txt'):
    h = r['trip_headsign']
    if h not in head_ids:
        head_ids[h] = len(heads)
        heads.append(h)
    trips[r['trip_id']] = [lines.get(r['route_id'], '?'), head_ids[h]]
    service[r['trip_id']] = r['service_id']

board = {}
for r in rows('stop_times.txt'):
    if r['pickup_type'] == '1' or r['trip_id'] not in service:
        continue  # tu nie można wsiąść
    h, m, _ = r['departure_time'].split(':')
    board.setdefault(r['stop_id'], []).append(
        [int(h) * 60 + int(m), service[r['trip_id']], r['trip_id'], int(r['stop_sequence'])])

stops = [[r['stop_id'], r['stop_name'], round(float(r['stop_lat']), 6), round(float(r['stop_lon']), 6)]
         for r in rows('stops.txt') if r['stop_id'] in board]
for stop, times in board.items():
    save(f'd/{stop}.json', sorted(times))
save('stops.json', stops)
save('trips.json', {'heads': heads, 'trips': trips})
save('meta.json', {'built': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),
                   'days': {d: sorted(s) for d, s in sorted(days.items())}})
print(f'{len(stops)} przystanków, {len(trips)} kursów, dni: {min(days)}-{max(days)}')
