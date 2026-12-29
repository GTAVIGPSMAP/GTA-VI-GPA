import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Route } from '../src/contracts/route.ts';
import { cumulative } from '../src/geo.ts';
import { matchBrand } from '../src/brands/registry.ts';
import { isOpen, isTradingSunday } from '../src/poi/openingHours.ts';
import { contrast, pinStyle, pinSvg, poiCard } from '../src/poi/pins.ts';
import { transition } from '../src/nav/stateMachine.ts';
import { createTracker } from '../src/nav/tracker.ts';
import { createSpeedometer } from '../src/drive/speed.ts';
import { evaluateAlerts, reportAt, vote } from '../src/drive/alerts.ts';
import { parseIntent } from '../src/comfort/voiceIntents.ts';
import { createAutoParking } from '../src/comfort/parking.ts';
import { createSession } from '../src/state/session.ts';
import { trafficGeoJson } from '../src/ui/mapLayers.ts';
import { cameraPose } from '../src/ui/camera.ts';
import { speedLimitsFromLegs } from '../src/adapters/mapbox.ts';
import { limitFromOsm, poisFromOsm } from '../src/adapters/osm.ts';

// prosta trasa na północ, ok. 2,2 km, z tunelem w środku
const route: Route = {
  id: 't', geometry: [[18.67, 50.2], [18.67, 50.21], [18.67, 50.22]], distanceM: 2224, durationS: 160, maneuvers: [],
  traffic: [], roadWorks: [], speedLimits: [], tunnels: [{ fromAlong: 700, toAlong: 1500 }], hasTolls: false, fetchedAt: 0,
};
const at = (lat: number, time: number, lng = 18.67) => ({ position: [lng, lat] as [number, number], speedMps: 15, accuracyM: 8, time });

test('tunel: pozycja jedzie dalej bez GPS i wraca po sygnale', () => {
  const t = createTracker(route);
  t.update(at(50.205, 1000)); t.update(at(50.2057, 6000));
  const before = t.state.along!;
  assert.deepEqual(t.tick(9000), ['GPS_LOST_IN_TUNNEL']);
  t.tick(19000);
  assert.ok(t.state.along! - before > 150, String(t.state.along! - before));
  assert.deepEqual(t.update(at(50.208, 20000)), ['GPS_RESTORED']);
});
test('zjazd z trasy zgłaszany po 3 s', () => {
  const t = createTracker(route);
  t.update(at(50.201, 0));
  assert.deepEqual(t.update(at(50.2012, 1000, 18.672)), []);
  assert.deepEqual(t.update(at(50.2014, 4500, 18.672)), ['OFF_ROUTE']);
});
test('maszyna stanów ignoruje spóźnione zdarzenia', () => {
  assert.equal(transition('idle', 'ROUTE_READY'), 'idle');
  assert.equal(transition('active_guidance', 'OFF_ROUTE'), 'rerouting');
});
test('licznik: ostrzeżenie, przekroczenie, sygnał nie częściej niż co 8 s', () => {
  const read = createSpeedometer();
  for (let i = 0; i < 8; i++) read(13.5, 50, i * 1000);
  assert.equal(read(15, 50, 8000).level, 'warn');
  assert.equal(read(20, 50, 9000).beep, true);
  assert.equal(read(20, 50, 10000).level, 'over');
  assert.equal(read(20, 50, 11000).beep, false);
  assert.equal(read(20, 50, 17000).beep, true);
});
test('alerty: tylko przed nami, właściwy kierunek i kraj', () => {
  const a = reportAt('police_check', [18.67, 50.204], 0, 'u1', 0, []);
  const input = { alerts: [a], geometry: route.geometry, cum: cumulative(route.geometry), along: 100, speedMps: 15, now: 1000, country: 'PL' };
  assert.equal(evaluateAlerts(input).length, 1);
  assert.equal(evaluateAlerts({ ...input, along: 600 }).length, 0);
  assert.equal(evaluateAlerts({ ...input, alerts: [{ ...a, heading: 180 }] }).length, 0);
  assert.equal(evaluateAlerts({ ...input, country: 'DE' }).length, 0);
  assert.equal(vote(vote(a, 'u2', true, 1000), 'u2', true, 2000).confirmations.length, 1);
});
test('marki, pinezki, karta i nieznana marka', () => {
  assert.equal(matchBrand('Żabka Nano Knurów')?.id, 'zabka');
  assert.equal(matchBrand('abp Makowski'), null);
  const poi = { id: '1', brandId: null, name: 'U Zosi', category: 'fast_food' as const, position: route.geometry[0] };
  const style = pinStyle(poi, 'default', 'night');
  assert.match(pinSvg(style), /<svg/);
  assert.ok(contrast(style.fill, style.text) >= 4);
  assert.equal(poiCard(poi, { distanceM: 450, detourS: 120, now: new Date(), theme: 'day' }).lines[1], '+2 min objazdu');
});
test('niedziele handlowe 2026 i godziny', () => {
  for (const d of [6, 13, 20]) assert.ok(isTradingSunday(new Date(2026, 11, d)));
  assert.ok(isTradingSunday(new Date(2026, 2, 29))); // niedziela przed Wielkanocą
  assert.ok(!isTradingSunday(new Date(2026, 11, 27)));
  const shop = { id: '1', brandId: 'lidl', name: 'Lidl', category: 'grocery' as const, position: route.geometry[0], openingHours: 'Mo-Sa 06:00-22:00; Su 10:00-20:00', openSundayRule: 'trading_sundays_only' as const };
  assert.equal(isOpen(shop, new Date(2026, 11, 28, 12)), true);
  assert.equal(isOpen(shop, new Date(2026, 11, 27, 12)), false);
});
test('komendy głosowe', () => {
  assert.deepEqual(parseIntent('Dodaj przystanek Orlen'), { type: 'add_stop', brandId: 'orlen', category: 'fuel' });
  assert.deepEqual(parseIntent('zgłoś dziurę'), { type: 'report', alert: 'pothole' });
  assert.equal(parseIntent('anuluj trasę').type, 'cancel_route');
  assert.equal(parseIntent('wycisz').type, 'mute');
});
test('parking: zapis po rozłączeniu BT auta, nie w czasie jazdy', async () => {
  const data = new Map<string, unknown>();
  let time = 10_000;
  const p = createAutoParking({
    bluetooth: { onDisconnected: () => () => {} }, carDeviceIds: new Set(['car']), now: () => time,
    storage: { get: async <T>(k: string) => (data.get(k) as T) ?? null, set: async (k, v) => void data.set(k, v) },
  });
  p.sample({ position: [18.6, 50.2], speedMps: 14, accuracyM: 5, time: 9000 });
  assert.equal(await p.disconnected('car'), null);
  p.sample({ position: [18.61, 50.2], speedMps: 0, accuracyM: 12, time: 9500 });
  assert.equal(await p.disconnected('headphones'), null);
  assert.deepEqual((await p.disconnected('car'))?.position, [18.61, 50.2]);
});
test('sesja: trasa, start, zjazd i przeliczenie', async () => {
  let calls = 0;
  const s = createSession({ routes: async () => { calls++; return [route]; } });
  await s.navigateTo(route.geometry[0], route.geometry[2], { avoidTolls: false, avoidMotorways: false, avoidFerries: false, profile: 'car', optimize: 'fastest' });
  assert.equal(s.state.nav, 'route_preview');
  s.start();
  s.fix(at(50.201, 0)); s.fix(at(50.2012, 1000, 18.672)); s.fix(at(50.2014, 4500, 18.672));
  assert.equal(s.state.nav, 'rerouting');
  await new Promise((r) => setImmediate(r));
  assert.equal(s.state.nav, 'active_guidance');
  assert.equal(calls, 2);
  s.cancel();
  assert.equal(s.state.nav, 'idle');
});
test('warstwa korków i kamera', () => {
  const g = trafficGeoJson({ ...route, traffic: [{ fromAlong: 100, toAlong: 900, congestion: 'heavy' }] });
  assert.equal(g.features[0].geometry.coordinates.length, 2);
  const car = { position: route.geometry[0], heading: 90, speedMps: 0, along: 0 };
  assert.equal(cameraPose('2d', car, null, 800).pitch, 0);
  assert.equal(cameraPose('3d', car, null, 800).bearing, 90);
});
test('nieudane przeliczenie (brak sieci) jest ponawiane po 10 s', async () => {
  let calls = 0;
  const s = createSession({ routes: async () => { if (++calls === 2) throw Error('offline'); return [route]; } });
  await s.navigateTo(route.geometry[0], route.geometry[2], { avoidTolls: false, avoidMotorways: false, avoidFerries: false, profile: 'car', optimize: 'fastest' });
  s.start();
  const off = (time: number) => s.fix(at(50.2014, time, 18.672));
  s.fix(at(50.201, 0)); off(1000); off(4500);
  await new Promise((r) => setImmediate(r));
  assert.equal(s.state.nav, 'active_guidance');
  off(5000); off(9000); assert.equal(calls, 2);
  off(16000); await new Promise((r) => setImmediate(r));
  assert.equal(calls, 3);
});
test('limity z Mapbox i z OSM, POI z OSM', () => {
  const s = speedLimitsFromLegs([{ annotation: { distance: [100, 100, 50], maxspeed: [{ speed: 50, unit: 'km/h' }, { speed: 50, unit: 'km/h' }, { unknown: true }] } }]);
  assert.deepEqual(s, [{ fromAlong: 0, toAlong: 200, kmh: 50 }, { fromAlong: 200, toAlong: 250, kmh: null }]);
  const road = { type: 'way', id: 1, tags: { highway: 'residential', maxspeed: '40' }, geometry: [{ lat: 50.2, lon: 18.67 }, { lat: 50.21, lon: 18.67 }] };
  assert.equal(limitFromOsm([road], [18.67005, 50.205], 2), 40);
  assert.equal(limitFromOsm([road], [18.67005, 50.205], 182), 40);
  assert.equal(limitFromOsm([road], [18.67005, 50.205], 90), null);
  const [p] = poisFromOsm([{ type: 'node', id: 2, lat: 50.2, lon: 18.67, tags: { shop: 'supermarket', brand: 'Biedronka' } }]);
  assert.equal(p.brandId, 'biedronka');
  assert.equal(p.openSundayRule, 'trading_sundays_only');
});
