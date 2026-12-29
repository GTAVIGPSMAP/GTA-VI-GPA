import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeSignals, roundaboutEntries, roundaboutSvg } from '../../roadside.js';

const way = (pts, extra = {}) => ({ pts, w: 6.6, oneway: false, reversed: false, ...extra });
// skrzyżowanie w (0,0): droga północ–południe i wschód–zachód
const ways = [way([[0, 60], [0, 12], [0, 0], [0, -12], [0, -60]]), way([[-60, 0], [0, 0], [60, 0]])];

test('sygnalizator stoi po prawej, poza jezdnią, przed skrzyżowaniem', () => {
  const [s] = placeSignals([{ p: [0, 12] }], ways); // nadjeżdżamy z południa, jedziemy na północ
  assert.ok(s.p[0] > 3.3 && Math.abs(s.p[1] - 12) < 0.1, String(s.p));
  assert.deepEqual(s.u, [0, -1]);
});
test('kilka węzłów na jednym wlocie daje jeden słup, przeciwny wlot osobny', () => {
  const out = placeSignals([{ p: [0, 12] }, { p: [0, 12] }, { p: [0, -12] }], ways);
  assert.equal(out.length, 2);
  assert.ok(out[1].p[0] < -3.3);
});
test('dwie jezdnie obok siebie: słup nie ląduje na drugiej', () => {
  const dual = [way([[0, 60], [0, 0]], { oneway: true }), way([[5.5, -60], [5.5, 60]], { oneway: true })];
  assert.equal(placeSignals([{ p: [0, 0] }], dual).length, 0);
});
test('znak ronda przed wlotem, po prawej; wyjazd bez znaku', () => {
  const ring = [[0, -10], [10, 0], [0, 10], [-10, 0]];
  const enter = way([[0, 60], [0, 10]], { oneway: true }), exit = way([[10, 0], [60, 0]], { oneway: true });
  const out = roundaboutEntries(ring, [enter, exit], [enter, exit]);
  assert.equal(out.length, 1);
  assert.ok(out[0].p[0] > 3.3 && out[0].p[1] > 10);
  assert.match(roundaboutSvg(2), />2</);
});
test('wiata stacji nie stoi na jezdni', async () => {
  const { stationSpot } = await import('../../roadside.js');
  const street = [way([[0, -60], [0, 60]])];
  const s = stationSpot([3, 0], street);
  assert.ok(Math.abs(s.c[0]) - 6.5 >= 4.2, String(s.c));
});
test('obiekt z jezdni jest odsuwany, z pobocza zostaje', async () => {
  const { pushOff } = await import('../../roadside.js');
  const q = pushOff([1, 0], [way([[0, -50], [0, 50]])], 2);
  assert.ok(q[0] > 5.3, String(q));
  assert.deepEqual(pushOff([20, 0], [way([[0, -50], [0, 50]])], 2), [20, 0]);
});
test('ruch trzyma się prawego pasa i nie wjeżdża w kierowcę', async () => {
  const { createSim } = await import('../../trafficsim.js');
  let n = 0;
  const sim = createSim([way([[0, 300], [0, -300]], { w: 7, oneway: true, lanes: 2 })], () => ((n += 0.137) % 1), 5);
  let cars = [];
  for (let i = 0; i < 300; i++) cars = sim.step(0.1, [1.75, 0]);
  assert.ok(cars.length > 0);
  assert.ok(cars.every((c) => Math.abs(c.p[0] - 1.75) < 0.01 && Math.hypot(c.p[0] - 1.75, c.p[1]) > 6));
});
