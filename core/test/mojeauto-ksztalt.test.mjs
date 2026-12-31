import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceEdge, resample, lerpAt, cleanShape, reshape, faceShape } from '../../mojeauto-ksztalt.js';
import { cleanOwn, fitSpec } from '../../mojeauto.js';
const canvas = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...f(x, y), 255], (y * w + x) * 4); return d };
const S = { len: 4.5, R: 0.33, axle: [-1.4, 1.28], cab: [0.26, 0.95], roofA: 0.44, roofB: 0.75, tail: 0.79, pillars: [0.54], half: [[0, 0.7], [0.5, 0.89], [1, 0.75]], sill: [[0, 0.25], [1, 0.3]], deck: [[0, 0.75], [0.26, 0.96], [0.95, 1.08], [1, 1.04]], belt: [[0, 0.7], [0.5, 0.89], [1, 0.94]], top: [[0.26, 0.94], [0.44, 1.4], [0.56, 1.45], [0.75, 1.38], [0.95, 1.08]], roof: [[0.26, 0.7], [0.6, 0.59], [0.95, 0.68]] };
test('kształt: linia trafia na krawędź mimo złego początku i pstrego tła', () => {
  const edge = x => 150 - 50 * Math.sin(x / 400 * Math.PI), d = canvas(400, 300, (x, y) => y > edge(x) ? [40, 60, 170] : (Math.floor(x / 30) % 2 ? [190, 180, 170] : [120, 110, 100]));
  const r = traceEdge(d, 400, 300, [[20, 140], [200, 116], [380, 140]], { reach: 40, paint: [40, 60, 170] }); const bad = r.pts.filter(p => Math.abs(p[1] - edge(p[0])) > 5); assert.ok(bad.length < 6, bad.length + ' ' + JSON.stringify(bad[0])); assert.ok(r.score > 0.2);
});
test('kształt: nowe krzywe są rosnące i mają podany dach', () => {
  const y = Array.from({ length: 51 }, (_, i) => { const t = i / 50; return lerpAt([[0, 0.6], [0.3, 0.72], [0.5, 1], [0.75, 0.98], [0.95, 0.8], [1, 0.75]], t) }), v = cleanShape({ y, c0: 0.3, a: 0.48, b: 0.78, c1: 0.95, ax: -1.3, R: 0.34 }); assert.ok(v);
  const o = reshape(S, v); for (const k of ['deck', 'belt', 'top', 'roof']) for (let i = 1; i < o[k].length; i++) assert.ok(o[k][i][0] > o[k][i - 1][0], k + i); assert.ok(Math.abs(Math.max(...o.top.map(p => p[1])) - 1.45) < 0.02); assert.ok(Math.abs(o.axle[1] - o.axle[0] - 2.68) < 1e-9); for (const [t, q] of o.belt) assert.ok(q < lerpAt(o.deck, t));
  assert.equal(reshape(S, null), S); assert.equal(cleanShape({ y: [1, 2] }), null); assert.equal(cleanShape({ y, c0: 0.4, a: 0.3, b: 0.78, c1: 0.95, ax: -1, R: 0.34 }), null);
  const own = cleanOwn({ body: 'liftback', mold: true, shape: v }); assert.ok(own.shape); assert.equal(cleanOwn({ body: 'liftback', mold: false, shape: v }).shape, null); assert.ok(cleanOwn(JSON.parse(JSON.stringify(own))).shape);
});
test('kształt: przekrój z tyłu', () => {
  const half = y => y < 60 ? 0 : y < 150 ? 60 + (y - 60) * 0.45 : y < 260 ? 100 - (y - 150) * 0.1 : 0, d = canvas(400, 320, (x, y) => Math.abs(x - 200) < half(y) ? [40, 60, 170] : [150, 160, 120]);
  const r = faceShape([[142, 64], [258, 64], [280, 120], [300, 150], [289, 255], [111, 255], [100, 150], [120, 120]], d, 400, 320, { paint: [40, 60, 170] }); assert.ok(r); assert.ok(r.shape.s[0] < 0.95 && r.shape.s[7] > 0.97); assert.ok(r.shape.roof > 0.5 && r.shape.roof < 0.75); assert.ok(cleanShape({ rear: r.shape }).rear);
});
