import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowShape, arrowSpots } from '../../arrows.js';
import { cameraTarget, createSpring, blendView } from '../../camera.js';
import { CONFIG } from '../../config.js';
test('strzałki: kształt mieści się w pasie, brak tagu nie rysuje nic', () => {
  for (const d of [['through'], ['left'], ['right'], ['through', 'right'], ['left', 'through', 'right'], ['slight_left']]) for (const poly of arrowShape(d)) for (const [x, y] of poly) assert.ok(Math.abs(x) < 1.65 && y > -.2 && y < 5.2, d + ' ' + [x, y]);
  assert.deepEqual([arrowShape(['none']), arrowShape(['']), arrowShape(['dziwne'])], [[], [], []]);
  { const x = arrowShape(['left']).flat().map((p) => p[0]); assert.ok(Math.max(...x) < 1 && Math.min(...x) > -1 && Math.abs(Math.max(...x) + Math.min(...x)) < 1e-9) };
  assert.deepEqual([arrowSpots(7).length, arrowSpots(40).length, arrowSpots(120).length], [0, 1, 2]);
});
test('kamera: miasto bliżej i stromiej, trasa dalej, manewr przybliża', () => {
  const c = cameraTarget({ speed: 8 }, CONFIG.camera.drive), r = cameraTarget({ speed: 36 }, CONFIG.camera.drive), t = cameraTarget({ speed: 8, toTurn: 20 }, CONFIG.camera.drive);
  assert.ok(c.zoom > r.zoom && c.pitch < r.pitch && c.ahead < r.ahead); assert.ok(t.pitch < c.pitch && t.zoom >= c.zoom);
  for (let v = 0; v < 50; v++) assert.ok(Math.abs(cameraTarget({ speed: v }, CONFIG.camera.drive).zoom - cameraTarget({ speed: v + 1 }, CONFIG.camera.drive).zoom) < .06);
});
test('sprężyna: bez przestrzału i niezależna od liczby klatek', () => {
  const run = (fps) => { const s = createSpring(0, 4); let max = 0; for (let i = 0; i < fps * 3; i++) max = Math.max(max, s.step(1, 1 / fps)); return [s.value, max]; };
  for (const f of [60, 30, 10]) { const [v, m] = run(f); assert.ok(Math.abs(v - 1) < .01 && m < 1.02, f + ' ' + v + ' ' + m); }
  const a = createSpring(0, 4), b = createSpring(0, 4); for (let i = 0; i < 30; i++) a.step(1, 1 / 60); for (let i = 0; i < 15; i++) b.step(1, 1 / 30); assert.ok(Math.abs(a.value - b.value) < .03);
});
test('powrót kamery: obraca się krótszą drogą i kończy dokładnie w celu', () => {
  const a = { center: [18, 50], zoom: 17, pitch: 20, bearing: 350 }, b = { center: [18.01, 50.01], zoom: 20, pitch: 77, bearing: 10 };
  assert.equal(blendView(a, b, .5).bearing, 360); assert.deepEqual(blendView(a, b, 1).center, b.center); assert.deepEqual(blendView(a, b, 0).center, a.center);
});
import { parseSign, mountSign } from '../../signs.js';
test('znaki: tylko rozpoznane kody, słupek zawsze poza jezdnią', () => {
  assert.deepEqual(parseSign({ traffic_sign: 'PL:B-33[50],PL:D-6' }), [{ kind: 'limit', value: 50 }, { kind: 'crossing' }]);
  assert.deepEqual(parseSign({ highway: 'stop' }), [{ kind: 'stop' }]); assert.deepEqual(parseSign({ traffic_sign: 'PL:Z-99' }), []);
  assert.deepEqual(parseSign({ traffic_sign: 'maxspeed', maxspeed: '70' }), [{ kind: 'limit', value: 70 }]);
  const road = { q: [0, 0], u: [0, -1], oneway: false, half: 3 }; // na północ, prawo = wschód
  assert.deepEqual(mountSign({}, [0, 0], road), { u: [0, -1], p: [3.95, 0] });
  assert.deepEqual(mountSign({ direction: 'backward' }, [0, 0], road).p, [-3.95, 0]);
  assert.deepEqual(mountSign({}, [-5, 0], road), { u: [-0, 1], p: [-5, 0] });
  assert.deepEqual(mountSign({ direction: '180' }, [5, 0], road).u.map(Math.round).map(Math.abs), [0, 1]);
});
import { createCounter, nearTurn } from '../../hud.js';
test('licznik prędkości przechodzi przez wartości pośrednie i kończy na właściwej', () => {
  const el = { textContent: '40' }, q = [], seen = []; const set = createCounter(el, { raf: (f) => q.push(f) });
  set(46); let t = 1000; while (q.length) { q.shift()(t); seen.push(+el.textContent); t += 16; }
  assert.equal(el.textContent, 46); assert.ok(new Set(seen).size >= 5 && seen.every((v, i) => !i || v >= seen[i - 1]));
  set(0); assert.equal(el.textContent, 0);
  assert.deepEqual([nearTurn(80, true), nearTurn(80, false), nearTurn(140, true)], [true, false, false]);
});
