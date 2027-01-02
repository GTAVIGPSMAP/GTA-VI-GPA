import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passSpots, asStep, lanesNow, lanesFromMap, createPassVoice, passText, showFrom } from '../../prowadzenie.js';
import { laneChoice } from '../../junction.js';
import { onOther, hedge } from '../../offroute.js';
const L = (...a) => a.map((v) => ({ valid: !!v, active: !!v, indications: ['straight'] }));
const line = Array.from({ length: 21 }, (_, i) => [18.67, 50.2 + i * 0.001]), cum = line.map((_, i) => i * 111.2);
const S = (type, modifier, at, x = []) => ({ at, maneuver: { type, modifier }, intersections: x });
test('przejazd prosto: tylko skrzyżowania, na których nie każdy pas jest dobry', () => {
  const steps = [S('depart', '', 0, [{}, { location: [18.67, 50.203], lanes: L(0, 1, 1) }, { location: [18.67, 50.2032], lanes: L(0, 1, 1) }, { location: [18.67, 50.206], lanes: L(1, 1) }, { location: [18.67, 50.209], lanes: L(1, 1, 0) }]), S('turn', 'right', 1500)];
  const s = passSpots(steps, line, cum); assert.equal(s.length, 2); assert.ok(Math.abs(s[0].at - 356) < 3 && Math.abs(s[1].at - 1001) < 3);
  assert.equal(lanesNow({ spots: s, next: steps[1], at: 200, speed: 14 }).pass, true); assert.equal(lanesNow({ spots: s, next: steps[1], at: 400, speed: 14 }), null);
  assert.equal(lanesNow({ spots: s, next: steps[1], at: 1250, speed: 14 }), steps[1]);
  assert.equal(laneChoice(asStep(s[1]), steps[1], 500).right, 1); assert.equal(passText(s[0]), ''); assert.equal(passText(s[1]), 'Jedź prosto, jedź jednym z dwóch lewych pasów');
  const v = createPassVoice(); assert.equal(v.next({ spots: s, at: 860, speed: 14, toTurn: 640 }), 'Jedź prosto, jedź jednym z dwóch lewych pasów'); assert.equal(v.next({ spots: s, at: 870, speed: 14, toTurn: 630 }), '');
  assert.ok(showFrom(S('off ramp', 'slight right', 0), 36) > 1000 && showFrom(S('turn', 'right', 0), 14) === 300);
});
test('pasy z mapy: strzałki na asfalcie zamiast opisu z trasy', () => {
  const T = [['left'], ['through'], ['through', 'right']], use = (t, type, m) => lanesFromMap(t, S(type, m, 0))?.map((l) => +l.active).join('') ?? null;
  assert.equal(use(T, 'turn', 'left'), '100'); assert.equal(use(T, 'turn', 'right'), '001'); assert.equal(use(T, 'turn', 'straight'), '011'); assert.equal(use([['through'], ['through']], 'turn', 'left'), null);
  assert.equal(use([['none'], [''], ['']], 'turn', 'right'), null); assert.equal(use([['left'], ['left']], 'turn', 'left'), null); assert.equal(use([['through'], ['through'], ['slight_right']], 'off ramp', 'slight right'), '001'); assert.equal(use([['through'], ['slight_right']], 'fork', 'slight left'), '10'); assert.equal(use(T, 'roundabout', 'right'), null);
});
test('zjazd na trasę, którą już znamy', () => {
  const r = { geometry: { coordinates: line } }, p = { ll: [18.67005, 50.21], course: 2, v: 12, acc: 6 }; assert.ok(Math.abs(onOther([r], p).at - 1106) < 12);
  assert.equal(onOther([r], { ...p, course: 90 }), null); assert.equal(onOther([r], { ...p, ll: [18.671, 50.21] }), null); assert.equal(onOther([], p), null); assert.equal(onOther([r], { ...p, v: 0 }), null);
});
test('drugie zapytanie, gdy pierwsze utknęło', async () => {
  let n = 0; assert.equal(await hedge(() => (++n === 1 ? new Promise(() => {}) : Promise.resolve('b')), 20), 'b'); assert.equal(n, 2);
  n = 0; assert.equal(await hedge(() => (n++, Promise.resolve('a')), 20), 'a'); await new Promise((f) => setTimeout(f, 40)); assert.equal(n, 1);
  n = 0; assert.equal(await hedge(() => (++n === 1 ? Promise.reject(Error('sieć')) : Promise.resolve('c')), 500), 'c');
  await assert.rejects(hedge(() => Promise.reject(Object.assign(Error('x'), { status: 422 })), 20), /x/); await assert.rejects(hedge(() => Promise.reject(Error('y')), 20), /y/);
});
import { slicePart, joinParts } from '../../blackbox.js';
test('zapis przejazdu: dopisuje tylko przyrost, a z kawałków wychodzi całość', () => {
  const r = { t: 1, w: 'x', km: 0, g: [[1]], e: [[1, 'a']], f: [] }, m = { g: 0, e: 0, f: 0, n: 0 }, parts = [slicePart(r, m)]; r.g.push([2], [3]); r.km = 2; parts.push(slicePart(r, m)); r.f.push([5]); r.end = 9; parts.push(slicePart(r, m));
  assert.equal(JSON.parse(parts[1]).g.length, 2); assert.deepEqual(joinParts(parts), r); assert.equal(m.n, 3);
});
