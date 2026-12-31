import test from 'node:test';
import assert from 'node:assert/strict';
import { testStep, turnSpeed } from '../../testride.js';
import { curved } from '../../roadgeom.js';
const drive = (o, seconds, v = 0) => { let at = o.at || 0, top = 0; const log = []; for (let i = 0; i < seconds * 20; i++) { v = testStep(v, .05, { ...o, at }); at += v * .05; top = Math.max(top, v); log.push([at, v]); } return { at, v, top, log }; };
const near = (log, d) => log.reduce((a, b) => Math.abs(b[0] - d) < Math.abs(a[0] - d) ? b : a)[1] * 3.6;
test('jazda próbna trzyma ograniczenie, także na autostradzie', () => {
  const limits = [{ fromAlong: 0, toAlong: 9e3, kmh: 110 }];
  const r = drive({ limits }, 60); assert.ok(r.v * 3.6 > 105 && r.v * 3.6 <= 110, String(r.v * 3.6));
  assert.ok(Math.abs(drive({ limits: [] }, 30).v * 3.6 - 48) < 2);
  assert.ok(drive({ limits, fixed: 5 }, 20).v <= 5);
});
test('jazda próbna zwalnia przed niższym ograniczeniem, skrętem i łukiem', () => {
  const limits = [{ fromAlong: 0, toAlong: 1500, kmh: 110 }, { fromAlong: 1500, toAlong: 3000, kmh: 50 }];
  const a = drive({ limits }, 90); assert.ok(near(a.log, 1500) < 56, String(near(a.log, 1500)));
  const steps = [{ at: 800, maneuver: { type: 'turn', modifier: 'right' } }];
  assert.ok(near(drive({ limits, steps }, 60).log, 800) < 32);
  assert.ok(near(drive({ limits: [], cap: (d) => d > 600 && d < 650 ? 10 : 99 }, 60).log, 640) < 40);
  assert.equal(turnSpeed({ maneuver: { type: 'new name', modifier: 'straight' } }), 99);
});
test('łuk przechodzi przez punkty z mapy, a proste i skrzyżowania zostają', () => {
  const p = [[0, 0], [20, 0], [38, 8], [50, 24]], c = curved(p);
  for (const q of p) assert.ok(c.some((x) => Math.hypot(x[0] - q[0], x[1] - q[1]) < 1e-9));
  assert.ok(c.length > p.length); let worst = 0;
  for (let i = 2; i < c.length; i++) { const a = Math.atan2(c[i - 1][1] - c[i - 2][1], c[i - 1][0] - c[i - 2][0]), b = Math.atan2(c[i][1] - c[i - 1][1], c[i][0] - c[i - 1][0]); worst = Math.max(worst, Math.abs(b - a)); }
  assert.ok(worst < .25, String(worst));
  assert.equal(curved([[0, 0], [50, 0], [100, 0]]).length, 3);
  assert.equal(curved([[0, 0], [50, 0], [50, 50]]).length, 3);
  assert.ok(curved([[0, 0], [30, 0]], [-20, -8], [55, 12]).length > 2);
});
