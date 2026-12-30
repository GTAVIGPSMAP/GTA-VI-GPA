import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drivePath, poseAt, gridFrom, createYaw, covers } from '../../drivepath.js';
const wrap = (a) => ((a % 360) + 540) % 360 - 180;
function sample(line, from, to, step = 4) { const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const out = []; for (let d = from; d < Math.min(to, cum.at(-1)); d += step) { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1]); out.push([line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]); } return out; }
// ile stopni na metr skręca auto i jak bardzo rzuca je w bok względem kierunku jazdy
function ride(P, a, b) { let turn = 0, slip = 0, prev = null; for (let d = a; d < b; d += 0.25) { const q = poseAt(P, d); if (prev) { turn = Math.max(turn, Math.abs(wrap(q.heading - prev.heading)) * 4); const mx = q.p[0] - prev.p[0], mz = q.p[1] - prev.p[1], l = Math.hypot(mx, mz); if (l > 0.05) slip = Math.max(slip, Math.abs(wrap(Math.atan2(mx, -mz) * 180 / Math.PI - q.heading))); } prev = q; } return { turn, slip }; }
test('skręt pod kątem prostym: łuk zamiast załamania, w prawo i w lewo', () => {
  for (const k of [1, -1]) { const line = [[0, 0], [0, -100], [k * 100, -100]], pts = sample(line, 0, 200), P = drivePath(pts, pts.map(() => 1.6), 0), r = ride(P, 10, 170); assert.ok(r.turn < 13, 'stopni na metr ' + r.turn); assert.ok(r.slip < 6, 'rzut w bok ' + r.slip); assert.ok(Math.abs(wrap(poseAt(P, 60).heading)) < 0.5 && Math.abs(wrap(poseAt(P, 150).heading - k * 90)) < 0.5); assert.ok(Math.abs(poseAt(P, 40).p[0] - 1.6) < 0.05); }
});
test('rondo z kanciastej linii: bez szarpnięć', () => {
  const ring = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 - i * Math.PI / 5; return [Math.cos(a) * 14, -100 + Math.sin(a) * -0 - 14 + -Math.sin(-a) * 14]; }), line = [[0, 0], [0, -86], ...ring.slice(1).map((p, i) => [14 * Math.sin((i + 1) * Math.PI / 5), -100 + 14 * Math.cos((i + 1) * Math.PI / 5)]), [0, -200]], pts = sample(line, 0, 230), P = drivePath(pts, pts.map((_, i) => i < 21 ? 1.6 : i < 33 ? 0.4 : 1.6), 0), r = ride(P, 10, 190); assert.ok(r.turn < 14 && r.slip < 7, JSON.stringify(r));
});
test('przeliczenie toru w trakcie jazdy nie przesuwa auta', () => {
  const line = [[0, 0], [0, -100], [100, -100], [100, -300]], full = (at) => { const f = gridFrom(at, 30), p = sample(line, f, 400); return drivePath(p, p.map(() => 1.6), f); }, A = full(61), B = full(97), a = poseAt(A, 99), b = poseAt(B, 99); assert.ok(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 0.05 && Math.abs(wrap(a.heading - b.heading)) < 0.3); assert.ok(covers(B, 99) && !covers(B, 20));
});
test('kamera dochodzi do kierunku bez przeskoku przez północ', () => { const y = createYaw(); y.set(350); let max = 0, p = 350; for (let i = 0; i < 180; i++) { const v = y.step(20, 1 / 60); max = Math.max(max, Math.abs(wrap(v - p))); p = v; } assert.ok(max < 1.2 && Math.abs(wrap(p - 20)) < 0.1); });
