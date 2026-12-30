import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../truck.js';
import { cumulative } from '../../lib/geo.js';
const S = T.cleanTruck({ preset: 'set' }), V = T.cleanTruck({ preset: 'van' }), W = (t, v = S) => T.checkWay(t, v);
test('wymiary: przecinek, zakresy, złe wpisy wracają do wzorca', () => {
  assert.equal(T.cleanTruck({ preset: 'set', height: '3,85' }).height, 3.85); assert.equal(T.cleanTruck({ preset: 'set', height: '99' }).height, 5); assert.equal(T.cleanTruck({ preset: 'set', mass: 'abc' }).mass, 40);
  assert.equal(T.cleanTruck(null).preset, 'set'); assert.equal(T.truckLabel(S), '4 m · 40 t · 16,5 m');
});
test('znaki: masa rzeczywista osobno od dopuszczalnej, dostawczy nie jest ciężarówką', () => {
  assert.equal(W({ maxheight: '3.5' }).level, 'block'); assert.equal(W({ maxheight: '3.5' }, V), null); assert.match(W({ maxheight: '4.1' }).text, /zapas 10 cm/); assert.equal(W({ maxheight: '4.5' }), null); assert.equal(W({ maxheight: 'default' }), null);
  assert.equal(W({ hgv: 'no' }).level, 'block'); assert.equal(W({ hgv: 'no' }, V), null); assert.equal(W({ hgv: 'destination' }).level, 'local');
  const empty = T.cleanTruck({ preset: 'set', mass: 14 }); assert.equal(W({ maxweight: '15' }, empty), null); assert.equal(W({ maxweight: '15' }).level, 'block'); assert.equal(W({ 'maxweightrating:hgv': '12' }, empty).level, 'block');
  assert.equal(W({ maxaxleload: '8' }).short, 'nacisk osi 8 t'); assert.equal(W({ maxlength: '12' }).level, 'block'); assert.equal(W({ maxheight: "11'6\"" }).level, 'block'); assert.equal(W({ 'hgv:conditional': 'no @ (22:00-06:00)' }).level, 'tight');
});
const line = Array.from({ length: 101 }, (_, i) => [18.67, 50.2 + i * 0.001]), cum = cumulative(line), way = (id, pts, tags) => ({ type: 'way', id, tags: { highway: 'primary', ...tags }, geometry: pts.map(([lon, lat]) => ({ lon, lat })) });
test('zakaz liczy się tylko na naszej drodze, nie na przecinającej, równoległej ani w przeciwną stronę', () => {
  const no = { hgv: 'no' }, hit = (w) => T.violationsOn([w], line, cum, S).length;
  assert.equal(hit(way(1, [[18.67, 50.23], [18.67, 50.235]], no)), 1); assert.equal(hit(way(2, [[18.66, 50.23], [18.68, 50.23]], no)), 0); assert.equal(hit(way(3, [[18.6705, 50.23], [18.6705, 50.235]], no)), 0);
  assert.equal(hit(way(4, [[18.67, 50.235], [18.67, 50.23]], { ...no, oneway: 'yes' })), 0);
  assert.equal(hit(way(5, [[18.67, 50.201], [18.67, 50.205]], { hgv: 'destination' })), 0); assert.equal(hit(way(6, [[18.67, 50.25], [18.67, 50.255]], { hgv: 'destination' })), 1);
  assert.equal(hit(way(7, [[18.67, 50.25], [18.67, 50.2502]], { maxheight: '3.2' })), 1); // krótki wiadukt
});
test('planowanie: omija zakaz, a gdy się nie da, mówi o tym', async () => {
  const block = { level: 'block', position: [18.67, 50.23], short: 'x' }, A = { id: 'A', duration: 100 }, B = { id: 'B', duration: 160 };
  let r = await T.planTruck({ ask: async (p) => (p.length ? [B] : [A]), check: async (x) => (x.id === 'A' ? [block] : []) });
  assert.deepEqual([r.routes[0].route.id, r.clean, r.avoided, r.tries], ['B', true, 1, 2]);
  r = await T.planTruck({ ask: async () => [A], check: async () => [block] }); assert.deepEqual([r.clean, r.tries], [false, 2]);
  r = await T.planTruck({ ask: async () => [A, B], check: async (x) => (x.id === 'A' ? [block] : []) }); assert.equal(r.routes[0].route.id, 'B'); assert.equal(r.tries, 1);
  await assert.rejects(T.planTruck({ ask: async () => [A], check: async () => { throw Error('sieć'); } }), /sieć/);
  r = await T.planTruck({ ask: async (p) => { if (p.length) throw Error('NoRoute'); return [A]; }, check: async () => [block] }); assert.equal(r.clean, false);
});
test('czas i limity: 80 na szybkiej drodze, 70 na zwykłej, kroki sumują się do trasy', () => {
  assert.deepEqual([140, 120, 100, 90, 70, 50, null].map((k) => T.truckLimit(k, S)), [80, 80, 80, 70, 70, 50, null]); assert.equal(T.truckLimit(140, V), 140);
  const r = T.slowDown({ duration: 100, distance: 3000, legs: [{ duration: 100, distance: 3000, steps: [{ distance: 1000, duration: 26 }, { distance: 2000, duration: 74 }], annotation: { distance: [1000, 2000], duration: [26, 74], maxspeed: [{ speed: 140, unit: 'km/h' }, { speed: 90, unit: 'km/h' }] } }] }, S);
  assert.ok(Math.abs(r.duration - (45 + 102.86)) < .1); assert.ok(Math.abs(r.legs[0].steps[0].duration - 45) < .1 && Math.abs(r.legs[0].steps[1].duration - 102.86) < .1); assert.deepEqual(r.legs[0].annotation.maxspeed.map((m) => m.speed), [80, 70]);
});
test('sieć: ta sama droga nie jest pobierana drugi raz, a uproszczenie nie gubi zakrętu', async () => {
  let n = 0; const R = T.createRestrictions({ load: async () => { n++; return [way(n, [[18.67, 50.23], [18.67, 50.235]], { hgv: 'no' })]; } });
  assert.equal((await R(line)).checkedTo, Infinity); assert.equal(n, 1); await R(line); assert.equal(n, 1); await R([...line, [18.68, 50.3], [18.69, 50.3]]); assert.equal(n, 2);
  assert.equal(T.simplify(line).length, 2); assert.equal(T.simplify([[18, 50], [18, 50.01], [18.01, 50.01]]).length, 3);
  assert.ok((await T.createRestrictions({ load: async () => [], reachKm: 5 })(line)).checkedTo < 5200);
});
