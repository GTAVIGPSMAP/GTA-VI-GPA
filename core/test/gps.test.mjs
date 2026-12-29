import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGpsFilter, parallel } from '../../gps.js';
const fix = (lat, t, accuracy = 8) => ({ ll: [18.67, lat], t, accuracy });
test('pojedynczy skok i słaby odczyt są odrzucane', () => {
  const ok = createGpsFilter();
  assert.equal(ok(fix(50.2, 0)), true);
  assert.equal(ok(fix(50.2001, 1000)), true);
  assert.equal(ok(fix(50.205, 2000)), false);
  assert.equal(ok(fix(50.2004, 3000, 120)), false);
  assert.equal(ok(fix(50.2003, 4000)), true);
});
test('trzy zgodne odczyty w nowym miejscu przyjmujemy', () => {
  const ok = createGpsFilter();
  ok(fix(50.2, 0));
  assert.deepEqual([1, 2, 3].map((i) => ok(fix(50.23 + i * 0.0001, i * 1000))), [false, false, true]);
});
test('po przerwie w sygnale dalsza pozycja jest normalna', () => {
  const ok = createGpsFilter();
  ok(fix(50.2, 0));
  assert.equal(ok(fix(50.21, 60_000)), true);
});
test('tylko drogi zgodne z kierunkiem jazdy', () => {
  assert.equal(parallel([18.67, 50.2], [18.67, 50.21], 182), true);
  assert.equal(parallel([18.67, 50.2], [18.68, 50.2], 0), false);
});
