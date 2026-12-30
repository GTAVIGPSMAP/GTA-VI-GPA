import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// clock.js używa three.js, więc sprawdzamy same obliczenia
const src = readFileSync(new URL('../../clock.js', import.meta.url), 'utf8').replace(/^import .*$/m, '').replace(/export /g, '') + '\nexport {ROMAN,towerTime,hands};', C = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
test('zegar na wieży: czas polski zimą i latem, wskazówki i rzymskie cyfry', () => {
  assert.deepEqual(C.towerTime(new Date('2026-12-30T22:50:00Z')), { h: 23, m: 50 }); assert.deepEqual(C.towerTime(new Date('2026-07-01T12:05:00Z')), { h: 14, m: 5 }); assert.deepEqual(C.towerTime(new Date('2026-12-30T23:00:00Z')), { h: 0, m: 0 });
  const a = C.hands({ h: 15, m: 0 }); assert.ok(Math.abs(a.hour - Math.PI / 2) < 1e-9 && a.minute === 0); assert.ok(Math.abs(C.hands({ h: 6, m: 30 }).hour - Math.PI * 13 / 12) < 1e-9); assert.deepEqual([C.ROMAN[0], C.ROMAN[4], C.ROMAN[9]], ['XII', 'IV', 'IX']);
});
