import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laneChoice, laneReach, thenStep, difficulty, junctionView } from '../../junction.js';
import { laneOffset } from '../../lanes.js';
import { cameraTarget } from '../../camera.js';
import { createRecorder, trim, keepRides } from '../../blackbox.js';
const S = (type, modifier, at, lanes) => ({ at, maneuver: { type, modifier }, intersections: lanes ? [{ lanes: lanes.map((a) => ({ active: !!a, valid: !!a, indications: ['straight'] })), entry: [1, 1, 1, 1] }] : [{ entry: [1, 1] }] });
test('pasy: z opisu skrzyżowania, a przy kilku dobrych ten pod następny manewr', () => {
  const left = S('turn', 'left', 500, [1, 1, 0, 0]), through = S('turn', 'straight', 500, [0, 1, 1]);
  assert.deepEqual(laneChoice(left), { count: 4, right: 3 }); assert.deepEqual(laneChoice(left, S('turn', 'right', 600), 100), { count: 4, right: 2 }); assert.deepEqual(laneChoice(through), { count: 3, right: 0 }); assert.deepEqual(laneChoice(through, S('turn', 'left', 650), 150), { count: 3, right: 1 }); assert.equal(laneChoice(S('turn', 'left', 5)), null); assert.equal(laneChoice(S('arrive', '', 5, [1, 0])), null);
  const road = { lanes: 3, w: 9.6, fwd: 3, back: 0, oneway: true }; assert.ok(Math.abs(laneOffset(road, false, { count: 3, right: 0 }) - 3.2) < 1e-9 && Math.abs(laneOffset(road, false, { count: 3, right: 2 }) + 3.2) < 1e-9);
  const two = { ...road, lanes: 2, w: 6.4, fwd: 2 }; assert.ok(laneOffset(two, false, { count: 4, right: 3 }) < 0 && laneOffset(two, false, { count: 4, right: 0 }) > 0); assert.ok(laneReach(50) < 140 && laneReach(140) === 400);
});
test('manewr zaraz potem i widok skrzyżowania', () => {
  const a = S('turn', 'right', 500), b = S('turn', 'left', 580), c = S('turn', 'left', 1500), l = [a, b, c]; assert.equal(thenStep(l, a, 14).step, b); assert.equal(thenStep(l, b, 14), null);
  assert.equal(difficulty(S('arrive', '', 1)), 0); assert.ok(difficulty(S('roundabout', 'right', 1)) >= 0.8 && difficulty(a) < 0.2); assert.equal(junctionView({ hard: 0.8, toTurn: 900, speed: 14 }), 0); assert.ok(junctionView({ hard: 0.8, toTurn: 20, speed: 14 }) > 0.75 && junctionView({ hard: 0, toTurn: 900, speed: 14, since: 20, lastHard: 0.8 }) > 0.7 && junctionView({ hard: 0, toTurn: 900, speed: 14, since: 200, lastHard: 0.8 }) === 0);
  const C = { cityKmh: 45, roadKmh: 115, city: { zoom: 0, pitch: 0, ahead: 0 }, road: { zoom: 0, pitch: 0, ahead: 0 }, turn: { zoom: 0.1, pitch: -2 }, junction: { zoom: -0.5, pitch: -12, ahead: 10 } }; assert.equal(cameraTarget({ speed: 10, toTurn: 20, junction: 1 }, C).pitch, -12); assert.ok(cameraTarget({ speed: 10, toTurn: 20 }, C).zoom > 0);
});
test('zapis przejazdu: odczyty, płynność i wycięte okolice domu i celu', () => {
  let t = 1e6; const saved = [], r = createRecorder({ now: () => t, save: (x) => saved.push(x), version: 'w' }), P = (y, v = 14) => ({ coords: { longitude: 18.67, latitude: y, accuracy: 5, speed: v, heading: 0 }, timestamp: t - 300 });
  r.fix(P(50)); r.start({ mode: 'car' }); r.route([[18.67, 50.2], [18.67, 50.21], [18.67, 50.22], [18.67, 50.24]], 'start'); for (let i = 0; i <= 200; i++) { r.fix(P(50.2 + i * 0.0001)); for (let k = 0; k < 10; k++) r.frame(i === 50 ? 90 : 17); t += 1000; } r.event('zjazd', { d: 20 }); const x = r.stop();
  assert.equal(x.g.length, 201); assert.ok(Math.abs(x.km - 2.226) < 0.02); assert.ok(x.f.length > 30 && x.f.reduce((s, q) => s + q[3], 0) === 10); assert.ok(saved.length > 5);
  const c = trim(x), far = (q, a) => Math.abs(q - a) * 111300; assert.ok(c.g.length > 50 && c.g.every((q) => far(q[2], 50.2) > 299 && far(q[2], 50.22) > 299)); assert.ok(c.e[0][2].line.every((p) => far(p[1], 50.2) > 299 && far(p[1], 50.24) > 299)); assert.equal(x.g.length, 201);
  assert.equal(keepRides([{ t: 1 }, { t: 2 }, { t: 3 }], { t: 9 }).length, 3); assert.equal(keepRides([{ t: 9, a: 1 }], { t: 9 }).length, 1);
});
