import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, toSidewalk, crossingAhead, hidden, streetAlong, pickPlaces, createFold, createAnchor, halfWidth } from '../../arworld.js';
const O = [19, 50], D = Math.PI / 180, KY = D * 6378137, KX = KY * Math.cos(50 * D), g = (...p) => p.map(([x, z]) => ({ lon: 19 + x / KX, lat: 50 - z / KY }));
const way = (tags, ...p) => ({ type: 'way', id: Math.random(), tags, geometry: g(...p) }), node = (tags, p) => ({ type: 'node', id: 1, tags, ...g(p)[0] });
const north = Array.from({ length: 41 }, (_, i) => [0, -i]);
test('AR: strzałki przechodzą z osi jezdni na chodnik z mapy, a bez chodnika zostają', () => {
  const road = way({ highway: 'residential' }, [0, 20], [0, -80]), w = buildWorld([road, way({ highway: 'footway', footway: 'sidewalk' }, [5, 20], [5, -80])], O), r = toSidewalk(north, w); assert.equal(r.side, 1); assert.ok(Math.abs(r.xy[20][0] - 5) < 0.3, String(r.xy[20])); assert.ok(Math.abs(r.xy[20][1] + 20) < 0.1);
  assert.deepEqual(toSidewalk(north, buildWorld([road], O)).xy, north);
  const l = toSidewalk(north, buildWorld([way({ highway: 'residential', sidewalk: 'left' }, [0, 20], [0, -80])], O)); assert.equal(l.side, -1); assert.ok(l.xy[20][0] < -4 && l.xy[20][0] > -5); const back = toSidewalk(north, buildWorld([way({ highway: 'residential', sidewalk: 'left' }, [0, -80], [0, 20])], O)); assert.ok(back.xy[20][0] > 4);
});
test('AR: jezdnia w poprzek drogi, przejście i światła', () => {
  const across = way({ highway: 'secondary', lanes: '2' }, [-50, -12], [50, -12]), c = crossingAhead(north, buildWorld([across, node({ highway: 'crossing', crossing: 'traffic_signals' }, [0, -12])], O)); assert.ok(c.from > 7.5 && c.from < 9.5 && c.to < 16, JSON.stringify(c)); assert.ok(c.marked && c.lights);
  assert.equal(crossingAhead(north, buildWorld([across], O)).marked, false); assert.equal(crossingAhead(north, buildWorld([way({ highway: 'residential' }, [2, 20], [2, -80])], O)), null); assert.equal(halfWidth({ highway: 'primary', width: '9' }), 4.5);
});
test('AR: ściana zasłania, ulica do ustawienia kierunku, podpisy bez nakładania', () => {
  const w = buildWorld([way({ building: 'yes' }, [-10, -15], [10, -15], [10, -25], [-10, -25], [-10, -15]), way({ highway: 'residential' }, [3, 40], [3, -60]), node({ shop: 'bakery', name: 'U Ani' }, [2, -30]), node({ amenity: 'cafe', name: 'Kawa' }, [3, -31]), node({ amenity: 'bench', name: 'X' }, [0, -20])], O);
  assert.equal(hidden([0, -30], w), true); assert.equal(hidden([0, -12], w), false); assert.equal(hidden([20, -30], w), false); assert.ok(Math.abs(streetAlong(14, null, w)) < 0.5 || Math.abs(streetAlong(14, null, w) - 360) < 0.5); assert.ok(Math.abs(streetAlong(170, null, w) - 180) < 0.5); assert.equal(streetAlong(90, null, w), null);
  assert.deepEqual(pickPlaces(w, 0).map((p) => p.name), ['U Ani']); assert.equal(pickPlaces(w, 180).length, 0);
});
test('AR: opuszczenie telefonu przełącza po chwili i nie miga', () => { const f = createFold(); assert.equal(f.step(-70, 0.4), false); assert.equal(f.step(-10, 0.4), false); f.step(-70, 0.5); assert.equal(f.step(-70, 0.5), true); assert.ok(f.folded); assert.equal(f.step(-45, 5), false); assert.equal(f.step(-10, 0.8), true); assert.ok(!f.folded); });
test('AR: kotwica z obrazu wykrywa, że kompas odpłynął', () => {
  const scene = (d) => 120 + 60 * Math.sin(d * 0.21) + 40 * Math.sin(d * 0.077 + 1) + 30 * Math.sin(d * 0.53), shot = (yaw) => Float32Array.from({ length: 96 }, (_, i) => scene(yaw - 16 + 32 * i / 95)), a = createAnchor(); let e = null;
  for (let i = 0; i < 200; i++) e = a.feed(shot(90 + 12 * Math.sin(i / 9)), 90 + 12 * Math.sin(i / 9), 32); assert.equal(e, 0); e = a.feed(shot(90), 95, 32); assert.ok(Math.abs(e + 5) <= 1, String(e)); assert.equal(a.feed(new Float32Array(96).fill(100), 90, 32), null);
});
test('AR: skręt z ulicy w bok to nie przechodzenie przez jezdnię', () => { const w = buildWorld([way({ highway: 'residential' }, [0, 60], [0, -80])], O), turn = [...Array.from({ length: 12 }, (_, i) => [0, -i]), ...Array.from({ length: 20 }, (_, i) => [i + 1, -12])]; assert.equal(crossingAhead(turn, w), null); assert.ok(crossingAhead(Array.from({ length: 20 }, (_, i) => [i - 9, -12]), w)); });
