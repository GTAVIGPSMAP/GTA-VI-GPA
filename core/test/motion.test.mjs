import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGlide, pointAt } from '../../motion.js';
const O = [18.67, 50.22], KX = Math.cos(O[1] * Math.PI / 180) * 111319.49, KY = 111319.49, ll = (x, y) => [O[0] + x / KX, O[1] + y / KY], xy = (p) => [(p[0] - O[0]) * KX, (p[1] - O[1]) * KY];
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
// prawdziwa jazda → odczyty co sekundę, spóźnione i z błędem → prędkość widoczna na ekranie w każdej klatce
function drive({ speed, seconds, route, noise = 4, late = 0.4, stopFixes = Infinity }) {
  const g = createGlide(), coords = [], cum = [0]; for (let i = 0; i <= 200; i++) { coords.push(ll(Math.sin(i / 25) * 60, i * 10)); if (i) { const a = xy(coords[i - 1]), b = xy(coords[i]); cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } }
  const line = { coords, cum }; let s = 20, next = 0; const out = [], q = [];
  for (let f = 0; f < seconds * 60; f++) {
    const t = f / 60, v = speed(t); s += v / 60;
    if (t >= next && t < stopFixes) { next += 1; q.push({ due: t + late, t, s: s + rnd() * noise, v }); }
    while (q[0]?.due <= t) { const m = q.shift(), p = pointAt(line, m.s), b = xy(pointAt(line, m.s + 2)), a = xy(p); g.fix({ ll: p, v: m.v, heading: (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360, t: 1e6 + m.t * 1000, now: 1e6 + t * 1000, ...(route ? { line, along: m.s, near: () => ({ at: m.s }) } : {}) }); }
    const r = g.step(1 / 60); if (r) out.push({ t, v, p: xy(r.at), true: xy(pointAt(line, s)), h: r.heading });
  }
  for (let i = 1; i < out.length; i++) out[i].seen = Math.hypot(out[i].p[0] - out[i - 1].p[0], out[i].p[1] - out[i - 1].p[1]) * 60, out[i].off = Math.hypot(out[i].p[0] - out[i].true[0], out[i].p[1] - out[i].true[1]);
  return out.slice(1);
}
for (const kmh of [15, 50, 120]) for (const route of [true, false]) test(`płynny ruch: ${kmh} km/h ${route ? 'po trasie' : 'bez trasy'}`, () => {
  const v = kmh / 3.6, o = drive({ speed: () => v, seconds: 25, route }).filter((x) => x.t > 4), lo = Math.min(...o.map((x) => x.seen)), hi = Math.max(...o.map((x) => x.seen));
  assert.ok(lo > v * 0.6 - 0.8 && hi < v * 1.4 + 0.8, `${lo.toFixed(1)}..${hi.toFixed(1)} przy ${v.toFixed(1)}`); assert.ok(Math.max(...o.map((x) => x.off)) < 6, 'odchyłka ' + Math.max(...o.map((x) => x.off)).toFixed(1));
  assert.ok(Math.max(...o.slice(1).map((x, i) => Math.abs(x.seen - o[i].seen))) < 0.45 + v * 0.02, 'szarpnięcie');
});
test('hamowanie do zera: bez cofania, auto staje blisko prawdy i nie drga', () => {
  for (const route of [true, false]) { const o = drive({ speed: (t) => t < 8 ? 14 : Math.max(0, 14 - (t - 8) * 3), seconds: 22, route }), end = o.filter((x) => x.t > 18); assert.ok(end.every((x) => x.seen < 0.05), 'drga ' + Math.max(...end.map((x) => x.seen))); assert.ok(end.at(-1).off < 7, String(end.at(-1).off)); }
});
test('zawrócenie trasy i skok: przejście na nową trasę bez teleportu, duży błąd od razu', () => {
  const g = createGlide(), A = { coords: [ll(0, 0), ll(0, 500)], cum: [0, 500] }, B = { coords: [ll(8, 0), ll(8, 500)], cum: [0, 500] }, near = () => ({ at: 100 });
  g.fix({ ll: ll(0, 100), v: 10, heading: 0, t: 0, now: 0, line: A, along: 100, near }); g.step(1 / 60); const a = xy(g.at);
  g.fix({ ll: ll(8, 100), v: 10, heading: 0, t: 1000, now: 1000, line: B, along: 100, near }); g.step(1 / 60); const b = xy(g.at); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6);
  g.fix({ ll: ll(8, 400), v: 10, heading: 0, t: 2000, now: 2000, line: B, along: 400, near }); g.step(1 / 60); assert.ok(Math.abs(g.along - 400) < 1);
});
test('pusty kafel ortofotomapy: jedna ponowna próba, potem „brak”; prawdziwe zdjęcie przechodzi', async () => {
  const vm = await import('node:vm'), { readFileSync } = await import('node:fs'); const on = {}; let sizes = [], n = 0;
  const ctx = vm.createContext({ self: { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: {} }, URL, Response, caches: {}, location: { origin: 'https://a' }, setTimeout: (f) => f(), fetch: async () => { n++; return new Response(new Blob([new Uint8Array(sizes.shift())], { type: 'image/jpeg' })); } });
  vm.runInContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), ctx);
  const ask = async (...s) => { sizes = s; n = 0; let p; on.fetch({ request: { method: 'GET', url: 'https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/StandardResolution?WIDTH=512&HEIGHT=512' }, respondWith: (x) => { p = x; } }); return [(await p).status, n]; };
  assert.deepEqual(await ask(40000), [200, 1]); assert.deepEqual(await ask(4700, 40000), [200, 2]); assert.deepEqual(await ask(4700, 4700), [404, 2]);
});
