import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aheadPath, lookOf, createNorth, fovOf, hintOf, wrap, kindOf, declination } from '../../arpath.js';
const D = Math.PI / 180, KY = D * 6378137, KX = KY * Math.cos(50 * D), ll = (x, y) => [19 + x / KX, 50 + y / KY];
const route = { coords: [ll(0, 0), ll(0, 60), ll(50, 60)], cum: [0, 60, 110], total: 110 };
test('AR: droga leży przed pieszym i kończy się tuż za skrętem', () => {
  const P = aheadPath({ route, at: 40, pos: ll(0, 40), turnAt: 60 }); assert.ok(!P.away); assert.ok(Math.abs(P.xy[10][0]) < 0.2 && Math.abs(P.xy[10][1] + 10) < 0.3, String(P.xy[10])); const e = P.xy.at(-1); assert.ok(e[0] > 6 && e[0] < 11 && Math.abs(e[1] + 20) < 1, String(e));
  assert.ok(aheadPath({ route, at: 0, pos: ll(0, 0), turnAt: 60 }).xy.length <= 43); assert.ok(aheadPath({ route, at: 109.5, pos: ll(49, 60) }).xy.length >= 1);
});
test('AR: obok trasy strzałki zaczynają się przy pieszym', () => { const P = aheadPath({ route, at: 30, pos: ll(-25, 30), turnAt: 60 }); assert.ok(P.away); assert.deepEqual(P.xy[0].map(Math.round).map(Math.abs), [0, 0]); assert.ok(P.xy[15][0] > 14); });
test('AR: kierunek kamery z czujników', () => {
  assert.ok(Math.abs(wrap(lookOf(0, 90, 0).yaw)) < 0.01 && Math.abs(lookOf(0, 90, 0).pitch) < 0.01); assert.ok(Math.abs(lookOf(270, 80, 0).yaw - 90) < 0.01); assert.ok(lookOf(0, 20, 0).pitch < -60); assert.ok(Math.abs(wrap(lookOf(90, 60, 0).yaw - 270)) < 0.01);
});
test('AR: kompas ustala północ, marsz i palec ją poprawiają', () => {
  const n = createNorth(); for (let i = 0; i < 200; i++) n.compass({ heading: 100 + (i % 2 ? 8 : -8), alpha: 200, beta: 70 }); assert.ok(Math.abs(wrap(200 * -1 + n.offset - 100)) < 3); // yaw = -alpha
  for (let i = 0; i < 60; i++) n.walk({ course: 120, yaw: 160, v: 1.3, accuracy: 6, t: i }); assert.ok(Math.abs(wrap(160 + n.offset - 120)) < 2);
  const o = n.offset; n.nudge(10, 0); n.walk({ course: 120, yaw: 160, v: 1.3, accuracy: 6, t: 5000 }); assert.ok(Math.abs(wrap(n.offset - o) - 10) < 0.01); n.compass({ heading: 5, alpha: 200, beta: 70, accuracy: -1 }); assert.ok(Math.abs(wrap(n.offset - o) - 10) < 0.01);
});
test('AR: kąt widzenia i podpowiedzi', () => {
  const f = fovOf({ vw: 720, vh: 1280, w: 440, h: 956 }); assert.ok(Math.abs(f - 64) < 0.1); assert.ok(fovOf({ vw: 1280, vh: 720, w: 956, h: 440 }) < 36);
  assert.equal(hintOf({ turn: 5, pitch: -10 }), null); assert.equal(hintOf({ turn: 60, pitch: 0 }).kind, 'right'); assert.equal(hintOf({ turn: -60, pitch: 0 }).kind, 'left'); assert.equal(hintOf({ turn: 175, pitch: 0 }).kind, 'back'); assert.equal(hintOf({ turn: 0, pitch: -80 }).kind, 'up');
  assert.equal(kindOf('turn', 'slight left'), 'slight-left'); assert.equal(kindOf('turn', 'sharp right'), 'right'); assert.equal(kindOf('depart', ''), 'straight'); assert.ok(declination(14.5) < declination(23));
});
test('AR: opóźniony postęp na trasie to nie zejście z trasy', () => { assert.equal(aheadPath({ route, at: 20, pos: ll(1, 50), turnAt: 60, slack: 8 }).away, false); const P = aheadPath({ route, at: 20, pos: ll(-14, 40), turnAt: 60, slack: 8 }); assert.ok(P.away && Math.abs(P.off - 14) < 0.5 && Math.abs(P.xy[10][1]) < 1.5); });
