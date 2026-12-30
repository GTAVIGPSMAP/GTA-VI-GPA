import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elevate, layerOf, isBridge, raiseCamera, CLEAR, LOW, nodeKey } from '../../bridges.js';
import { missing } from '../../audit.js';
import { centroidOf } from '../src/adapters/osm.ts';
import { slimElements } from '../../area.js';
const road = (pts, o = {}) => ({ pts, half: 3.5, bridge: false, layer: 0, walk: false, ...o });
const slope = (w) => Math.max(...w.h.map((h, i) => i ? Math.abs(h - w.h[i - 1]) / Math.max(.5, Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1])) : 0));
test('tagi: bridge=yes|viaduct, layer, level', () => {
  assert.ok(isBridge({ bridge: 'viaduct' }) && !isBridge({ bridge: 'no' }) && isBridge({ structure: 'bridge' }));
  assert.deepEqual([layerOf({ bridge: 'yes' }), layerOf({ bridge: 'yes', layer: '2' }), layerOf({ bridge: 'yes', level: '3' }), layerOf({ layer: '-1' })], [1, 2, 3, 0]);
});
test('wiadukt nad drogą: płyta w górze, najazdy łagodne i bez uskoku, droga dołem na ziemi', () => {
  const a = road([[-300, 0], [-20, 0]]), b = road([[-20, 0], [20, 0]], { bridge: true, layer: 1 }), c = road([[20, 0], [300, 0]]), u = road([[0, -200], [0, 200]]);
  elevate([a, b, c, u]);
  assert.ok(b.h.every((h) => Math.abs(h - CLEAR) < 1e-9));
  assert.ok(Math.abs(a.h.at(-1) - CLEAR) < 1e-9 && a.h[0] === 0 && Math.abs(c.h[0] - CLEAR) < 1e-9);
  assert.ok(slope(a) < 0.09 && slope(c) < 0.09, String(slope(a)));
  assert.ok(u.h.every((h) => h === 0));
});
test('zjazd z wiaduktu na drogę pod spodem kończy się na ziemi', () => {
  const b = road([[-20, 0], [20, 0]], { bridge: true, layer: 1 }), r = road([[20, 0], [60, 0], [80, 40], [0, 60]]), u = road([[0, -200], [0, 60], [0, 200]]);
  elevate([b, r, u]);
  assert.ok(u.h[u.pts.findIndex((p) => Math.abs(p[1]) < .2)] === 0);
  assert.ok(Math.abs(r.h[0] - CLEAR) < 1e-9 && r.h.at(-1) < 1.6);
  assert.equal(r.h.at(-1), u.h[u.pts.findIndex((p) => nodeKey(p) === nodeKey([0, 60]))]);
});
test('most nad wodą niżej, pocięta estakada równo, poziom 2 nad poziomem 1', () => {
  const w = road([[0, 0], [40, 0]], { bridge: true, layer: 1 });elevate([w]);assert.equal(w.H, LOW);
  const p = road([[0, 0], [50, 0]], { bridge: true, layer: 1 }), q = road([[50, 0], [100, 0]], { bridge: true, layer: 1 }), u = road([[25, -50], [25, 50]]), t = road([[75, -50], [75, 50]], { bridge: true, layer: 2 });
  elevate([p, q, u, t]);
  assert.deepEqual([p.H, q.H, t.H], [CLEAR, CLEAR, CLEAR * 2]);
});
test('kamera na moście: ten sam kąt, wyżej o wysokość mostu', () => {
  const c = { zoom: 20.45, pitch: 77, height: 700, lat: 50.3 }, h = (z) => .5 / Math.tan(.6435 / 2) * 700 * 40075016.7 * Math.cos(50.3 * Math.PI / 180) / (512 * 2 ** z) * Math.cos(77 * Math.PI / 180);
  const r = raiseCamera({ ...c, lift: 6.2 });
  assert.ok(Math.abs(h(r.zoom) - h(c.zoom) - 6.2) < 1e-6);
  assert.ok(Math.abs(r.ahead - 6.2 * Math.tan(77 * Math.PI / 180)) < 1e-9);
  assert.deepEqual(raiseCamera({ ...c, lift: 0 }), { zoom: 20.45, ahead: 0 });
});
test('audyt: brakujące tagi, wiata zostaje w danych', () => {
  assert.deepEqual(missing('budynek', { building: 'house', 'building:levels': '2', 'roof:shape': 'gabled' }), ['roof:height', 'building:material', 'building:colour', 'roof:colour']);
  assert.ok(missing('droga', { highway: 'primary', lanes: '4' }).includes('turn:lanes'));
  assert.equal(slimElements([{ tags: { building: 'roof' } }, { tags: { building: 'yes' } }]).length, 1);
});
test('POI z obrysu: środek leży w budynku, także w kształcie L', () => {
  const g = [[0, 0], [10, 0], [10, 1], [1, 1], [1, 10], [0, 10]].map(([x, y]) => ({ lon: 18 + x * 1e-4, lat: 50 + y * 1e-4 })), c = centroidOf(g), x = (c.lon - 18) * 1e4, y = (c.lat - 50) * 1e4;
  assert.ok(x > 0 && y > 0 && (y < 1 || x < 1), x + ',' + y);
  const s = centroidOf([[0, 0], [4, 0], [4, 2], [0, 2], [0, 0]].map(([a, b]) => ({ lon: 18 + a * 1e-4, lat: 50 + b * 1e-4 })));
  assert.ok(Math.abs((s.lon - 18) * 1e4 - 2) < 1e-6 && Math.abs((s.lat - 50) * 1e4 - 1) < 1e-6);
});
test('punkt drogi dokładnie pod osią mostu też jest przejazdem, wspólny węzeł nie', () => {
  const b = road([[0, 40], [0, -40]], { bridge: true, layer: 1 }), u = road([[-50, 0], [0, 0], [50, 0]]);
  elevate([b, u]); assert.equal(b.H, CLEAR); assert.ok(u.h.every((h) => h === 0));
  const c = road([[0, 40], [0, 0], [0, -40]], { bridge: true, layer: 1 }), v = road([[-50, 0], [0, 0]]);
  elevate([c, v]); assert.equal(c.H, LOW);
});
