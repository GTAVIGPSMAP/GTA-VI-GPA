import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stopsAhead, declutter, insideMall, approaching } from '../../places.js';
import { createPrefetcher, targets, leadPoint, areaOf } from '../../prefetch.js';
import { createTrail, createParkWatch } from '../../trail.js';
import { signalFor, createReverse } from '../../drive-ui.js';
import { poisFromOsm, corridorQuery } from '../src/adapters/osm.ts';
import { cumulative } from '../../vice/geo.js';

const coords = Array.from({ length: 21 }, (_, i) => [18.67, 50.2 + i * 0.005]), cum = cumulative(coords), route = { coords, cum, total: cum.at(-1), duration: 900 };
const poi = (id, category, lon, lat, o = {}) => ({ id, category, brandId: null, name: id, position: [lon, lat], ...o });

test('kategorie: galeria, kawiarnia, restauracja i MOP z OSM', () => {
  const e = (id, tags) => ({ type: 'node', id, lat: 50.2, lon: 18.67, tags });
  const p = poisFromOsm([e(1, { shop: 'mall', name: 'Silesia City Center' }), e(2, { amenity: 'cafe', brand: 'Starbucks' }), e(3, { amenity: 'restaurant', name: 'U Zosi' }), e(4, { highway: 'services' })]);
  assert.deepEqual(p.map((x) => [x.category, x.brandId]), [['mall', 'silesia_city_center'], ['cafe', 'starbucks'], ['restaurant', null], ['rest_area', null]]);
  assert.match(corridorQuery(coords), /around:1500,50\.20000,18\.67000/);
});
test('po trasie: tylko przed autem, w korytarzu, mały nadkład wyżej', () => {
  const list = [poi('za', 'fuel', 18.67, 50.21), poi('blisko', 'fuel', 18.6705, 50.24, { brandId: 'orlen' }), poi('daleko', 'fuel', 18.685, 50.24, { brandId: 'bp' }), poi('poza', 'fuel', 18.75, 50.24)];
  const s = stopsAhead(list, route, 3000);
  assert.deepEqual(s.map((x) => x.poi.id), ['blisko', 'daleko']);
  assert.ok(s[0].detour < s[1].detour && s[0].eta > 0);
});
test('piny się nie nakładają, limit działa', () => {
  const d = declutter([{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 100, y: 0 }, { x: 200, y: 0 }], 50, 2);
  assert.deepEqual(d.map((p) => [p.x, p.count]), [[0, 2], [100, 1]]);
});
test('galeria: marki w środku i plakietka przy zbliżaniu', () => {
  const mall = poi('g', 'mall', 18.6715, 50.22), all = [mall, poi('a', 'cafe', 18.6716, 50.22, { brandId: 'costa' }), poi('b', 'cafe', 18.6717, 50.22, { brandId: 'costa' }), poi('c', 'fast_food', 18.69, 50.22)];
  assert.deepEqual(insideMall(mall, all).map((p) => p.id), ['a']);
  assert.equal(approaching(all, [18.67, 50.218], 0, null, 0).poi.id, 'g');
  assert.equal(approaching(all, [18.67, 50.218], 180, null, 0), null);
});
test('prefetch: cele przed autem, bez powtórek, po błędzie ponawia', async () => {
  const st = { pos: coords[0], heading: 0, speed: 14, route, along: 0 };
  assert.equal(targets(st).length, 4);
  assert.ok(targets({ ...st, speed: 0 }).length === 0 && leadPoint(st)[1] > coords[0][1]);
  let t = 0; const got = []; let fail = true;
  const p = createPrefetcher({ now: () => t, load: async (o) => { if (fail) { fail = false; throw Error('x'); } got.push(o.join()); return false; } });
  for (let i = 0; i < 8; i++) { await p.tick(st); t += 30000; }
  assert.equal(new Set(got).size, got.length);
  assert.ok(got.length >= 3 && got.includes(areaOf(targets(st)[0]).join()));
});
test('kierunkowskaz: przed skrętem, na rondzie dopiero przy zjeździe', () => {
  const s = (o) => signalFor({ speed: 10, toTurn: 40, ...o });
  assert.equal(s({ type: 'turn', modifier: 'left' }), 'left');
  assert.equal(s({ type: 'turn', modifier: 'right', toTurn: 400 }), null);
  assert.equal(s({ type: 'roundabout', modifier: 'right' }), null);
  assert.equal(s({ type: 'exit roundabout', modifier: 'right', toTurn: 20 }), 'right');
  assert.equal(s({ type: 'continue', modifier: 'slight right' }), null);
  assert.equal(s({ type: 'off ramp', modifier: 'slight right' }), 'right');
});
test('cofanie trzyma przód auta, zawracanie nie jest cofaniem', () => {
  const r = createReverse(); r({ course: 0, v: 8 });
  assert.deepEqual(r({ course: 178, v: 1.2, d: 1 }), { reverse: true, heading: 0 });
  assert.equal(r({ course: 5, v: 1.5, d: 1 }).reverse, false);
  assert.deepEqual(r({ course: 180, v: 6 }), { reverse: false, heading: 180 });
});
test('parkowanie: światła nie, dłuższy postój po jeździe tak', () => {
  const w = createParkWatch(), at = (t, v, acc = 10) => w({ ll: [18.67, 50.21], v, acc, t: t * 1000 });
  at(0, 12); assert.equal(at(5, 0), null); assert.equal(at(60, 0), null); at(62, 12);
  at(70, 0); assert.equal(at(150, 0), null);
  assert.deepEqual(at(200, 0).ll, [18.67, 50.21]);
  assert.equal(at(260, 0), null);
});
test('ślad: punkt co kilkanaście metrów i limit długości', () => {
  const t = createTrail([], { max: 3 });
  for (let i = 0; i < 40; i++) t.add([18.67, 50.21 + i * 0.00005]);
  assert.equal(t.points.length, 3);
});

test('czas do celu maleje według odcinków, a nie samego dystansu', async () => {
  const { remaining } = await import('../../drive-ui.js');
  const r = { total: 2000, duration: 300, steps: [{ at: 0, duration: 60 }, { at: 1000, duration: 240 }, { at: 2000, duration: 0 }] };
  assert.deepEqual([0, 500, 1000, 1500, 2000].map((d) => remaining(r, d)), [300, 270, 240, 120, 0]);
  assert.equal(remaining({ total: 1000, duration: 100, steps: [{ at: 0 }] }, 250), 75);
});
test('znak galerii: rejestr, inicjały z nazwy albo ikona', async () => {
  const { mark } = await import('../../places.js');
  const { matchBrand, initials } = await import('../src/brands/registry.ts');
  assert.equal(matchBrand('CHU Planeta', 'mall').id, 'planeta');
  assert.equal(initials('Centrum Handlowe Nowy Rynek'), 'NR');
  assert.match(mark({ category: 'mall', brandId: 'planeta', name: 'CHU Planeta' }), />P</);
  assert.match(mark({ category: 'mall', brandId: null, name: 'Galeria' }), /<svg/);
});
