import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ui from '../../drive-ui.js';
import { pitchedRoof, rectangles, inset } from '../../roofs.js';
import { cumulative } from '../../lib/geo.js';

test('HUD: minimum na prostej, rozwija się 300–500 m przed manewrem lub alertem, bez migania', () => {
  assert.equal(ui.hudStage({ toTurn: 2000, speed: 14 }), 'cruise');
  assert.equal(ui.hudStage({ toTurn: 290, speed: 5 }), 'prepare');
  assert.equal(ui.hudStage({ toTurn: 499, speed: 39 }), 'prepare');
  assert.equal(ui.hudStage({ toTurn: 540, speed: 39 }), 'cruise');
  assert.equal(ui.hudStage({ toTurn: 540, speed: 39, prev: 'prepare' }), 'prepare');
  assert.equal(ui.hudStage({ toTurn: 5000, speed: 14, alertIn: 250 }), 'prepare');
  assert.equal(ui.hudStage({ toTurn: 50, speed: 14 }), 'now');
});
test('pasy: używane podświetlone, bez danych pusto', () => {
  const step = { intersections: [{ lanes: [{ valid: false, active: false, indications: ['left'] }, { valid: true, active: true, valid_indication: 'right', indications: ['straight', 'right'] }] }] };
  const l = ui.lanesOf(step);
  assert.deepEqual(l.map((x) => x.use), [false, true]);
  assert.equal((ui.lanesHtml(l).match(/lane use/g) || []).length, 1);
  assert.deepEqual(ui.lanesOf({ intersections: [{}] }), []);
});
test('korki: odcinki, płynny kolor, rosnące progi gradientu', () => {
  const f = ui.flowOf([{ annotation: { distance: [100, 100, 200, 100], congestion_numeric: [5, null, 80, 10] } }]);
  assert.deepEqual(f, [{ from: 0, to: 200, v: 0 }, { from: 200, to: 400, v: 0.8 }, { from: 400, to: 500, v: 0 }]);
  assert.ok(Math.abs(ui.flowAt(f, 199.99) - ui.flowAt(f, 200.01)) < 0.01);
  assert.equal(ui.flowAt(f, 300), 0.8);
  const g = ui.flowGradient(f, 500), p = g.slice(3).filter((_, i) => i % 2 === 0);
  assert.ok(p.every((v, i) => !i || v > p[i - 1]));
  assert.equal(ui.flowGradient(ui.flowOf([{ annotation: { distance: [10] } }]), 10), null);
  assert.ok(ui.arrowSpeed(0) > ui.arrowSpeed(0.8) && ui.arrowSpeed(1) > 0);
  assert.deepEqual(ui.jamAhead(f, 50), { in: 150, length: 200, v: 0.8 });
  assert.equal(ui.jamAhead(f, 450), null);
  assert.equal(ui.flowOf([{ annotation: { distance: [10], congestion: ['heavy'] } }])[0].v, 0.7);
});
test('radar: zakręt mieści się w zasięgu, punkty spoza okienka trafiają na krawędź', () => {
  assert.ok(ui.radarReach({ speed: 10, toTurn: 400 }) > 400);
  const me = [18.67, 50.21], z = ui.radarZoom(200, 72, me[1]), box = [168, 112], c = [84, 80];
  const n = ui.radarSpot([18.67, 50.21 + 100 / 110574], me, 0, z, box, c);
  assert.ok(Math.abs(n.x - 84) < 0.1 && Math.abs(80 - n.y - 36) < 0.5 && !n.edge);
  const e = ui.radarSpot([18.7, 50.21], me, 90, z, box, c); // na wschód, jedziemy na wschód: u góry
  assert.ok(e.edge && Math.abs(e.y - 9) < 0.1 && Math.abs(e.x - 84) < 0.5);
});
test('ostrzeżenia: fotoradar przy trasie tak, przejazd na sąsiedniej drodze nie', () => {
  const line = [[18.67, 50.2], [18.67, 50.22]], n = (id, lon, lat, tags) => ({ id, lon, lat, tags });
  const a = ui.alertsOn([n(1, 18.6702, 50.21, { highway: 'speed_camera', maxspeed: '50' }), n(2, 18.6703, 50.215, { railway: 'level_crossing' }), n(3, 18.67, 50.216, { railway: 'level_crossing' })], line, cumulative(line));
  assert.deepEqual(a.map((x) => [x.id, x.camera, x.limit]), [[1, true, 50], [3, false, null]]);
});
const area = (f) => { let s = 0; for (let i = 1; i < f.length - 1; i++) { const [a, b, c] = [f[0], f[i], f[i + 1]]; s += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2; } return s; };
test('dach: prostokąt i L z koszem, nieregularny wielospadowy, wklęsły bez dachu spadzistego', () => {
  const R = [[0, 0], [12, 0], [12, 8], [0, 8]], g = pitchedRoof(R, [1, 0], { y: 6, over: 0 });
  assert.equal(g.faces.length, 2); assert.equal(g.gables.length, 2);
  assert.ok(Math.abs(g.faces.reduce((s, f) => s + area(f.p), 0) - 96) < 1e-6); // połacie kryją cały rzut
  const h = pitchedRoof(R, [1, 0], { y: 6, over: 0, hip: true });
  assert.equal(h.gables.length, 0);
  assert.ok(Math.abs(h.faces.reduce((s, f) => s + area(f.p), 0) - 96) < 1e-6);
  const L = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 18], [0, 18]];
  assert.equal(rectangles(L, [1, 0]).length, 2);
  assert.equal(pitchedRoof(L, [1, 0], { y: 5 }).gables.length, 3);
  const odd = pitchedRoof([[0, 0], [12, 2], [14, 10], [6, 15], [-2, 8]], [1, 0], { y: 0, over: 0 });
  assert.equal(odd.faces.length, 5);
  assert.equal(pitchedRoof([[0, 0], [20, 3], [9, 7], [14, 19], [-3, 11]], [1, 0], { y: 0 }), null);
  assert.ok(odd.faces.every((f) => f.p.every((q) => q.every(Number.isFinite))));
});
test('attyka: obrys wsunięty do środka o zadaną odległość', () => {
  assert.deepEqual(inset([[0, 0], [10, 0], [10, 10], [0, 10]], 1), [[1, 1], [9, 1], [9, 9], [1, 9]]);
});

test('krótki opis manewru mieści się na karcie nad radarem', () => {
  const s = (type, modifier, exit) => ui.shortTurn({ type, modifier, exit });
  assert.deepEqual([s('turn', 'right'), s('turn', 'sharp left'), s('roundabout', 'right', 2), s('arrive'), s('off ramp', 'slight right'), s('fork', 'left'), s('continue', 'straight'), s('turn', 'uturn')], ['Skręć w prawo', 'Ostro w lewo', 'Rondo, 2. zjazd', 'Cel podróży', 'Zjedź w prawo', 'Trzymaj się lewej', 'Jedź prosto', 'Zawróć']);
});
