import { test } from 'node:test';
import assert from 'node:assert/strict';
import { districts, estateOf } from '../../districts.js';
const O = [21, 52.2], toLL = (q) => [O[0] + q[0] / 68400, O[1] - q[1] / 111300];
const B = (x, z, len, wid, h, tags = {}, type = '') => ({ p: [[x - len / 2, z - wid / 2], [x + len / 2, z - wid / 2], [x + len / 2, z + wid / 2], [x - len / 2, z + wid / 2]], c: [x, z], a: len * wid, h, type, tags, ok: true, o: { len, wid, size: len * wid, u: [1, 0] } });
test('style okolic: płyta, kamienice, nowe osiedle; domki i niepewne bez zmian', () => {
  const slabs = [B(0, 0, 60, 11, 15), B(0, 70, 60, 11, 15), B(90, 0, 60, 11, 30)], m = districts(slabs, toLL); assert.ok(slabs.every((b) => m.get(b)?.style === 'plyta')); assert.equal(m.get(slabs[0]).wall, m.get(slabs[1]).wall);
  const row = []; for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) row.push(B(i * 18, k * 26, 18, 14, 14)); const r = districts(row, toLL); assert.ok(row.filter((b) => r.get(b)?.style === 'kamienica').length > 40);
  const n = B(300, 300, 40, 18, 14, { start_date: '2015' }), house = B(500, 0, 12, 10, 7), brick = B(600, 0, 40, 11, 10, { 'building:material': 'brick' }), low = { ...B(700, 0, 60, 11, 15), ok: false }, z = districts([n, house, brick, low], toLL);
  assert.equal(z.get(n).style, 'nowe'); assert.equal(z.get(house), undefined); assert.equal(z.get(brick).style, 'cegla'); assert.equal(z.get(low), undefined);
});
test('barwa osiedla nie zależy od tego, skąd przyjechaliśmy', () => { const at = [10, 20], b = B(at[0], at[1], 60, 11, 15), a = districts([b], toLL).get(b), O2 = [O[0] + 0.003, O[1] - 0.001], c = B((O[0] + at[0] / 68400 - O2[0]) * 68400, -(O[1] - at[1] / 111300 - O2[1]) * 111300, 60, 11, 15), d = districts([c], (q) => [O2[0] + q[0] / 68400, O2[1] - q[1] / 111300]).get(c); assert.equal(a.wall, d.wall); assert.equal(estateOf([21, 52]).length, 2); });
