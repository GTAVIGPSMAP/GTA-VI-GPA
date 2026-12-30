import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyBuilding as V } from '../../buildings/verify.js';
import { createAreaLoader } from '../../area.js';
import { createCache } from '../../buildings/cache.js';
import { CONFIG } from '../../config.js';
test('bez height i levels zawsze ta sama niska bryła, niezależnie od rodzaju i wielkości', () => {
  for (const type of ['', 'yes', 'apartments', 'house', 'commercial', 'hospital', 'church']) for (const area of [80, 400, 3000]) for (let i = 0; i < 5; i++) {
    const r = V({ type, area, tags: { building: type || 'yes' } });
    assert.deepEqual([r.mode, r.h, r.windows, r.usedFallback], ['unverified_flat', 4.5, false, true]);
  }
  assert.equal(V({ area: 20 }).h, 2.4); assert.equal(V({ tags: { 'roof:shape': 'gabled' }, area: 90 }).mode, 'unverified_flat');
});
test('kafel Mapboxa nigdy nie daje wysokości', () => assert.deepEqual([V({ src: 'mapbox', h: 38, area: 500 }).h, V({ src: 'mapbox', h: 38 }).mode], [4.5, 'unverified_flat']));
test('potwierdzone dane przechodzą bez zmian', () => {
  assert.deepEqual([V({ tags: { building: 'apartments', 'building:levels': '11' }, area: 600 })].map((r) => [r.mode, r.h, r.levels, r.windows])[0], ['verified_high', 33, 11, true]);
  assert.equal(V({ tags: { building: 'yes', 'building:levels': '10' } }).mode, 'verified_high');
  assert.equal(V({ tags: { building: 'house', height: '7,5' }, area: 120 }).h, 7.5);
  assert.equal(V({ tags: { building: 'yes' }, h: 31, measured: true }).mode, 'verified_high');
  assert.equal(V({ tags: { building: 'hotel', height: '40' }, area: 500 }).h, 40);
});
test('twardy limit mieszkaniówki bez apartments + levels', () => {
  for (const b of [{ tags: { building: 'house', height: '30' } }, { tags: { building: 'residential', 'building:levels': '9' } }, { tags: { building: 'yes' }, h: 45, src: 'overture' }, { tags: { building: 'apartments', height: '33' } }]) {
    const r = V({ area: 300, ...b }); assert.deepEqual([r.h, r.mode, r.windows], [12, 'unverified_flat', false]);
  }
});
test('duży obrys bez liczby pięter nie dostaje okien', () => { assert.equal(V({ tags: { building: 'retail', height: '9' }, area: 2000 }).windows, false); assert.equal(V({ tags: { building: 'retail', 'building:levels': '2' }, area: 2000 }).windows, true); });
test('w kodzie nie ma już wysokości z numeru obiektu ani z losu', () => {
  const src = ['../../mapbox.html', '../../city.js', '../../buildings/verify.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(src, /guessHeight|fill-extrusion-pattern|Math\.random/); assert.match(src, /'fill-extrusion-height':CONFIG\.heights\.flat/);
});
test('awaria Overpassa: drugi serwer, a potem same budynki zamiast pustej okolicy', async () => {
  const o = [18.67, 50.21], b = { id: 'a', ring: [[18.67, 50.21], [18.6702, 50.21], [18.6702, 50.2102], [18.67, 50.21]], h: 8, levels: 2, kind: '', tags: {}, src: 'overture' };
  const none = { load: async () => ({ buildings: [], covered: false, partial: false, note: '' }) }, ov = { load: async () => ({ buildings: [b], covered: true, partial: true, note: '' }) };
  const make = (fetchText, overture) => createAreaLoader({ cache: createCache({ idb: null }), fetchText, photo: null, regions: null, providers: { geoportal: none, osm: none, overture, mapbox: none } });
  let urls = []; const r = await make(async (u) => { urls.push(u); throw Error('HTTP 504'); }, ov)({ origin: o, query: 'q' });
  assert.equal(new Set(urls).size, 2); assert.equal(r.prepared.buildings.length, 1); assert.match(r.state.roadsMissing, /504/);
  await assert.rejects(make(async () => { throw Error('HTTP 504'); }, none)({ origin: o, query: 'q' }), /504/);
});
test('okna według wysokości tylko po włączeniu i tylko dla zmierzonych domów', () => {
  const b = { h: 15.8, measured: true, area: 300, type: 'yes' }, on = { ...CONFIG.heights, windowsFromHeight: true }, off = { ...on, windowsFromHeight: false };
  assert.equal(V(b, off).windows, false); assert.deepEqual([V(b, on).levels, V(b, on).windows], [5, true]); assert.equal(V({ ...b, measured: false, tags: { height: '15.8' } }, on).guessedLevels, undefined);
  assert.equal(V({ ...b, tags: { building: 'church' } }, on).windows, false); assert.equal(V({ ...b, tags: { 'building:levels': '4' } }, on).levels, 4);
});
