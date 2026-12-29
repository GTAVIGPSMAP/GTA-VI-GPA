import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { tileId } from '../../buildings/pmtiles.js';
import { overtureProvider } from '../../buildings/providers/overture.js';
import { createBuildings } from '../../buildings/index.js';
import { createCache } from '../../buildings/cache.js';
import { tileOf, cornerOf } from '../../buildings/tiles.js';

const vi = (n) => { const o = []; do { o.push((n % 128) | (n >= 128 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
const len = (f, d) => [...vi(f * 8 + 2), ...vi(d.length), ...d], str = (s) => [...Buffer.from(s)], zz = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
const dbl = (n) => { const b = Buffer.alloc(8); b.writeDoubleLE(n); return [...b]; };
// kafel z jednym budynkiem 40×20 jednostek, wysokość 17,5 m i 5 pięter
function mvt(x, y) {
  const geom = [9, zz(x), zz(y), 26, zz(40), 0, 0, zz(20), zz(-40), 0, 15].flatMap(vi);
  const feat = [...len(2, [0, 0, 1, 1, 2, 2, 3, 3]), ...vi(3 * 8), 3, ...len(4, geom)];
  const layer = [...vi(15 * 8), 2, ...len(1, str('building')), ...len(2, feat), ...['id', 'height', 'num_floors', 'class'].flatMap((k) => len(3, str(k))),
    ...len(4, len(1, str('b1'))), ...len(4, [...vi(3 * 8 + 1), ...dbl(17.5)]), ...len(4, [...vi(5 * 8), 5]), ...len(4, len(1, str('apartments'))), ...vi(5 * 8), ...vi(4096)];
  return gzipSync(Buffer.from(len(3, layer)));
}
const dir = (es) => gzipSync(Buffer.from([...vi(es.length), ...es.flatMap((e, i) => vi(e.id - (i ? es[i - 1].id : 0))), ...es.flatMap((e) => vi(e.run)), ...es.flatMap((e) => vi(e.len)), ...es.flatMap((e) => vi(e.at + 1))]));
// archiwum: spis główny → liść → kafel
function archive(z, x, y, tile) {
  const leaf = dir([{ id: tileId(z, x, y), run: 1, len: tile.length, at: 0 }]), root = dir([{ id: 0, run: 0, len: leaf.length, at: 0 }]);
  const h = Buffer.alloc(127); h.write('PMTiles'); h[7] = 3;
  [[8, 127], [16, root.length], [40, 127 + root.length], [48, leaf.length], [56, 127 + root.length + leaf.length], [64, tile.length]].forEach(([o, v]) => h.writeBigUInt64LE(BigInt(v), o));
  h[97] = 2; h[98] = 2; h[99] = 1; h[101] = 14;
  return Buffer.concat([h, root, leaf, tile]);
}
const at = [18.667, 50.22], [tx, ty] = tileOf(...at, 14), file = archive(14, tx, ty, mvt(1000, 2000));
const config = { url: 'u/{wersja}', catalog: 'c', version: 'stara' };
const make = (over = {}) => {
  const asked = [];
  return { asked, p: overtureProvider({ cache: createCache({ idb: null }), config, json: async () => ({ latest: 'nowa' }), range: async (u, a, l) => { asked.push(u); const b = file.subarray(a, a + l); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, ...over }) };
};

test('numer kafla zgodny z przykładami autorów PMTiles', () => {
  assert.deepEqual([tileId(0, 0, 0), tileId(1, 0, 0), tileId(1, 0, 1), tileId(1, 1, 1), tileId(1, 1, 0), tileId(2, 0, 0)], [0, 1, 2, 3, 4, 5]);
  assert.equal(tileId(8, 40, 87), 36052);
  assert.equal(tileId(11, 285, 1311), 2578427);
});
test('Overture: budynek z pliku z obrysem, wysokością i rodzajem', async () => {
  const { p, asked } = make(), r = await p.load(at);
  assert.equal(r.buildings.length, 1);
  const b = r.buildings[0], [w, n] = cornerOf(tx, ty, 14), [e] = cornerOf(tx + 1, ty, 14);
  assert.deepEqual([b.id, b.h, b.levels, b.kind, b.src], ['b1', 17.5, 5, 'apartments', 'overture']);
  assert.ok(Math.abs(b.ring[0][0] - (w + ((e - w) * 1000) / 4096)) < 2e-6 && b.ring[0][1] < n);
  const before = asked.length;
  await p.load(at);
  assert.equal(asked.length, before); // drugi raz bez sieci
  assert.ok(asked.every((u) => u === 'u/nowa'));
});
test('Overture: gdy najnowszej wersji jeszcze nie ma, bierze znaną', async () => {
  const good = make();
  const { p } = make({ range: async (u, a, l) => { if (u === 'u/nowa') throw Error('HTTP 404'); const b = file.subarray(a, a + l); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } });
  assert.match((await p.load(at)).note, /stara/);
  assert.match((await good.p.load(at)).note, /nowa/);
});
test('auto: Overture dokłada wysokość do budynku z OSM', async () => {
  const { p } = make(), o = (await p.load(at)).buildings[0];
  const osm = { load: async () => ({ buildings: [{ ...o, id: 'o', h: 0, levels: 0, kind: '', src: 'osm', tags: { building: 'yes' } }], covered: true, partial: true, note: '' }) };
  const none = { load: async () => ({ buildings: [], covered: false, partial: false, note: '' }) };
  const s = createBuildings({ providers: { geoportal: none, osm, overture: p, mapbox: none } }), r = await s.load(at, {});
  assert.deepEqual([r.used, r.buildings.length, r.buildings[0].h, r.buildings[0].src], ['osm+overture', 1, 17.5, 'osm']);
  assert.match(s.describe(), /ze znaną wysokością 1/);
});
