import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuality } from '../../quality.js';
import { crop, slimElements, createAreaLoader } from '../../area.js';
import { createCache } from '../../buildings/cache.js';
const L = [{ dpr: 2 }, { dpr: 1.6 }, { dpr: 1.25 }], sq = (lon, lat) => [[lon, lat], [lon + 1e-4, lat], [lon + 1e-4, lat + 1e-4], [lon, lat]];
test('jakość: schodzi, gdy klatki albo karta nie nadążają, i nie skacze w górę i w dół', () => {
  const q = createQuality(L);
  for (let i = 0; i < 40; i++) q.frame(100);
  assert.equal(q.level, 2);
  for (let i = 0; i < 3000; i++) q.frame(16);
  assert.equal(q.level, 2); // 48 s to za mało po spowolnieniu
  for (let i = 0; i < 12000; i++) q.frame(16);
  assert.ok(q.level < 2);
  const g = createQuality(L); for (let i = 0; i < 20; i++) g.latency(150);
  for (let i = 0; i < 200; i++) g.frame(16);
  assert.equal(g.level, 2);
  const lpm = createQuality(L); for (let i = 0; i < 2000; i++) lpm.frame(33);
  assert.equal(lpm.level, 1); // tryb oszczędzania baterii (30 kl./s) nie obniża jakości
});
test('okolica: tylko bliskie budynki i wysokie sylwetki, zwykłe domy nie dublują się w OSM', async () => {
  const o = [18.667, 50.22], b = (id, dlat, h) => ({ id, ring: sq(o[0], o[1] + dlat), h, levels: 0, kind: '', tags: {}, measured: false });
  const c = crop([b('a', 0.001, 5), b('b', 0.007, 30), b('c', 0.007, 5), b('d', 0.02, 40)], o);
  assert.deepEqual([c.near.map((x) => x.id), c.far.map((x) => x.id)], [['a'], ['b']]);
  const e = (tags) => ({ type: 'way', tags });
  assert.equal(slimElements([e({ building: 'house', 'addr:street': 'X' }), e({ building: 'yes', shop: 'mall' }), e({ building: 'church' }), e({ highway: 'primary' })]).length, 3);
  const src = (list) => ({ load: async () => ({ buildings: list, covered: true, partial: list.length > 0, note: '' }) });
  const load = createAreaLoader({ cache: createCache({ idb: null }), fetchText: async () => JSON.stringify({ elements: [e({ building: 'house' }), e({ highway: 'primary' })] }), providers: { geoportal: src([]), osm: src([b('a', 0.001, 5)]), overture: src([]), mapbox: src([]) } });
  const r = await load({ origin: o, query: 'q' });
  assert.deepEqual([r.elements.length, r.prepared.buildings.length, r.prepared.complete], [1, 1, true]);
});
