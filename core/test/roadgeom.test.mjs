import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ribbon, without, junctions, corners, offset } from '../../roadgeom.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < e, `${a} != ${b}`);
test('wstęga: brak szczelin na załamaniu, prawa strona dodatnia', () => {
  const q = ribbon([[0, 0], [10, 0], [10, 10]], 0, 4);
  near(q[0][1], q[1][0]); near(q[0][2], q[1][3]);
  near(q[0][2], [8, 2]);
  near(offset([[0, 0], [0, -10]], 2)[0], [2, 0]); // na północ: prawo = wschód
});
test('oznakowanie: przerwy na skrzyżowaniach', () => {
  assert.deepEqual(without(100, [[40, 60], [-1, 2], [55, 70]]), [[2, 40], [70, 100]]);
});
test('naroże: łuk styczny do obu krawędzi, na zewnątrz jezdni', () => {
  const r = (pts, half) => ({ pts, half, main: true, walks: true }), key = (x, i) => x.pts[i].join();
  const n = junctions([r([[-50, 0], [0, 0], [50, 0]], 3), r([[0, 0], [0, 50]], 3)], key);
  assert.equal(n.size, 1);
  const c = corners([...n.values()][0], 5);
  assert.equal(c.length, 2);
  for (const k of c) {
    assert.ok(Math.abs(Math.abs(k.corner[0]) - 3) < 1e-6 && Math.abs(k.corner[1] - 3) < 1e-6);
    assert.ok(k.arc.every((p) => Math.abs(p[0]) >= 3 - 1e-6 && p[1] >= 3 - 1e-6));
    const ends = [k.arc[0], k.arc.at(-1)];
    assert.ok(ends.some((p) => Math.abs(p[1] - 3) < 1e-6) && ends.some((p) => Math.abs(Math.abs(p[0]) - 3) < 1e-6));
  }
});
