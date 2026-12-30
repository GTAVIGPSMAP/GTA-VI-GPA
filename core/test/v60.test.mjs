import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extract, encodeTrees } from '../../narzedzia/drzewa.js';
import { createPhotos, pickPhotos } from '../../photos.js';
import W, { photosFrom } from '../../worker/zgloszenia/index.js';
const box = (x, y, r, z) => `${x - r} ${y - r} ${z} ${x + r} ${y - r} ${z} ${x + r} ${y + r} ${z} ${x - r} ${y + r} ${z} ${x - r} ${y - r} ${z}`;
const stem = (i, x, y, h) => `<core:cityObjectMember><veg:SolitaryVegetationObject gml:id="ID_${i}"><gen:doubleAttribute name="h_nmt"><gen:value>220</gen:value></gen:doubleAttribute><veg:height uom="m">${h}</veg:height><gml:Polygon gml:id="root-ID_Veg-${i}"><gml:posList>${box(x, y, 0.2, 220)}</gml:posList></gml:Polygon></veg:SolitaryVegetationObject></core:cityObjectMember>`;
const crown = (i, x, y, r) => `<core:cityObjectMember><veg:SolitaryVegetationObject gml:id="ID_${i}-1"><veg:height uom="m">5</veg:height><gml:posList>${box(x, y, r, 224)}</gml:posList><gml:posList>${box(x, y, r * 0.5, 230)}</gml:posList></veg:SolitaryVegetationObject></core:cityObjectMember>`;
test('drzewa GUGiK: z paczki ZIP zostają pnie z wysokością i koroną', async () => {
  const d = mkdtempSync(join(tmpdir(), 'dz-')); let a = '', b = ''; for (let i = 0; i < 400; i++) { a += stem(i, 471000 + i * 7, 268000, 8.4) + crown(i, 471000 + i * 7 + 0.3, 268000.2, 2.5); } b = stem('x', 472000, 269000, 12) + stem('maly', 472100, 269000, 1.2);
  writeFileSync(join(d, '2466_a.gml'), '<core:CityModel>' + a + '</core:CityModel>'); writeFileSync(join(d, '2466_b.gml'), '<core:CityModel>' + b + '</core:CityModel>'); writeFileSync(join(d, 'opis.txt'), 'x');
  execFileSync('python3', ['-c', "import zipfile,sys;z=zipfile.ZipFile('2466.zip','w',zipfile.ZIP_DEFLATED);[z.write(f) for f in('2466_a.gml','2466_b.gml','opis.txt')];z.close()"], { cwd: d });
  let last = 0; const f = new File([readFileSync(join(d, '2466.zip'))], '2466.zip'), r = await extract(f, (p) => { last = p; }); assert.equal(last, 1); assert.equal(r.trees.length, 401); assert.deepEqual(Object.values(r.trees[1]).map((v) => +v.toFixed(1)), [471007, 268000, 8.4, 2.5]); assert.equal(r.trees.at(-1).r, 0);
  const v = new DataView(encodeTrees({ kod: '2466' }, r.trees)), j = JSON.parse(new TextDecoder().decode(new Uint8Array(v.buffer, 8, v.getUint32(4, true)))); assert.deepEqual(j, { kod: '2466', n: 401 }); assert.equal(v.getUint32(8 + v.getUint32(4, true) + 12, true), 4710070);
  await assert.rejects(extract(new File([readFileSync(join(d, '2466.zip')).subarray(0, 500)], 'x.zip')), /cały plik/);
});
test('zdjęcia: blisko, w stronę celu, nowsze; serwer nie oddaje klucza', async () => {
  const at = [18.67, 50.21], now = Date.UTC(2026, 11, 30), P = (dx, dy, angle, y) => ({ ll: [18.67 + dx / 71400, 50.21 + dy / 111000], angle, t: Date.UTC(y, 5, 1), full: 'https://x/' + dx + dy + angle, thumb: 'https://x', author: 'a', link: '#' });
  const l = pickPhotos([P(0, -30, 180, 2024), P(0, -30.5, 0, 2024), P(20, 0, 270, 2015), P(500, 0, 270, 2026), { ll: at, full: 'javascript:1', t: 0 }], at, now); assert.deepEqual(l.map((p) => p.angle), [0, 270]);
  const raw = { data: [{ id: '1', thumb_256_url: 'https://t', thumb_1024_url: 'https://f', captured_at: 5, compass_angle: 9, geometry: { coordinates: [18.67, 50.21] }, creator: { username: 'jan' } }, { id: 'x"', thumb_256_url: 'a', thumb_1024_url: 'b', geometry: { coordinates: [1, 1] } }] }; assert.equal(photosFrom(raw).length, 1); assert.equal(photosFrom(raw)[0].link, 'https://www.mapillary.com/app/?pKey=1');
  let n = 0; const off = createPhotos({ url: 'u', getJson: async () => { n++; throw Object.assign(Error('x'), { status: 503 }); } }); await off.near(at); await off.near([18, 50]); assert.equal(n, 1);
});
test('zdjęcia: bez klucza serwer mówi, że funkcja jest wyłączona', async () => {
  const st = { bind: () => st, run: async () => ({ meta: { changes: 1 } }), first: async () => ({ v: 's', n: 0 }), all: async () => ({ results: [] }) }, env = { ORIGINS: 'https://a.pl', DB: { prepare: () => st, batch: async () => {} } }, g = (e) => W.fetch(new Request('https://w/zdjecia/18.6700/50.2100', { headers: { Origin: 'https://a.pl' } }), e);
  assert.equal((await g(env)).status, 503); const real = globalThis.fetch; let asked = ''; globalThis.fetch = async (u) => { asked = String(u); return Response.json({ data: [] }); }; const r = await g({ ...env, MAPILLARY: 'MLY|1|abc' }); globalThis.fetch = real; assert.equal(r.status, 200); assert.ok(asked.includes('bbox=') && !(await r.text()).includes('MLY'));
});
