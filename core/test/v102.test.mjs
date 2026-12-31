import test from 'node:test';
import assert from 'node:assert/strict';
import { auxLanes, placementShift, shoulders, section, shifted, widths } from '../../highway.js';
import { elevate, nodeKey } from '../../bridges.js';
import { laneOffset } from '../../lanes.js';
const M = { highway: 'motorway', oneway: 'yes' }, close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`);
test('przekrój autostrady: pasy zjazdowe dochodzą z prawej, lewa krawędź zostaje na miejscu', () => {
  const t5 = { ...M, 'turn:lanes': 'through|through|through|slight_right|slight_right' };
  assert.equal(auxLanes(t5, 5), 2);
  const a = section(M, { w: 10.8, lanes: 3 }), b = section(t5, { w: 18, lanes: 5 });
  close(a.mid0 - a.hl, b.mid0 - b.hl); close(b.mid0, 3.6);
  close(a.half, 5.4 + 1.5);
  assert.deepEqual(shoulders({ ...M, shoulder: 'no' }), { left: .5, right: .5 });
  assert.deepEqual(shoulders({ highway: 'primary' }), { left: 0, right: 0 });
  close(placementShift({ ...M, placement: 'right_of:2' }, 4, 3.6), 0);
  close(placementShift({ ...M, placement: 'right_of:1' }, 3, 3.6), 1.8);
  assert.equal(placementShift({ ...M, placement: 'transition' }, 3, 3.6), null);
});
test('przesunięta oś zachowuje węzły, a szerokość przechodzi płynnie', () => {
  const p = [[0, 0], [0, -100]], q = shifted(p, 2, 2, nodeKey);
  close(q[0][0], 2); assert.equal(nodeKey(q[0]), nodeKey(p[0])); assert.equal(nodeKey(q[1]), nodeKey(p[1]));
  const w = widths([0, 40, 80, 200], 7, 14, [[7, 7], null], 80);
  close(w.r[0], 7); assert.ok(w.r[1] > 7 && w.r[1] < 14); close(w.r[2], 14); close(w.l[0], 7);
});
test('auto jedzie środkiem pasa mimo pasa awaryjnego', () => {
  const road = { w: 13.8, laneW: 10.8, mid: -1, lanes: 3, oneway: true, fwd: 3, back: 0 };
  close(laneOffset(road), -1 + 5.4 - 1.8);
});
test('najazd autostrady jest łagodny', () => {
  const mk = (slow) => { const w = [{ pts: [[0, 0], [0, -600]], half: 7, layer: 0, slow }, { pts: [[0, -600], [0, -660]], half: 7, bridge: true, layer: 1, slow }, { pts: [[-80, -630], [80, -630]], half: 3, layer: 0 }]; elevate(w); return w[0]; };
  const steep = (w) => Math.max(...w.h.map((h, i) => i ? Math.abs(h - w.h[i - 1]) / Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]) : 0));
  assert.ok(steep(mk(0)) > .07); assert.ok(steep(mk(50 / 18)) < .035);
});
