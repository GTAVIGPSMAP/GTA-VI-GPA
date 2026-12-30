import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laneInfo, laneOffset, wantAt, createLaneFinder, smoothShifts, shiftPath } from '../../lanes.js';
import { tapered } from '../../roadgeom.js';
const road = (t, lanes, oneway = false, w = lanes * 3.3) => ({ lanes, oneway, w, ...laneInfo(t, { lanes, oneway }) });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} != ${b}`);
test('auto zawsze na środku pasa, nigdy na linii', () => {
  near(laneOffset(road({}, 2)), 1.65);
  near(laneOffset(road({}, 3)), 3.3);
  near(laneOffset(road({}, 4)), 4.95);
  near(laneOffset(road({}, 2, true)), 1.65);
  near(laneOffset(road({}, 3, true)), 3.3);
  near(laneOffset(road({}, 1, true)), 0);
});
test('skręt w lewo: lewy pas swojego kierunku', () => {
  near(laneOffset(road({}, 4), false, 'left'), 1.65);
  const r = road({ 'lanes:forward': '1', 'lanes:backward': '2' }, 3);
  near(laneOffset(r, false, 'left'), 3.3); near(laneOffset(r, true, 'left'), 0);
});
test('strzałki na pasach: na wprost omija pas tylko do skrętu', () => {
  const r = road({ 'turn:lanes': 'left|through|right' }, 3, true);
  near(laneOffset(r), 0); near(laneOffset(r, false, 'right'), 3.3); near(laneOffset(r, false, 'left'), -3.3);
});
test('zamiar z manewrów', () => {
  const steps = [{ at: 0, maneuver: { type: 'depart' } }, { at: 500, maneuver: { type: 'turn', modifier: 'left' } }, { at: 900, maneuver: { type: 'roundabout', modifier: 'right' } }];
  assert.deepEqual([100, 420, 600, 850].map((d) => wantAt(steps, d)), ['through', 'left', 'through', 'through']);
});
test('jezdnia pod trasą: kierunek, przeciwna nitka i poprawka na przesuniętą oś', () => {
  const m = 1 / (Math.cos(50.2 * Math.PI / 180) * Math.PI / 180 * 6378137), line = (x) => ({ a: [18.67 + x * m, 50.2], b: [18.67 + x * m, 50.203] });
  const f = createLaneFinder([{ ...line(0), ...road({}, 4) }]);
  near(f([18.67, 50.201], 0, 'through').shift, 4.95); near(f([18.67, 50.201], 180, 'through').shift, 4.95);
  near(f([18.67 + 1 * m, 50.201], 0, 'through').shift, 3.95);
  assert.equal(f([18.67, 50.201], 90, 'through'), null);
  const two = createLaneFinder([{ ...line(0), ...road({}, 2, true) }, { ...line(-8), ...road({ oneway: '-1' }, 2, true) }]);
  near(two([18.67 - 5 * m, 50.201], 0, 'through').shift, 6.65);
});
test('zmiana pasa jest płynna, a zakręt nie robi pętli', () => {
  const v = smoothShifts([...Array(20).fill(1.65), null, ...Array(20).fill(4.95)], 1.6);
  assert.ok(Math.max(...v.map((x, i) => i ? Math.abs(x - v[i - 1]) : 0)) < 0.5);
  const pts = [...Array.from({ length: 10 }, (_, i) => [0, 40 - i * 4]), ...Array.from({ length: 10 }, (_, i) => [i * 4, 0])], { pts: q } = shiftPath(pts, pts.map(() => 5));
  for (let i = 2; i < q.length; i++) assert.ok((q[i][0] - q[i - 1][0]) * (q[i - 1][0] - q[i - 2][0]) + (q[i][1] - q[i - 1][1]) * (q[i - 1][1] - q[i - 2][1]) > -0.1);
});
test('szersza jezdnia zwęża się łagodnie do sąsiedniej', () => {
  const t = tapered([[0, 0], [0, -100]], 6.6, 6.6, 3.3);
  near(t.half.at(-1), 3.3); near(t.half[0], 6.6);
  for (let i = 1; i < t.half.length; i++) assert.ok(t.half[i] <= t.half[i - 1] + 1e-9);
});
