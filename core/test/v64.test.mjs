import { test } from 'node:test';
import assert from 'node:assert/strict';
import { churchPlan, isChurch } from '../../church.js';
import { createOffRoute, createRejoin, movingParams } from '../../offroute.js';
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
test('kościół: wieża z obrysu, prezbiterium po drugiej stronie, wysokość z pomiaru', () => {
  const ring = [[0, -6], [30, -6], [33, -4], [35, 0], [33, 4], [30, 6], [0, 6], [0, 3], [-6, 3], [-6, -3], [0, -3]], p = churchPlan(ring, [1, 0], { h: 14 });
  assert.ok(p.tower?.seen && Math.abs(p.tower.c[0] + 3) < 0.8 && Math.abs(p.tower.c[1]) < 0.5); assert.ok(p.tower.h > 18); assert.ok(p.apse && p.eave + p.rise <= 14.01); assert.equal(p.modern, false);
  const q = churchPlan(rect(0, 0, 26, 12), [1, 0], { h: null }); assert.equal(q.tower, null); assert.ok(q.H > 8); assert.equal(churchPlan(rect(0, 0, 40, 38), [1, 0], { h: 12, tags: { start_date: '1985' } }).modern, true); assert.equal(churchPlan(rect(0, 0, 8, 5), [1, 0], {}).small, true);
});
test('kościół: tylko prawdziwe świątynie, zbór i kaplica szpitalna nie zmieniają budynku', () => {
  assert.ok(isChurch({ building: 'church' }, 500) && isChurch({ amenity: 'place_of_worship', religion: 'christian', name: 'Kościół św. Jana' })); assert.ok(!isChurch({ amenity: 'place_of_worship', building: 'yes', denomination: 'jehovahs_witness', name: 'Sala Królestwa' }) && !isChurch({ amenity: 'place_of_worship', religion: 'muslim', name: 'Meczet' }) && !isChurch({ amenity: 'place_of_worship', building: 'hospital', name: 'Kaplica' }));
});
test('zjazd z trasy: skręt wykryty w 2 odczyty, drgania GPS nie', () => {
  const o = createOffRoute(), s = (d, course, t, x = {}) => o.sample({ d, course, line: 0, v: 13, acc: 6, t, ...x });
  for (let i = 0; i < 30; i++) assert.equal(s(3 + (i % 5) * 2, i % 7 * 4, i * 1000).leave, false);
  assert.deepEqual(s(20, 85, 31000), { on: false, leave: false, suspect: true }); assert.equal(s(33, 90, 32000).leave, true); o.asked(32000);
  assert.equal(s(60, 90, 33000).leave, false); assert.equal(s(75, 90, 35000).leave, true); // nowa trasa też nie pasuje: pytamy znowu, nie co sekundę
  const b = createOffRoute(); let n = 0; for (let i = 0; i < 3; i++)if (b.sample({ d: 2, course: 180, line: 0, v: 10, acc: 5, t: i * 1000 }).leave) n++; assert.equal(n, 1); // zawrócenie
  const w = createOffRoute(); for (let i = 0; i < 5; i++) assert.equal(w.sample({ d: 60, course: 0, line: 0, v: 0, acc: 10, t: i * 1000 }).leave, false); // postój na parkingu
});
test('zapytanie w ruchu: kierunek jazdy dla pierwszego punktu, powrót na trasę po dwóch zgodnych odczytach', () => {
  assert.equal(decodeURIComponent(movingParams({ heading: -90, v: 14, points: 3 })), '&bearings=270,50;;&avoid_maneuver_radius=56'); assert.equal(movingParams({ heading: 0, v: 1, points: 2 }), '');
  const r = createRejoin(), q = { d: 5, course: 10, line: 0, v: 10, acc: 5 }; assert.equal(r.sample({ ...q, at: 900 }), false); assert.equal(r.sample({ ...q, at: 912 }), true); r.reset(); r.sample({ ...q, at: 900 }); assert.equal(r.sample({ ...q, at: 3000 }), false);
});
