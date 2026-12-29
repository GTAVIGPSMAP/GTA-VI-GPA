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

test('ruch symulowany nie wjeżdża na aktywną trasę', async () => {
  const { createSim } = await import('../../trafficsim.js');
  let n = 0;
  const ways = [way([[0, -300], [0, 0], [0, 300]]), way([[-300, 0], [0, 0], [300, 0]]), way([[60, -300], [60, 0], [60, 300]])];
  const sim = createSim(ways, () => ((n += 0.137) % 1), 6);
  const route = [[0, -300], [0, 300]];
  for (let i = 0; i < 600; i++) for (const c of sim.step(0.1, [0, 0], route)) assert.ok(Math.abs(c.p[0]) > 8, String(c.p));
});

test('symulowane auta nie przenikają się', async () => {
  const { createSim } = await import('../../trafficsim.js');
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const line = (f) => [-200, -100, 0, 100, 200].map(f);
  const sim = createSim([way(line((v) => [v, 0])), way(line((v) => [0, v])), way(line((v) => [v, 100])), way(line((v) => [100, v]))], rnd, 8);
  for (let i = 0; i < 3000; i++) {
    const cars = sim.step(0.05, [-50, -50]);
    for (const a of cars) for (const b of cars) if (a !== b) assert.ok(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) > 1.8, `krok ${i}`);
  }
});

test('nazwa ulicy: ta, po której jedziesz, nie poprzeczna', async () => {
  const { streetName } = await import('../../street.js');
  const way = (name, g) => ({ type: 'way', tags: { highway: 'residential', name }, geometry: g.map(([lon, lat]) => ({ lon, lat })) });
  const els = [way('Dworcowa', [[18.67, 50.2], [18.67, 50.21]]), way('Poprzeczna', [[18.669, 50.205], [18.671, 50.205]])];
  assert.equal(streetName(els, [18.67002, 50.20501], 0), 'Dworcowa');
  assert.equal(streetName(els, [18.68, 50.205], 0), null);
});
