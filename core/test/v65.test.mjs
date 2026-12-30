import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookFor, near, local, toLL } from '../../landmarks.js';
import { inscribed } from '../../church.js';
test('miejsca od kierowcy: kolonia tylko w swoim obszarze, reszta Polski bez zmian', () => {
  assert.ok(near([18.67, 50.22]) && !near([19.94, 50.06])); const p = local(toLL([500, -72])); assert.ok(Math.abs(p[0] - 500) < 0.01);
  const sq = (x, y, r = 6) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
  assert.equal(lookFor([500, -100], sq(500, -100), 7.2, 144).style, 'kolonia'); assert.equal(lookFor([500, -100], sq(500, -100), 14, 144), null); assert.equal(lookFor([100, -100], sq(100, -100), 7.2, 144), null); assert.equal(lookFor([338, -24], sq(338, -24, 3), 3, 30).sign.text, 'ZIELENIAK');
});
test('dach na długim domu z krzywym końcem', () => { const R = inscribed([[0, 0], [100, 0], [103, -6], [112, -3], [108, 9], [0, 9]], [1, 0]); assert.ok(R.a > 850 && R.wide > 8.5 && R.wide < 9.5); });
