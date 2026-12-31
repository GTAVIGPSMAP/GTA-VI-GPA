import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chase } from '../../pursuit.js';
import { createGlide } from '../../motion.js';
import { drivePath, speedCaps, capAt } from '../../drivepath.js';
import { vague, coastFade } from '../../gps.js';
import { pickRide, carSpec, lorrySpec, rigName, CARS, CABS, TRAILERS } from '../../garage.js';
const D = Math.PI / 180, KY = D * 6378137, KX = KY * Math.cos(50 * D), ll = (x, y) => [19 + x / KX, 50 + y / KY], xy = (p) => [(p[0] - 19) * KX, (p[1] - 50) * KY], wrap = (a) => ((a % 360) + 540) % 360 - 180;
test('bez trasy: skręt w prawo z GPS raz na sekundę to łuk, bez jazdy bokiem', () => {
  const g = createGlide(), V = 7; let car = { at: ll(0, -60), heading: 0 }, slip = 0, turn = 0, off = 0; const pos = (t) => { const d = V * t - 60; return d < 0 ? [0, d, 0] : [d, 0, 90]; };
  for (let f = 0; f < 60 * 20; f++) { const t = f / 60; if (f % 60 === 0) { const [x, y, h] = pos(t); g.fix({ ll: ll(x, y), v: V, heading: h, t: t * 1000, now: t * 1000 }); } const go = g.step(1 / 60), n = chase(car, { at: go.at, heading: go.heading, v: go.v }, 1 / 60); assert.ok(n); const a = xy(car.at), b = xy(n.at), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.02) slip = Math.max(slip, Math.abs(wrap(Math.atan2(b[0] - a[0], b[1] - a[1]) / D - n.heading))); turn = Math.max(turn, Math.abs(wrap(n.heading - car.heading)) * 60); car = n; if (t > 14) off = Math.max(off, Math.abs(xy(car.at)[1])); }
  assert.ok(slip < 2, 'bok ' + slip); assert.ok(turn < 100, 'obrót ' + turn); assert.ok(off < 1.5 && Math.abs(wrap(car.heading - 90)) < 3, 'po skręcie ' + off);
});
test('bez trasy: za daleko od GPS trzeba przestawić, na postoju auto stoi', () => {
  assert.equal(chase({ at: ll(0, 0), heading: 0 }, { at: ll(80, 0), heading: 0, v: 5 }, 0.02), null);
  assert.deepEqual(chase({ at: ll(0, 0), heading: 10 }, { at: ll(2, 1), heading: 200, v: 0 }, 0.02).at, ll(0, 0));
});
test('przed ciasnym skrętem auto zwalnia wcześniej, na prostej nie', () => {
  const pts = []; for (let d = 0; d < 200; d += 4) pts.push(d < 100 ? [0, -d] : [d - 100, -100]); const P = drivePath(pts, pts.map(() => 0), 0); P.caps = speedCaps(P);
  assert.ok(capAt(P, 100) < 6.5 && capAt(P, 100) > 3.5, String(capAt(P, 100))); assert.ok(capAt(P, 90) > capAt(P, 98)); assert.ok(capAt(P, 20) > 18 && capAt(P, 170) > 30); assert.equal(capAt(null, 5), 99);
});
test('tunel 900 m bez GPS: auto jedzie dalej i po wyjeździe dogania bez skoku', () => {
  const N = 60, coords = Array.from({ length: N + 1 }, (_, i) => ll(0, i * 50)), line = { coords, cum: coords.map((_, i) => i * 50) }, near = () => ({ at: 0 }), g = createGlide(), V = 20; let max = 0, prev = null, min = 1e9;
  for (let f = 0; f < 60 * 80; f++) { const t = f / 60, d = V * t; if (f % 60 === 0 && (t < 10 || t >= 55)) g.fix({ ll: ll(0, d * 1.03), v: V, heading: 0, t: t * 1000, now: t * 1000, line, along: d * 1.03, near }); const silent = t < 10 ? 0 : t < 55 ? (t - 9) * 1000 : 0, go = g.step(1 / 60, coastFade(silent, true)); if (prev !== null && t > 2) { max = Math.max(max, (go.along - prev) * 60); min = Math.min(min, (go.along - prev) * 60); } prev = go.along; }
  assert.ok(max < 70 && min > 5, max + ' ' + min); assert.ok(Math.abs(prev - V * 80 * 1.03) < 25, String(prev));
});
test('odczyt z nadajników w tunelu jest pomijany, dobry nie', () => { assert.ok(vague({ accuracy: 300, silence: 60000, tunnel: true })); assert.ok(!vague({ accuracy: 12, silence: 60000, tunnel: true })); assert.ok(!vague({ accuracy: 65, silence: 3000, tunnel: false })); assert.ok(!vague({ accuracy: 300, silence: 40000, tunnel: false })); assert.equal(coastFade(70000, false), 0); });
test('garaż: bez PRO wracają modele podstawowe, śmieci w zapisie nie szkodzą', () => {
  const s = { car: 'gt', cab: 'nose', trailer: 'tank', paint: '#112233' }; assert.equal(pickRide(s, true).car.id, 'gt'); const f = pickRide(s, false); assert.deepEqual([f.car.id, f.cab.id, f.trailer.id, f.paint], ['sedan', 'std', 'box', null]);
  for (const bad of [null, 5, 'x', { car: '<b>', paint: 'url(x)' }]) { const r = pickRide(bad, true); assert.equal(r.car.id, 'sedan'); assert.equal(r.paint, null); } assert.equal(carSpec(pickRide({ car: 'van' }, true)).body, 'van'); assert.equal(lorrySpec(pickRide(s, true), { a: 1 }).trailer, 'tank');
  // za darmo: sedan, dostawczak i ciężarówka Standard, reszta w PRO
  assert.deepEqual(CARS.filter((x) => x.free).map((x) => x.id), ['sedan', 'van']);
  for (const l of [CABS, TRAILERS]) assert.equal(l.filter((x) => x.free).length, 1);
});

test('garaż: pliki dokładnych aut i kabin istnieją, kategoria wynika z zestawu i masy', async () => {
  const { existsSync } = await import('node:fs');
  const has = (p) => existsSync(new URL('../../assets/' + p, import.meta.url));
  for (const c of CARS) assert.ok(c.glb && has(`auta/${c.glb}.glb`) && has(`garaz/${c.id}.webp`), c.id);
  for (const c of CABS) assert.ok((!c.model || has(`auta/${c.model.glb}.glb`)) && has(`garaz/kabina-${c.id}.webp`), c.id);
  for (const t of TRAILERS) assert.ok(has(`garaz/naczepa-${t.id}.webp`), t.id);
  assert.equal(rigName({ body: 'set', rating: 40 }), 'ciągnik z naczepą 40 t, prawo jazdy C+E');
  assert.match(rigName({ body: 'box', rating: 26 }), /solówka 26 t, prawo jazdy C$/);
  assert.match(rigName({ body: 'box', rating: 7.5 }), /C1$/);
  assert.match(rigName({ body: 'box', rating: 3.5 }), /B$/);
});
