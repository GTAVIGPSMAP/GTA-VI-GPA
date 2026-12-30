import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../../haulage.js';
import { parkingsFrom, parkingNote } from '../../parking.js';
import { stepsFor, validToken } from '../../welcome.js';
import { distance } from '../../lib/geo.js';
const T = (y, m, d, h = 0, i = 0) => +new Date(y, m - 1, d, h, i);
const at = (y, m, d, h, i = 0) => !!H.banDuring(T(y, m, d, h, i), T(y, m, d, h, i) + 1);
test('zakazy ruchu 2027 zgadzają się z kalendarzem', () => {
  assert.deepEqual([H.easter(2026), H.easter(2027), H.easter(2028)], [[4, 5], [3, 28], [4, 16]]);
  assert.deepEqual(H.summer(2027).map((d) => [d.getMonth() + 1, d.getDate()]), [[6, 25], [8, 29]]); assert.deepEqual([H.summer(2026)[0].getDate(), H.summer(2026)[1].getDate()], [26, 30]);
  for (const [m, d] of [[1, 1], [3, 28], [3, 29], [5, 1], [5, 3], [5, 16], [5, 27], [8, 15], [11, 1], [11, 11], [12, 25], [12, 26]]) { assert.ok(at(2027, m, d, 8), m + '.' + d); assert.ok(at(2027, m, d, 21, 59)); assert.ok(!at(2027, m, d, 7, 58)); assert.ok(!at(2027, m, d, 22)); }
  for (const [m, d] of [[3, 27], [4, 30], [5, 2], [5, 15], [5, 26], [8, 14], [10, 31], [11, 10]]) { assert.ok(at(2027, m, d, 18), m + '.' + d); assert.ok(!at(2027, m, d, 17)); }
  for (const [m, d] of [[1, 6], [12, 24], [12, 31], [6, 18], [9, 3]]) for (const h of [9, 19]) assert.ok(!at(2027, m, d, h), 'bez zakazu ' + m + '.' + d);
  assert.ok(at(2027, 7, 2, 19) && at(2027, 7, 3, 10) && !at(2027, 7, 3, 15) && at(2027, 7, 4, 12) && at(2027, 8, 14, 9) && !at(2027, 8, 14, 15));
  assert.match(H.banDuring(T(2026, 12, 31, 20), T(2027, 1, 1, 10)).name, /Nowy Rok/); assert.equal(H.banned({ rating: 12 }), false); assert.equal(H.banned({ rating: 18 }), true);
});
const run = (d, from, min, v, ll = [18, 50]) => { for (let i = 0; i <= min; i++) d.sample({ t: (from + i) * 6e4, v, ll }); return from + min; };
test('czas jazdy: 45 min zeruje, 15 + 30 też, 20 min samo nie wystarcza', () => {
  const D = () => H.createDuty(null, distance); let d = D(), t = run(d, 1, 200, 20); assert.equal(Math.round(d.status().left), 70);
  t = run(d, t, 45, 0); assert.equal(d.status().left, 270); run(d, t, 10, 20); assert.equal(Math.round(d.status().left), 260);
  d = D(); t = run(d, 1, 120, 20); t = run(d, t, 20, 0); t = run(d, t, 60, 20); assert.equal(Math.round(d.status().left), 90); assert.equal(d.status().need, 30); t = run(d, t, 31, 0); run(d, t, 1, 20); assert.ok(d.status().left > 268);
  d = D(); t = run(d, 1, 271, 20); assert.equal(d.status().due, true); assert.match(H.dutyText(d.status(), true), /Czas na przerwę 45/);
  d = D(); t = run(d, 1, 100, 20); for (let i = 0; i < 6; i++) { t = run(d, t, 3, 0); t = run(d, t, 1, 20); } assert.ok(d.status().left < 171, 'postoje w korku nie są przerwą');
});
test('czas jazdy: zamknięta aplikacja i zapis stanu', () => {
  let d = H.createDuty(null, distance), t = run(d, 1, 100, 20); d = H.createDuty(JSON.parse(JSON.stringify(d.state)), distance);
  d.sample({ t: (t + 50) * 6e4, v: 0, ll: [18, 50] }); assert.equal(d.status().left, 270); // stał w tym samym miejscu
  d = H.createDuty(null, distance); t = run(d, 1, 100, 20); d.sample({ t: (t + 50) * 6e4, v: 20, ll: [18.8, 50] }); assert.ok(d.status().left < 125 && d.status().left > 115); // pojechał bez aplikacji
  assert.equal(H.span(80), '1 h 20 min'); assert.equal(H.dutyText({ left: 80, need: 45, dayLeft: 300, resting: 0, restLeft: 45 }, true), 'Przerwa 45 min za 1 h 20 min');
});
test('parkingi: prywatne odpadają, wjazd z danych, ciężarówka tylko tam, gdzie wolno', () => {
  const dest = [18.67, 50.21], n = (id, dx, t) => ({ type: 'node', id, lon: 18.67 + dx, lat: 50.21, tags: { amenity: 'parking', ...t } });
  const way = { type: 'way', id: 9, tags: { amenity: 'parking', parking: 'multi-storey', fee: 'yes', capacity: '300', maxheight: '2.1' }, geometry: [[18.6705, 50.211], [18.6715, 50.211], [18.6715, 50.2115], [18.6705, 50.2115], [18.6705, 50.211]].map(([lon, lat]) => ({ lon, lat })) }, door = { type: 'node', id: 10, lon: 18.6715, lat: 50.2112, tags: { amenity: 'parking_entrance' } };
  const all = [n(1, .001, { access: 'private' }), n(2, .002, { fee: 'no' }), n(3, .0012, { access: 'customers' }), way, door, n(4, .004, { hgv: 'yes' })];
  const r = parkingsFrom(all, dest); assert.deepEqual(r.map((p) => p.id), ['node/2', 'way/9', 'node/3', 'node/4']); assert.deepEqual(r[1].position, [18.6715, 50.2112]); assert.match(parkingNote(r[0]), /^bezpłatny, \d min pieszo$/);
  assert.deepEqual(parkingsFrom(all, dest, { height: 4, heavy: true }).map((p) => p.id), ['node/4']); assert.ok(!parkingsFrom(all, dest, { height: 2.8 }).some((p) => p.id === 'way/9'));
});
test('powitanie: klucz tylko gdy go brakuje, stary użytkownik nie widzi wstępu', () => {
  assert.deepEqual(stepsFor({ seen: false, token: false }), ['hello', 'token', 'place', 'ready']); assert.deepEqual(stepsFor({ seen: false, token: true }), ['hello', 'place', 'ready']); assert.deepEqual(stepsFor({ seen: true, token: false }), ['token']); assert.deepEqual(stepsFor({ seen: true, token: true }), []);
  assert.equal(validToken('sk.abcdefghijklmnopqrstuvwxyz.abcdefghijkl'), false); assert.equal(validToken('pk.abcdefghijklmnopqrstuvwxyz.abcdefghijkl'), true);
});
