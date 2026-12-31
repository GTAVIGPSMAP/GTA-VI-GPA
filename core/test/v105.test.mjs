import test from 'node:test';
import assert from 'node:assert/strict';
import { blankness, tileBox, tileUrl } from '../../ground.js';
import { lookFor } from '../../landmarks.js';
const px = (f) => Uint8ClampedArray.from({ length: 576 * 4 }, (_, i) => i % 4 === 3 ? 255 : f(i >> 2));
test('pusty kafel zdjęcia nie zakrywa dobrego', () => {
  assert.equal(blankness(px(() => 255)), 'pusty'); assert.equal(blankness(px(() => 128)), 'pusty');
  assert.equal(blankness(px((i) => i < 200 ? 255 : 60 + i % 90)), 'czesc'); assert.equal(blankness(px((i) => 40 + i % 150)), '');
});
test('adres kafla: numer albo prostokąt w metrach', () => {
  assert.equal(tileUrl('a/{z}/{x}/{y}', 3, 4, 5), 'a/3/4/5');
  const b = tileBox(1, 1, 0).split(',').map(Number); assert.ok(Math.abs(b[0]) < 1e-6 && Math.abs(b[1]) < 1e-6 && b[2] > 2e7 && b[3] > 2e7);
});
test('pływalnia w Knurowie ma swój wygląd w każdej części', () => {
  assert.equal(lookFor([-990, 650], [[-1e4, 0], [-1e4, 1], [-1e4 + 1, 1]], 6, 300, 'way/152329234').style, 'sport');
  assert.equal(lookFor([-990, 650], [[-1e4, 0], [-1e4, 1], [-1e4 + 1, 1]], 6, 300, 'way/1'), null);
});
