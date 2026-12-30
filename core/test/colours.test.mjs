import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colourIn, frame, toPixels, roofColours } from '../../roofcolor.js';
import { brandOf, isShop } from '../../brands.js';
const paint = (w, f) => { const d = new Uint8ClampedArray(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) d.set([...f(x, y), 255], (y * w + x) * 4); return d; };
const sq = [[20, 20], [60, 20], [60, 60], [20, 60]], rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
test('dach: czerwony mimo cienia i drzewa, zasłonięty koronami zostaje bez koloru', () => {
  const c = rgb(colourIn(paint(80, (x, y) => x < 32 ? [40, 20, 18] : y > 50 ? [60, 90, 50] : [170, 70, 55]), 80, 80, sq));
  assert.ok(c[0] > 150 && c[1] < 95 && c[2] < 80, String(c));
  assert.equal(colourIn(paint(80, () => [60, 95, 50]), 80, 80, sq), null);
  assert.equal(colourIn(paint(80, () => [200, 200, 200]), 80, 80, [[200, 200], [240, 200], [240, 240]]), null);
});
test('położenie: budynek trafia we właściwy piksel zdjęcia', async () => {
  const o = [18.67, 50.29], p = toPixels([o], frame(o, 640), 1024)[0];
  assert.ok(Math.abs(p[0] - 512) < 1e-6 && Math.abs(p[1] - 512) < 1e-6);
  const kx = Math.cos(o[1] * Math.PI / 180) * 111319.5, at = (x, y) => [o[0] + x / kx, o[1] + y / 111319.5], ring = [at(300, 200), at(330, 200), at(330, 230), at(300, 230)];
  let asked = '';
  const out = await roofColours(o, [{ id: 'a', ring }], { url: 'x?BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512', picture: async (u) => { asked = u; return { width: 1024, height: 1024, data: paint(1024, (x, y) => x > 740 && x < 790 && y > 310 && y < 360 ? [200, 60, 40] : [90, 90, 90]) }; } });
  assert.match(asked, /WIDTH=1024&HEIGHT=1024/); assert.ok(rgb(out.a)[0] > 180);
});
test('barwy sieci i lokali', () => {
  assert.equal(brandOf({ shop: 'supermarket', name: 'Auchan' }).band, '#d6180b');
  assert.equal(brandOf({ shop: 'doityourself', brand: 'Castorama' }).name, 'Castorama');
  assert.equal(brandOf({ shop: 'mall', name: 'Galeria Orlen Park' }).mall, true);
  assert.equal(brandOf({ shop: 'clothes', name: 'U Basi' }).generic, true);
  assert.equal(brandOf({ office: 'company', name: 'Orlen Projekt' }).name, 'Orlen Projekt');
  assert.deepEqual([isShop({ shop: 'vacant' }), isShop({ office: 'company' }), isShop({ craft: 'carpenter', name: 'Stolarz' })], [false, false, true]);
});
test('sieci: właściwe barwy i tylko we własnej branży', () => {
  const n = (t) => brandOf(t), g = (t) => !!brandOf(t).generic;
  assert.deepEqual([n({ shop: 'supermarket', name: 'Dino' }).bg, n({ shop: 'supermarket', name: 'Dino' }).fg], ['#d50f1e', '#ffffff']);
  assert.ok(g({ shop: 'clothes', name: 'Dino' }) && g({ shop: 'hairdresser', name: 'Agata' }) && g({ shop: 'optician', name: 'Agata Salon Optyczny' }) && g({ shop: 'beauty', name: 'Beauty House' }) && g({ amenity: 'restaurant', name: 'Orange' }) && g({ shop: 'clothes', name: 'House of Bikes' }));
  assert.equal(n({ shop: 'convenience', name: 'Sklep Spożywczy Lewiatan' }).name, 'Lewiatan'); assert.equal(n({ shop: 'convenience', brand: 'Żabka', name: 'Żabka Nano' }).name, 'żabka'); assert.equal(n({ shop: 'convenience', brand: 'Carrefour Express' }).bg, '#1e8a3c');
  assert.equal(n({ amenity: 'bank', name: 'Santander Bank Polska' }).name, 'Erste'); assert.equal(n({ amenity: 'bank', brand: 'Santander Consumer Bank' }).bg, '#ec0000'); assert.equal(n({ amenity: 'bank', brand: 'PKO BP' }).name, 'PKO Bank Polski');
  assert.equal(n({ amenity: 'fuel', brand: 'Orlen' }).name, 'ORLEN'); assert.equal(n({ shop: 'mall', name: 'Galeria Krakowska' }).name, 'Galeria Krakowska'); assert.equal(n({ office: 'insurance', name: 'PZU' }).bg, '#003574'); assert.equal(n({ shop: 'bakery', name: 'Piekarnia Cukiernia Jan Kowalski i Synowie' }).name, 'Piekarnia Cukiernia Jan');
});
