import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../sun.js', import.meta.url), 'utf8').replace(/^import .*$/m, '').replace(/^export const SIZE[\s\S]*$/m, '');
const { sunAt, sunVector, sunPower } = await import('data:text/javascript,' + encodeURIComponent(src));
const at = [18.67, 50.22];
test('słońce: południe na południu, rano na wschodzie, zimą nisko', () => {
  const noon = sunAt(new Date('2026-06-21T10:45:00Z'), at), dawn = sunAt(new Date('2026-06-21T05:00:00Z'), at), winter = sunAt(new Date('2026-12-21T10:45:00Z'), at);
  assert.ok(Math.abs(noon.az - 180) < 5 && noon.el > 61 && noon.el < 65, JSON.stringify(noon));
  assert.ok(dawn.az > 60 && dawn.az < 100); assert.ok(winter.el > 14 && winter.el < 18);
  assert.ok(sunAt(new Date('2026-12-31T22:00:00Z'), at).el < -40);
});
test('kierunek w układzie miasta: x wschód, z południe', () => {
  const s = sunVector({ el: 45, az: 180 }), e = sunVector({ el: 45, az: 90 });
  assert.ok(s[2] > .7 && Math.abs(s[0]) < 1e-9); assert.ok(e[0] > .7 && Math.abs(e[2]) < 1e-9);
  assert.ok(sunVector({ el: 2, az: 90 })[1] > .18);
});
test('chmury, noc i tunel gaszą cienie', () => {
  assert.equal(sunPower({ name: 'midday' }, 40), 1); assert.equal(sunPower({ name: 'night' }, -10), 0); assert.equal(sunPower({ name: 'tunnel' }, 40), 0);
  assert.ok(sunPower({ name: 'midday', weather: { cloud: 1, wet: 0, fog: 0 } }, 40) < .1);
});
