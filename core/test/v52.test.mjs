import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import W from '../../worker/zgloszenia/index.js';
import { createLive, linkOf } from '../../live.js';
import * as dep from '../../depart.js';
import { along, backText, createTripStore, isOffline } from '../../offline.js';
import { view, ageText, leftText } from '../../jazda.js';
import { createQuality } from '../../quality.js';
import { createRegions } from '../../regions.js';
import { groupTriangles, groupItems } from '../../grid.js';
import { createCache } from '../../buildings/cache.js';

const server = () => {
  const db = new DatabaseSync(':memory:'), st = (sql, a = []) => ({ bind: (...x) => st(sql, x), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
  const env = { ORIGINS: 'https://a.pl', DB: { prepare: (q) => st(q), batch: async (l) => { for (const x of l) await x.run(); } } };
  const getJson = async (u, o = {}) => { const r = await W.fetch(new Request(u, { ...o, headers: { ...o.headers, Origin: 'https://a.pl' } }), env), j = await r.json(); if (!r.ok) throw Object.assign(Error('HTTP ' + r.status), { status: r.status }); return j; };
  return { db, getJson };
};
test('przejazd na żywo: widać pozycję, na końcu znika, w bazie nie ma tajnego identyfikatora', async () => {
  const { db, getJson } = server(); let t = 1e6, kept = null; const L = createLive({ url: 'https://w', getJson, now: () => t, save: (v) => { kept = v; } }), id = L.begin('Dom'), S = { ll: [18.67, 50.21], heading: -90, eta: 9e12, left: 1234.4 };
  assert.match(linkOf('https://a.pl/x/mapbox.html?v=1&debug#z', id), /^https:\/\/a\.pl\/x\/jazda\.html#[0-9a-f]{32}$/); assert.equal(await L.tick(S), true); assert.equal(await L.tick(S), false, 'nie częściej niż co 15 s');
  const g = await getJson('https://w/j/' + id); assert.deepEqual([g.name, g.ll, g.heading, g.left, g.state], ['Dom', [18.67, 50.21], 270, 1234, 'go']);
  const row = JSON.stringify(db.prepare('SELECT * FROM rides').all()); assert.ok(!row.includes(id) && !row.includes(kept.key));
  await assert.rejects(getJson('https://w/j', { method: 'POST', body: JSON.stringify({ id, key: '0'.repeat(32), action: 'pos', lon: 1, lat: 1 }) }), /403/); await assert.rejects(getJson('https://w/j/' + 'f'.repeat(32)), /404/);
  const again = createLive({ url: 'https://w', getJson, now: () => t + 20000, load: () => kept }); assert.equal(await again.tick(S), true, 'po odświeżeniu strony');
  await again.end(true); const e = await getJson('https://w/j/' + id); assert.equal(e.state, 'arrived'); assert.equal(e.ll, undefined); assert.equal(db.prepare('SELECT lon,name FROM rides').get().lon, null);
  assert.equal(createLive({ load: () => ({ ...kept, id, key: id, t: t - 13 * 36e5 }), now: () => t }).active, false);
});
test('przejazd na żywo: brak sieci nie kończy udostępniania', async () => { let bad = true, n = 0, t = 0; const L = createLive({ getJson: async (u, o) => { if (bad) throw TypeError('x'); n = JSON.parse(o.body).action; }, now: () => (t += 20000) }); L.begin('A'); assert.equal(await L.tick({ ll: [1, 2] }), false); assert.equal(L.failed, 1); assert.ok(L.active); bad = false; assert.equal(await L.tick({ ll: [1, 2] }), true); assert.equal(n, 'start'); });
test('kiedy wyjechać', async () => {
  const now = +new Date(2027, 0, 4, 15, 12), s = dep.slots(now); assert.deepEqual(s.map((t) => new Date(t).toTimeString().slice(0, 5)), ['15:12', '15:30', '16:00', '16:30', '17:00', '18:00', '19:00']);
  const p = dep.plan([{ t: now, dur: 3000 }, { t: now + 36e5, dur: 1800 }]); assert.deepEqual(p.map((x) => [x.best, x.extra]), [[false, 20], [true, 0]]); assert.equal(dep.plan([{ t: 0, dur: 1000 }, { t: 1, dur: 1060 }]).some((x) => x.best), false);
  const arrive = +new Date(2027, 0, 4, 18, 0), r = await dep.leaveFor(arrive, async (t) => (new Date(t).getHours() >= 17 ? 2400 : 3600), { now }); assert.ok(r.leave + r.dur * 1000 <= arrive - 4 * 6e4); assert.equal((await dep.leaveFor(now + 6e5, async () => 3600, { now })).late, true);
  assert.equal(new Date(dep.nextClock('08:00', now)).getDate(), 5); assert.equal(dep.nextClock('x', now), null); assert.match(dep.isoOf(now), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
});
test('bez zasięgu: zapis trasy, powrót na trasę, punkty', () => {
  const m = new Map(), st = { setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k) }; let t = 0; const T = createTripStore(st, () => t);
  T.save({ raw: { a: 1 }, dest: [18, 50], mode: 'car', fixed: [] }); assert.equal(T.load([18, 50], 'car').raw.a, 1); assert.equal(T.load([18.1, 50], 'car'), null); t = 7 * 36e5; assert.equal(T.load([18, 50], 'car'), null); T.clear(); assert.equal(m.size, 0);
  assert.equal(createTripStore({ setItem() { throw Error('brak miejsca'); }, removeItem() {} }).save({}), false);
  assert.equal(along([[0, 0], [1, 0]], [0, 1000], 100, 500, 200).length, 3); assert.equal(backText([18, 50], 0, [18.01, 50], 712), 'Trasa jest 700 metrów w prawo'); assert.equal(backText([18, 50], 90, [17.9, 50], 7120), 'Trasa jest 7,1 kilometra za Tobą');
  assert.ok(isOffline(new TypeError('Load failed'))); assert.ok(!isOffline(Object.assign(Error('HTTP 429'), { status: 429 })));
});
test('zapas okolic: pobiera kafle wzdłuż trasy i przerywa na żądanie', async () => {
  const row = Array.from({ length: 20 }, (_, i) => 5525 + i), m = { v: 1, wersja: '1', bbox: [18, 50, 19, 51], z: { okolica: 14, punkty: 11 }, okolica: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [9030 + i, row])), punkty: {} }; let n = 0;
  const R = createRegions({ base: 'b', cache: createCache({ idb: null }), fetchJson: async (u) => (u.endsWith('manifest.json') ? m : (n++, { e: [] })) }); const got = await R.stock([[18.66, 50.29], [18.7, 50.29]]); assert.ok(got > 5 && got === n); assert.equal(await R.stock([[18.8, 50.29]], { go: () => false }), 0);
});
test('strona przejazdu: mapa i opisy', () => {
  const v = view([18.67, 50.21], 15, 400, 600); assert.ok(v.tiles.length >= 6 && v.tiles.length <= 16); assert.deepEqual(v.at([18.67, 50.21]), [0, 0]); const c = v.move(100, 0); assert.deepEqual(view(c, 15, 400, 600).at([18.67, 50.21]), [-100, 0]);
  assert.equal(ageText(1000), 'Pozycja sprzed chwili'); assert.match(ageText(3e5), /5 min/); assert.equal(leftText({ left: 1234 }), 'Zostało 1,2 km'); assert.equal(leftText({ left: null }), '');
});
test('oszczędzanie: jakość nie wraca powyżej progu', () => { const q = createQuality([1, 2, 3, 4], { start: 0 }); q.floor(2); assert.equal(q.level, 2); for (let i = 0; i < 4000; i++) q.frame(12); assert.equal(q.level, 2); q.floor(0); for (let i = 0; i < 4000; i++) q.frame(12); assert.ok(q.level < 2); });
test('kwadraty: żaden trójkąt nie ginie', () => {
  const pos = []; for (let i = 0; i < 300; i++) { const x = (i * 97) % 900 - 450, z = (i * 53) % 900 - 450; pos.push(x, 0, z, x + 3, 4, z, x, 0, z + 3); } const g = groupTriangles(new Float32Array(pos)), all = g.flatMap((c) => [...c.index]).sort((a, b) => a - b);
  assert.deepEqual(all, [...Array(900).keys()]); assert.ok(g.length > 6); for (const c of g) for (const i of c.index) for (let a = 0; a < 3; a++) assert.ok(pos[i * 3 + a] >= c.min[a] && pos[i * 3 + a] <= c.max[a]); assert.equal(groupItems([{ x: 1, z: 1 }, { x: 5, z: 9 }, { x: -1, z: 0 }]).length, 2);
});
