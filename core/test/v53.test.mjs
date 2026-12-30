import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../../jams.js';
import * as S from '../../stops.js';
import * as C from '../../commute.js';
import * as E from '../../energy.js';
import { readSession, makeSession } from '../../lifecycle.js';
import W, { fuelFrom, fuelLinks } from '../../worker/zgloszenia/index.js';
const hav = (a, b) => Math.hypot((a[0] - b[0]) * 71000, (a[1] - b[1]) * 111000);
test('korki: wybór odcinków w pobliżu, najgorsze pierwsze, bez płynnych', () => {
  const L = (c, p) => ({ properties: p, geometry: { type: 'LineString', coordinates: c } }), at = [18.67, 50.21], f = [L([[18.67, 50.21], [18.67, 50.212]], { congestion: 'moderate' }), L([[18.671, 50.21], [18.671, 50.24]], { congestion: 'severe' }), L([[18.67, 50.21], [18.68, 50.21]], { congestion: 'low' }), L([[19, 50], [19, 50.1]], { congestion: 'heavy' }), L([[18.67, 50.21], [18.67, 50.212]], { congestion: 'moderate' })];
  const n = J.nearJams(f, at); assert.deepEqual(n.map((x) => x.level), ['severe', 'moderate']); assert.equal(J.levelOf({ congestion: 'low' }), null); assert.equal(J.levelOf({ closed: 'yes', congestion: 'low' }), 'closed');
  const s = J.sample([[18.67, 50.21], [18.67, 50.2105], [18.671, 50.2105]], 8); assert.ok(s.length > 14 && s.length < 20); assert.equal(Math.round(s[0].b), 0); assert.equal(Math.round(s.at(-1).b), 90);
});
test('korki: warstwy dostają źródło ruchu i nie dublują się', () => {
  const l = [], src = {}, m = { getSource: (i) => src[i], addSource: (i, s) => { src[i] = s; }, addLayer: (x, b) => l.push([x.id, x.slot, b]), getLayer: (i) => l.find((x) => x[0] === i), setLayoutProperty() {} };
  J.addJams(m, { before: 'route' }); J.addJams(m); assert.deepEqual(l, [['jam-line', 'middle', 'route'], ['jam-closed', 'middle', 'route']]); assert.match(src['nav-traffic'].url, /mapbox-traffic-v1/);
});
test('przystanki: kolejność, układanie, stary zapis', () => {
  const a = { ll: [1, 1], name: 'A' }, b = { ll: [2, 2], name: 'B' }, c = { ll: [3, 3], name: 'C' }, l = [a, b, c];
  assert.deepEqual(S.move(l, 2, -1), [a, c, b]); assert.equal(S.move(l, 0, -1), l); assert.deepEqual(S.without(l, 1), [a, c]); assert.deepEqual([1, 2, 5].map(S.countText), ['1 przystanek', '2 przystanki', '5 przystanków']);
  const W = (...i) => ({ code: 'Ok', waypoints: i.map((x) => ({ waypoint_index: x })) }); assert.deepEqual(S.reorder(l, W(0, 3, 1, 2, 4)), [b, c, a]); assert.equal(S.reorder(l, W(0, 1, 2)), null); assert.equal(S.reorder(l, { code: 'NoRoute' }), null);
  assert.match(S.optimizeUrl([0, 0], l, [9, 9], 'driving-traffic'), /0,0;1,1;2,2;3,3;9,9\?source=first&destination=last&roundtrip=false/);
  assert.equal(readSession({ v: 1, dest: [18, 50], via: [18.1, 50], t: 1 }, 2).via.length, 1); assert.deepEqual(readSession(makeSession({ dest: [18, 50], via: [a], mode: 'car' }, 1), 2).via, [a]); assert.deepEqual(readSession({ v: 1, dest: [18, 50], via: null, t: 1 }, 2).via, []);
});
test('stałe trasy: godzina, dni robocze, dom i praca', () => {
  const mon = (h, m = 0) => +new Date(2027, 0, 11, h, m), sun = +new Date(2027, 0, 10, 7, 30), home = { ll: [18.67, 50.21] }, work = { ll: [19, 50.26] }, slots = { home, work }, base = { slots, dist: hav }, r = { id: 'x', name: 'Basen', ll: [18.8, 50.3], time: '17:00', work: true };
  assert.equal(C.suggest({ ...base, now: mon(7), pos: home.ll }).name, 'Praca'); assert.equal(C.suggest({ ...base, now: mon(16), pos: work.ll }).name, 'Dom'); assert.equal(C.suggest({ ...base, now: sun, pos: home.ll }), null); assert.equal(C.suggest({ ...base, now: mon(20), pos: home.ll }), null);
  assert.equal(C.suggest({ ...base, now: mon(16, 10), pos: work.ll, routes: [r] }).name, 'Basen'); assert.equal(C.suggest({ ...base, now: mon(16, 10), pos: r.ll, routes: [r] }), null); assert.equal(C.offset('23:50', mon(0, 10)), 20);
  const d = C.describe('Praca', { duration: 2400, duration_typical: 1700, legs: [{ summary: 'DK44, Rybnicka', incidents: [{ type: 'accident' }] }] }); assert.deepEqual(d, { title: 'Praca: 40 min', note: '12 min dłużej niż zwykle, wypadek, przez DK44', level: 'bad' }); assert.equal(C.describe('A', { duration: 600, legs: [] }).note, 'ruch jak zwykle');
});
test('bateria: zużycie rośnie z prędkością, plan ładowania starcza do celu', () => {
  const d = E.cleanDrive({ fuel: 'ev', battery: '58', now: 60, use: '18,5', reserve: 15 }); assert.equal(d.use, 18.5); assert.ok(E.factor(130) > E.factor(90) && E.factor(90) > E.factor(50)); assert.equal(E.cleanDrive({ fuel: 'x', battery: 9999 }).battery, 250);
  const steps = [{ distance: 3e5, duration: 3e5 / 25 }], u = E.usage(steps, 3e5, d), C = (at, power, x = {}) => ({ id: at, name: 'L' + at, at, off: 100, power, fast: power >= 50, ...x });
  assert.equal(E.planCharge(E.usage([{ distance: 4e4, duration: 1600 }], 4e4, d), 4e4, d, []).ok, true); assert.equal(E.planCharge(u, 3e5, d, []).ok, false);
  const p = E.planCharge(u, 3e5, d, [C(3e4, 150), C(9e4, 11), C(1e5, 150), C(1.9e5, 0), C(2.3e5, 100)]); assert.equal(p.ok, true); assert.ok(p.arrive >= 14); assert.ok(p.stops[0].id === 1e5); for (const s of p.stops) assert.ok(s.arrive >= 10 && s.to <= 100 && s.to > s.arrive); assert.equal(E.planCharge(u, 3e5, d, [C(1e5, 0)]).stops[0].minutes, null);
  const again = E.planCharge(u, 3e5, d, [], { at: 2.9e5, soc: 40 }); assert.ok(again.ok);
});
test('ładowarki z OSM: rowerowe i prywatne odpadają, moc tylko z danych', () => {
  const coords = [[18.6, 50.2], [18.8, 50.2]], cum = [0, 14240], N = (id, t) => ({ type: 'node', id, lon: 18.7, lat: 50.2, tags: { amenity: 'charging_station', ...t } });
  const r = E.chargersFrom([N(1, { bicycle: 'yes' }), N(2, { access: 'private' }), N(3, { 'socket:type2_combo:output': '50 kW', operator: 'X' }), N(4, { 'socket:type2': '2' }), N(5, { 'socket:bosch_3pin': '2' }), N(6, { 'socket:type2:output': '22000 W' })], coords, cum); assert.deepEqual(r.map((c) => [c.id, c.power, c.fast]), [['node/3', 50, true], ['node/4', 0, false], ['node/6', 22, false]]);
});
test('ceny paliw: odczyt komunikatu ministerstwa', () => {
  const page = (t, b) => `<html><head><title>${t} - Portal Gov.pl</title><script>var x="olej 1,11"</script></head><body><h2>${t}</h2><p>${b}</p></body></html>`;
  const a = fuelFrom(page('Maksymalna cena detaliczna paliw obowiązująca w dniach 24-28 grudnia 2026 r.', 'Benzyna 95 – 5,93 zł/l, benzyna 98 – 6,57 zł/l, olej napędowy – 6,97.')); assert.deepEqual([a.pb95, a.pb98, a.on], [5.93, 6.57, 6.97]); assert.equal(new Date(a.since).toISOString(), '2026-12-23T23:00:00.000Z');
  assert.equal(fuelFrom(page('Minister Energii podał maksymalne ceny detaliczne paliw obowiązujące 23 grudnia 2026 r.', 'Benzyna 95&nbsp;&ndash; 5,92 zł/l, benzyna 98 – 6,55 zł/l, olej nap&oacute;dowy olej napędowy – 6,91.')).on, 6.91); assert.equal(fuelFrom(page('Inna wiadomość', 'Benzyna 95 – 5,93 zł/l')), null);
  assert.deepEqual(fuelLinks('<a href="/web/energia/maksymalna-cena-detaliczna-paliw-obowiazujaca-31-grudnia-2026-r">a</a><a href="/web/energia/inne">b</a><a href="https://www.gov.pl/web/energia/minister-energii-podal-maksymalne-ceny-detaliczne-paliw-x">c</a>'), ['/web/energia/maksymalna-cena-detaliczna-paliw-obowiazujaca-31-grudnia-2026-r', '/web/energia/minister-energii-podal-maksymalne-ceny-detaliczne-paliw-x']);
  const now = Date.UTC(2026, 11, 30, 12); assert.equal(E.cleanPrices({ ...a }, now).pb95, 5.93); assert.equal(E.cleanPrices({ ...a }, now + 20 * 864e5), null); assert.equal(E.fuelCost(3, 'lpg', a), null); assert.equal(E.zl(5.9), '5,90 zł');
});
test('dane mapy z magazynu: tylko nasze ścieżki, bez powiązania zwykła odmowa', async () => {
  const seen = [], env = { ORIGINS: 'https://a.pl', MAPA: { get: async (k) => { seen.push(k); return k.endsWith('1.json') ? { body: '{}', httpMetadata: { contentEncoding: 'gzip' }, httpEtag: '"x"' } : null; } } }, g = (p, e = env) => W.fetch(new Request('https://w' + p), e);
  const r = await g('/mapa/budynki/eubucco-0.2/1/1.json'); assert.equal(r.status, 200); assert.equal(r.headers.get('Content-Encoding'), 'gzip'); assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*'); assert.equal((await g('/mapa/ulice/okolica/14/2/2.json')).status, 404);
  assert.equal((await g('/mapa/inne/1.json')).status, 403); assert.equal((await g('/mapa/ulice/../sekret.json')).status, 403); assert.equal((await g('/mapa/ulice/1.json', { ORIGINS: '' })).status, 403); assert.equal(seen.length, 2);
});
test('budynki: część kafli z nowszego wydania', async () => {
  const { geoportalProvider } = await import('../../buildings/providers/geoportal.js'), { createCache } = await import('../../buildings/cache.js'), { tilesAround } = await import('../../buildings/tiles.js');
  const at = [18.67, 50.29], T = tilesAround(at, 600), all = {}, one = T[0]; for (const [x, y] of T) (all[x] ??= []).push(y); const got = [];
  const m = { v: 1, wersja: 'stare', kafle: all, nowe: { wersja: 'nowe-1', kafle: { [one[0]]: [one[1]] } } }, P = geoportalProvider({ base: 'b', cache: createCache({ idb: null }), fetchJson: async (u) => { if (u.endsWith('manifest.json')) return m; got.push(u.split('/')[1]); return { v: 1, o: at, b: [] }; } });
  assert.equal((await P.load(at)).covered, true); assert.equal(got.filter((v) => v === 'nowe-1').length, 1); assert.equal(got.filter((v) => v === 'stare').length, T.length - 1);
});
