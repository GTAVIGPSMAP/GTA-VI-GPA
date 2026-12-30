import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSignal, deadReckon, makeSession, readSession, createTaps } from '../../lifecycle.js';
import { createGuard, friendly } from '../../guard.js';
import { parseWeather, weathered, weatherUrl } from '../../weather.js';
import { lighting } from '../../atmosphere.js';
import { signalFor, splitRoundabouts } from '../../drive-ui.js';
test('GPS: chwilowa przerwa, utrata, powrót', () => {
  const s = createSignal(); assert.equal(s.state(0), 'none'); s.fix(1000);
  assert.deepEqual([s.state(2000), s.state(6000), s.state(40000)], ['ok', 'weak', 'lost']); s.fix(41000); assert.equal(s.state(41500), 'ok');
});
test('tunel: jedzie dalej po trasie, na postoju stoi, nie zgaduje w nieskończoność', () => {
  const o = { along: 100, total: 1000, speed: 15, since: 5000, dt: 1 };
  assert.equal(deadReckon(o), 115); assert.equal(deadReckon({ ...o, speed: 1 }), 100); assert.equal(deadReckon({ ...o, since: 61000 }), 100);
  assert.ok(deadReckon({ ...o, since: 40000 }) < 110); assert.equal(deadReckon({ ...o, along: 995 }), 1000);
});
test('sesja: wraca do 2 godzin, uszkodzona nie psuje startu', () => {
  const s = makeSession({ dest: [18.6, 50.2], name: 'Auchan', mode: 'car' }, 1e12);
  assert.equal(readSession(s, 1e12 + 6e5).name, 'Auchan'); assert.equal(readSession(s, 1e12 + 9e6), null);
  for (const bad of [null, {}, { ...s, dest: ['x', 1] }, { ...s, v: 9 }]) assert.equal(readSession(bad, 1e12), null);
});
test('limity: przerwa po 429, rośnie, szanuje Retry-After, inne usługi działają', () => {
  let t = 0; const g = createGuard({ now: () => t }), u = 'https://api.a.pl/x';
  g.after(u, 429, '90'); assert.throws(() => g.before(u), (e) => e.paused && e.code === 429 && e.wait === 90000); g.before('https://b.pl/');
  t = 90001; g.before(u); g.after(u, 429); t += 59000; assert.throws(() => g.before(u)); t += 2000; g.before(u); g.after(u, 200); assert.equal(g.paused().length, 0);
  assert.match(friendly({ code: 429 }), /limit/i); assert.match(friendly(new TypeError('Load failed')), /internet/);
});
test('ukryta diagnostyka: 5 szybkich dotknięć', () => { const tap = createTaps(); assert.deepEqual([0, 200, 400, 600, 800].map(tap), [false, false, false, false, true]); const b = createTaps(); assert.ok(![0, 2000, 4000, 6000, 8000].map(b).some(Boolean)); });
test('pogoda: deszcz daje mokry asfalt i słabsze słońce, pozycja zaokrąglona', () => {
  const w = parseWeather({ properties: { timeseries: [{ time: '2026-12-30T11:00:00Z', data: { instant: { details: { cloud_area_fraction: 100 } }, next_1_hours: { summary: { symbol_code: 'rain' }, details: { precipitation_amount: 1.2 } } } }] } }, Date.parse('2026-12-30T11:20:00Z')), l = lighting(30, 12), x = weathered(l, w);
  assert.ok(w.wet > .6 && x.sunI < l.sunI * .5 && x.sheen[3] > l.sheen[3] && x.haze[1] < l.haze[1]); assert.match(x.fog.color, /^#[0-9a-f]{6}$/);
  assert.equal(weathered(l, null).sunI, l.sunI); assert.equal(parseWeather({}), null); assert.match(weatherUrl('b', [18.66789, 50.29123]), /lat=50\.29&lon=18\.67/);
});
test('rondo: prawy przed zjazdem, na wjeździe tylko przy pierwszym zjeździe', () => {
  const r = splitRoundabouts([{ at: 0, maneuver: { type: 'depart' } }, { at: 100, maneuver: { type: 'roundabout', exit: 2 } }, { at: 140, maneuver: { type: 'exit roundabout' } }, { at: 400, maneuver: { type: 'turn' } }]);
  assert.deepEqual([r.steps.length, r.exits], [3, [140]]);
  assert.equal(signalFor({ type: 'roundabout', modifier: 'right', exit: 1, toTurn: 25, speed: 8 }), 'right'); assert.equal(signalFor({ type: 'roundabout', modifier: 'right', exit: 2, toTurn: 25, speed: 8 }), null);
  assert.equal(signalFor({ type: 'roundabout', exit: 2, toTurn: 25, speed: 8, toExit: 20 }), 'right');
});
