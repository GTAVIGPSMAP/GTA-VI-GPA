import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carLink, carFromHash, publicOwn } from '../../autolink.js';
const own = { name: 'Škoda żółta 🚗', body: 'liftback', len: 4698, width: 1829, height: 1470, base: 2686, paint: '#24395c', wheel: 'y10', rim: '#17181a', tint: true, text: 'OCTAVIA', plate: 'SK 12345', photo: true, side: true, glb: true, glbWheel: 'aero', glbRim: '#d9dbdc', lamp: { x0: .1, x1: .4, y0: .1, y1: .4 }, stamp: 5 };
test('link z autem: wygląd wraca, rzeczy prywatne nie wychodzą', () => {
  const url = carLink('https://x.pl/a/mapbox.html?v=89&debug=1#stare', own), u = new URL(url); assert.equal(u.search, ''); assert.ok(url.length < 400);
  const raw = Buffer.from(u.hash.slice(6), 'base64url').toString(); assert.ok(!/12345|SK /.test(raw));
  const o = carFromHash(u.hash); assert.equal(o.name, 'Škoda żółta 🚗'); assert.deepEqual([o.body, o.len, o.paint, o.wheel, o.rim, o.tint, o.text], ['liftback', 4698, '#24395c', 'aero', '#d9dbdc', true, 'OCTAVIA']);
  assert.deepEqual([o.plate, o.photo, o.side, o.nose, o.glb, o.lamp, o.shape, o.stamp], ['', false, false, false, false, null, null, 0]); assert.deepEqual(publicOwn(o), o);
});
test('link z autem: śmieci i podstępy', () => {
  const enc = (v) => '#auto=' + Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
  for (const bad of ['', null, '#auto=', '#auto=%%%', '#inne=1', enc('nie json'), enc({}), enc([2, 'a', 'sedan']), enc([1, 'a', '__proto__']), '#auto=' + 'A'.repeat(5000)]) assert.equal(carFromHash(bad), null);
  const o = carFromHash(enc([1, '<img onerror=x>', 'sedan', 1e9, 'x', null, 0, 'url(x)', 'constructor', {}, 'tak', 'a'.repeat(99)])); assert.ok(!/[<>]/.test(o.name)); assert.ok(o.len <= 6500 && o.wheel === 'multi' && /^#/.test(o.paint) && !o.tint && o.text.length === 14);
});
