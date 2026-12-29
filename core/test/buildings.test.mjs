import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decodeTile, tileOf, tilesAround, cornerOf } from '../../buildings/tiles.js';
import { createCache, toEvict } from '../../buildings/cache.js';
import { createBuildings, sourceFromUrl } from '../../buildings/index.js';
import { geoportalProvider } from '../../buildings/providers/geoportal.js';
import { mergeBuildings } from '../../buildings/merge.js';

const at = [18.67, 50.21], sq = (lon, lat, d = 0.0002) => [[lon, lat], [lon + d, lat], [lon + d, lat + d], [lon, lat + d], [lon, lat]];
const b = (o) => ({ id: 'x', ring: sq(...at), h: 10, levels: 0, kind: '', measured: false, tags: {}, src: 'osm', ...o });
const fixed = (buildings, covered = true) => ({ load: async () => ({ buildings, covered, partial: buildings.length > 0, note: '' }) });
const fail = { load: async () => { throw Error('sieć'); } };

test('kafle: narożnik i okolica', () => {
  const t = tileOf(...at), c = cornerOf(...t);
  assert.ok(c[0] <= at[0] && c[1] >= at[1]);
  assert.ok(tilesAround(at, 600).some(([x, y]) => x === t[0] && y === t[1]));
  assert.ok(tilesAround(at, 600).length <= 9);
});
test('bsrc z adresu; nieznane = auto', () => {
  assert.equal(sourceFromUrl('?v=24&bsrc=osm'), 'osm');
  assert.equal(sourceFromUrl('?bsrc=google'), 'auto');
});
test('cache: jedno pobranie na klucz, stary wpis ratuje przy braku sieci', async () => {
  let t = 0, n = 0;
  const c = createCache({ idb: null, now: () => t });
  const load = async () => { n++; return { n }; };
  await Promise.all([c.get('a', load, 100), c.get('a', load, 100)]);
  assert.equal((await c.get('a', load, 100)).from, 'cache');
  assert.equal(n, 1);
  t = 200;
  const r = await c.get('a', async () => { throw Error('offline'); }, 100);
  assert.deepEqual([r.data.n, r.from], [1, 'cache (stary)']);
});
test('cache: usuwa najdawniej używane ponad limit', () => {
  const day = 864e5, row = (key, used, size, expires = day) => ({ key, used, size, expires });
  assert.deepEqual(toEvict([row('a', 3, 50), row('b', 1, 50), row('c', 2, 50)], 0, 100), ['b']);
  assert.deepEqual(toEvict([row('a', 3, 50, 0)], 31 * day, 100), ['a']);
});
test('auto: Geoportal z opisami OSM, a przy awarii OSM, potem Mapbox', async () => {
  const gp = b({ h: 14.2, measured: true, src: 'geoportal' }), osm = b({ h: 9, kind: 'apartments', tags: { 'building:colour': '#aabbcc' } });
  const make = (geoportal, o, mapbox) => createBuildings({ providers: { geoportal, osm: o, mapbox } }).load(at, {});
  const r = await make(fixed([gp]), fixed([osm]), fail);
  assert.equal(r.used, 'geoportal+osm');
  assert.deepEqual([r.buildings.length, r.buildings[0].h, r.buildings[0].kind, r.buildings[0].tags['building:colour']], [1, 14.2, 'apartments', '#aabbcc']);
  assert.equal((await make(fail, fixed([osm]), fail)).used, 'osm');
  const m = await make(fail, fixed([]), fixed([b({})], false));
  assert.deepEqual([m.used, m.complete], ['mapbox', false]);
});
test('dostawca, który się zawiesza, nie blokuje reszty', async () => {
  const s = createBuildings({ budget: 30, providers: { geoportal: { load: () => new Promise(() => {}) }, osm: fixed([b({})]), mapbox: fail } });
  assert.equal((await s.load(at, {})).used, 'osm');
  assert.match(s.describe(), /za długo/);
});
test('łączenie dodaje budynek, którego nie ma w danych państwowych', () => {
  assert.equal(mergeBuildings([b({})], [b({ ring: sq(18.68, 50.21) })]).length, 2);
});
test('brak kafla w spisie = zero zapytań o kafel', async () => {
  const urls = [];
  const p = geoportalProvider({ base: 'x', cache: createCache({ idb: null }), fetchJson: async (u) => { urls.push(u); return { v: 1, wersja: 'a', kafle: {} }; } });
  assert.equal((await p.load(at)).partial, false);
  assert.deepEqual(urls, ['x/manifest.json']);
});
test('skrypt: CityGML LoD1 + BDOT10k GPKG → kafel z wysokością, kondygnacjami i rodzajem', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bud-')), root = new URL('../../', import.meta.url).pathname;
  // prostokąt 12 × 40 m w Knurowie, PL-1992, oś północna pierwsza jak w urn:ogc
  const E0 = 476251, N0 = 261475, P = [[0, 0], [12, 0], [12, 40], [0, 40], [0, 0]];
  const ring = (z) => `<gml:Polygon><gml:exterior><gml:LinearRing><gml:posList srsDimension="3">${P.map(([e, n]) => `${N0 + n} ${E0 + e} ${z}`).join(' ')}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon>`;
  writeFileSync(join(dir, 'a.gml'), `<core:CityModel xmlns:core="c" xmlns:gml="g" xmlns:bldg="b" xmlns:gen="n"><bldg:Building gml:id="z1"><gen:stringAttribute name="buildingId"><gen:value>B-1</gen:value></gen:stringAttribute><bldg:lod1Solid><gml:Solid srsName="urn:ogc:def:crs:EPSG::2180">${ring(240)}${ring(254.5)}</gml:Solid></bldg:lod1Solid></bldg:Building></core:CityModel>`);
  execFileSync('python3', ['-c', `
import sqlite3,struct
db=sqlite3.connect('${dir}/b.gpkg')
db.execute('create table gpkg_geometry_columns(table_name,column_name)')
db.execute("insert into gpkg_geometry_columns values('OT_BUBD_A','geom')")
db.execute('create table OT_BUBD_A(geom blob,lokalnyId text,liczbaKondygnacji int,funkcjaOgolnaBudynku text)')
def g(dx):
  r=[(${E0}+dx+x,${N0}+y) for x,y in [(0,0),(12,0),(12,40),(0,40),(0,0)]]
  return b'GP\\0\\1'+struct.pack('<i',2180)+struct.pack('<BIII',1,3,1,5)+b''.join(struct.pack('<2d',*q) for q in r)
db.execute('insert into OT_BUBD_A values(?,?,?,?)',(g(0),'B-1',5,'budynki mieszkalne wielorodzinne'))
db.execute('insert into OT_BUBD_A values(?,?,?,?)',(g(60),'B-2',2,'budynki handlowo-usługowe'))
db.commit()`]);
  execFileSync('python3', [root + 'scripts/budynki.py', '--lod1', join(dir, 'a.gml'), '--bdot', join(dir, 'b.gpkg'), '--wersja', 't', '--out', join(dir, 'o')], { stdio: 'pipe' });
  const base = join(dir, 'o'), p = geoportalProvider({ base, cache: createCache({ idb: null }), fetchJson: async (u) => JSON.parse(readFileSync(u, 'utf8')) });
  const { buildings } = await p.load([18.667, 50.22]);
  assert.equal(buildings.length, 2);
  const one = buildings.find((x) => x.id === 'B-1'), two = buildings.find((x) => x.id === 'B-2');
  assert.deepEqual([one.h, one.levels, one.kind, one.measured], [14.5, 5, 'apartments', true]);
  assert.deepEqual([two.h, two.levels, two.kind, two.measured], [6, 2, 'retail', false]);
  assert.ok(Math.abs(one.ring[0][0] - 18.667) < 2e-5 && Math.abs(one.ring[0][1] - 50.22) < 2e-5, String(one.ring[0]));
  assert.throws(() => decodeTile({ v: 2 }));
});
