import test from 'node:test';
import assert from 'node:assert/strict';
import { plant, edgeDistance, LOW } from '../../woods.js';
const XZ = (x, y) => [x, -y], run = (land, anchor = [0, 0]) => { const g = plant(land, XZ, anchor); let r; while (!(r = g.next()).done); return r.value; };
const sq = (a, b, c, d) => [[a, b], [c, b + .01], [c + .01, d], [a + .02, d + .01], [a, b]];
const area = (cls, ...rings) => ({ properties: { class: cls }, geometry: { type: 'Polygon', coordinates: rings } });
test('las rośnie tylko w obrysie, a polana zostaje pusta', () => {
  const t = run([area('wood', sq(-100, -100, 100, 100), sq(-30, -30, 30, 30))]);
  assert.ok(t.length > 300);
  assert.ok(t.every((p) => Math.abs(p.x) <= 100.1 && Math.abs(p.z) <= 100.1));
  assert.ok(!t.some((p) => Math.abs(p.x) < 29.9 && Math.abs(p.z) < 29.9));
  assert.ok(t.filter((p) => p.shape !== 'bush').every((p) => p.tall >= 8 && p.tall <= 17));
});
test('zarośla to głównie krzewy i tylko blisko; trawa i parki nie dostają drzew', () => {
  const t = run([area('scrub', sq(-280, -280, 280, 280))]);
  assert.ok(t.length > 200 && t.filter((p) => p.shape === 'bush').length / t.length > .8);
  assert.ok(t.every((p) => Math.hypot(p.x, p.z) <= LOW));
  assert.equal(run([area('grass', sq(-90, -90, 90, 90)), area('park', sq(-90, -90, 90, 90))]).length, 0);
});
test('przebudowa po przejechaniu nie przesuwa drzew', () => {
  const land = [area('wood', sq(-60, -60, 60, 60))], a = run(land), g = plant([area('wood', sq(-60, -60, 60, 60))], (x, y) => [x - 40, -y], [-40, 0]); let r; while (!(r = g.next()).done);
  const key = (p, dx) => `${(p.x + dx).toFixed(3)},${p.z.toFixed(3)},${p.shape},${p.tall.toFixed(3)}`;
  assert.deepEqual(new Set(a.map((p) => key(p, 0))), new Set(r.value.map((p) => key(p, 40))));
});
test('cięcie na granicy kafla nie jest brzegiem lasu', () => assert.ok(edgeDistance(1, 0, [[[0, -50], [0, 50], [80, 51], [81, -49], [0, -50]]]) > 40));
