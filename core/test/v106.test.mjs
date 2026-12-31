import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeBuildings, overlap } from '../../buildings/merge.js';
const k = 1e-5, L = (dx = 0) => [[0, 0], [40, 0], [40, 8], [8, 8], [8, 40], [0, 40], [0, 0]].map(([x, y]) => [18 + (x + dx) * k, 50 + y * k]);
const sq = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]].map(([a, b]) => [18 + a * k, 50 + b * k]);
test('budynek w kształcie L nie powstaje dwa razy', () => {
  const r = mergeBuildings([{ id: 'g', ring: L(), h: 15, tags: {} }], [{ id: 'o', ref: 'way/1', ring: L(.3), h: 0, kind: 'school', tags: { name: 'Szkoła' }, src: 'osm' }]);
  assert.equal(r.length, 1); assert.equal(r[0].h, 15); assert.equal(r[0].ref, 'way/1'); assert.equal(r[0].kind, 'school');
});
test('sąsiad w narożniku i dom przy ścianie zostają osobnymi budynkami', () => {
  assert.equal(overlap(L(), sq(15, 15, 20)), 0);
  assert.equal(mergeBuildings([{ id: 'g', ring: L(), h: 15, tags: {} }], [{ id: 'o', ring: sq(15, 15, 20), tags: {} }, { id: 'p', ring: sq(40, 0, 10), tags: {} }]).length, 3);
});
