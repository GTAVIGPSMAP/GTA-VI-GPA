import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as ev from '../../events.js';
import { addReport, voteOn, alive, reportEvents, createReports } from '../../reports.js';
import { addRecent, quickPlaces, summaryText } from '../../saved.js';
import { roadNote } from '../../weather.js';
import W from '../../worker/zgloszenia/index.js';
import { cumulative } from '../../lib/geo.js';
const line = Array.from({ length: 101 }, (_, i) => [18.67, 50.2 + i * 0.001]), cum = cumulative(line), M = 111.19;
const n = (id, lat, tags, lon = 18.67) => ({ type: 'node', id, lon, lat, tags }), mem = (role, lat, lon = 18.6701) => ({ type: 'node', role, lon, lat });
test('zdarzenia OSM: odcinkowy pomiar tylko w naszym kierunku, radar przeciwnego kierunku znika', () => {
  const rel = (id, a, b, enforcement, dev = []) => ({ type: 'relation', id, tags: { type: 'enforcement', enforcement, maxspeed: '90' }, members: [mem('from', a), ...dev.map((d) => mem('device', d)), mem('to', b)] });
  const r = ev.osmEvents([rel(1, 50.22, 50.25, 'average_speed'), rel(2, 50.28, 50.26, 'average_speed'), rel(3, 50.272, 50.27, 'maxspeed', [50.271]), n(9, 50.271, { highway: 'speed_camera' }, 18.6701), n(10, 50.21, { highway: 'speed_camera', maxspeed: '50' }, 18.6702), n(11, 50.215, { traffic_calming: 'hump' }), n(12, 50.216, { railway: 'level_crossing' }, 18.68)], line, cum);
  assert.deepEqual(r.map((e) => e.kind), ['camera', 'bump', 'section']); assert.equal(r[0].limit, 50); assert.ok(Math.abs(r[2].end - r[2].at - 30 * M) < 40);
});
test('zdarzenia Mapboxa: indeksy liczone od początku odcinka, zakończone pomijamy', () => {
  const legs = [{ distance: 10 * M, annotation: { distance: Array(10).fill(M) }, incidents: [{ id: 'a', type: 'construction', geometry_index_start: 2, geometry_index_end: 5, description: 'Roboty' }] },
    { distance: 90 * M, annotation: { distance: Array(90).fill(M) }, incidents: [{ id: 'b', type: 'accident', geometry_index_start: 5, geometry_index_end: 6 }, { id: 'c', type: 'accident', geometry_index_start: 40, geometry_index_end: 41, end_time: '2020-01-01T00:00:00Z' }, { id: 'd', type: 'congestion', geometry_index_start: 50 }, { id: 'e', type: 'miscellaneous', closed: true, geometry_index_start: 60 }] }];
  const r = ev.incidentEvents(legs, line, cum);
  assert.deepEqual(r.map((e) => [e.kind, Math.round(e.at / M)]), [['works', 2], ['accident', 15], ['closure', 70]]);
});
test('ostry zakręt: tylko na szybkiej drodze i nie na skrzyżowaniu z manewrem', () => {
  const c = [...Array(20)].map((_, i) => [18.67, 50.2 + i * 0.0005]), top = c.at(-1); for (let a = 5; a <= 90; a += 5) c.push([top[0] + (1 - Math.cos(a * Math.PI / 180)) * 45 / 71300, top[1] + Math.sin(a * Math.PI / 180) * 45 / 111200]); const e = c.at(-1); for (let i = 1; i < 20; i++) c.push([e[0] + i * 0.0008, e[1]]);
  const q = cumulative(c), fast = ev.curveEvents(c, q, () => 90);
  assert.equal(fast.length, 1); assert.ok(fast[0].advise >= 30 && fast[0].advise <= 50, String(fast[0].advise));
  assert.equal(ev.curveEvents(c, q, () => 50).length, 0); assert.equal(ev.curveEvents(c, q, () => 90, [fast[0].at + 30]).length, 0); assert.equal(ev.curveEvents(line, cum, () => 90).length, 0);
});
test('co pokazać teraz: szybciej = wcześniej, groźne przed drobnym', () => {
  const E = (kind, at, end = at) => ({ id: kind + at, kind, at, end });
  assert.equal(ev.currentEvent([E('camera', 1000)], 0, 14), null); assert.equal(ev.currentEvent([E('camera', 1000)], 0, 38).event.kind, 'camera');
  assert.equal(ev.currentEvent([E('bump', 90), E('accident', 300)], 0, 14).event.kind, 'accident');
  assert.equal(ev.currentEvent([{ ...E('curve', 200), advise: 50 }], 0, 12), null);
  assert.equal(ev.noteOf({ event: { ...E('camera', 400), limit: 50 }, in: 400 }), 'Fotoradar · 400 m · 50 km/h');
  assert.equal(ev.speechOf({ event: E('accident', 1500), in: 1500 }), 'Uwaga, wypadek za półtora kilometra'); assert.equal(ev.speechOf({ event: E('bump', 90), in: 90 }), null);
});
test('odcinkowy pomiar: średnia i podpowiedź prędkości', () => {
  const s = ev.createSection(), events = [{ id: 's', kind: 'section', at: 0, end: 4000, limit: 90 }], q = (at, sec) => s({ events, at, now: sec * 1000, limitAt: () => null });
  q(0, 0); const a = q(2000, 60); assert.equal(a.avg, 120); assert.equal(a.over, true); assert.ok(a.keep === 72); // 4 km / 90 km/h = 160 s, zostało 100 s na 2 km
  assert.equal(q(3000, 140).over, false); assert.equal(q(4100, 200), null);
});
test('zgłoszenia: łączenie, głosy, kierunek i wygasanie', () => {
  let r = addReport([], { type: 'police', ll: [18.67, 50.25], heading: 0 }, 0, 'a'); assert.ok(r.fresh);
  r = addReport(r.list, { type: 'police', ll: [18.6705, 50.2503], heading: 0 }, 1000, 'b'); assert.equal(r.fresh, false); assert.equal(r.list[0].yes, 2);
  assert.equal(reportEvents(r.list, line, cum, 1000).length, 1); assert.equal(reportEvents(r.list.map((x) => ({ ...x, heading: 180 })), line, cum, 1000).length, 0); assert.equal(reportEvents(r.list, line, cum, 9e6).length, 0);
  let l = [{ ...r.list[0], yes: 1, mine: false }]; l = voteOn(voteOn(l, 'a', false, 1), 'a', false, 1); assert.equal(alive(l[0], 1), false);
});
test('bez serwera zgłoszenie zostaje w telefonie i niczego nie wysyła', async () => {
  let saved = [], calls = 0; const R = createReports({ getJson: async () => { calls++; }, load: () => null, save: (v) => { saved = v; }, id: () => 'x', now: () => 5 });
  assert.deepEqual(await R.add('jam', [18.67, 50.2], null, 'd'), { ok: true, shared: false, id: 'x' }); assert.equal(saved.length, 1); assert.equal(await R.refresh([18.67, 50.2]), false); assert.equal(calls, 0);
});
test('serwer zgłoszeń: zapis, odczyt sąsiedniego kwadratu, jeden głos, obce źródło odrzucone', async () => {
  const db = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
  const env = { ORIGINS: 'https://a.pl', DB: { prepare: (q) => st(q), batch: async (l) => { for (const x of l) await x.run(); } } };
  const call = async (path, body, origin = 'https://a.pl') => { const r = await W.fetch(new Request('https://w' + path, { method: body ? 'POST' : 'GET', headers: { Origin: origin }, body: body && JSON.stringify(body) }), env); return [r.status, r.status === 204 ? null : await r.json()]; };
  const A = 'a'.repeat(20), B = 'b'.repeat(20), C = 'c'.repeat(20), p = { type: 'accident', lon: 18.6712345, lat: 50.2, heading: 90, device: A };
  assert.equal((await call('/r', p, 'https://zly.pl'))[0], 403); assert.equal((await call('/r', { ...p, lon: 2 }))[0], 400);
  const [s, { id }] = await call('/r', p); assert.equal(s, 201); assert.equal((await call('/r', { ...p, device: B }))[1].merged, true);
  const got = (await call('/r/187/501'))[1].reports; assert.equal(got.length, 1); assert.deepEqual([got[0].yes, got[0].ll], [2, [18.67123, 50.2]]); assert.equal(JSON.stringify(got).includes(A), false);
  assert.equal((await call('/v', { id, still: false, device: A }))[1].counted, false); assert.equal((await call('/v', { id, still: false, device: C }))[1].counted, true);
  assert.equal((await (await W.fetch(new Request('https://w/'), env)).text()).startsWith('Serwer zgłoszeń działa'), true);
  let last = 0; for (let i = 0; i < 14; i++) [last] = await call('/r', { ...p, device: 'x'.repeat(19) + String.fromCharCode(97 + i) }); assert.equal(last, 429);
  assert.equal(db.prepare('SELECT count(*) c FROM votes WHERE who LIKE ?').get('%' + A + '%').c, 0);
});
test('serwer zgłoszeń: zaufanie, sieć, wycofanie i panel', async () => {
  const db = new DatabaseSync(':memory:'), st = (sql, a = []) => ({ bind: (...x) => st(sql, x), all: async () => ({ results: db.prepare(sql).all(...a) }), first: async () => db.prepare(sql).get(...a) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
  const env = { ORIGINS: 'https://a.pl', DB: { prepare: (q) => st(q), batch: async (l) => { for (const x of l) await x.run(); } } };
  const call = async (path, body, ip = '1') => { const r = await W.fetch(new Request('https://w' + path, { method: 'POST', headers: { Origin: 'https://a.pl', 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
  const D = (c) => c.repeat(20), P = (type, c, x = {}) => ({ type, lon: 18.67, lat: 50.2, device: D(c), ...x }), one = (id) => db.prepare('SELECT * FROM reports WHERE id=?').get(id), hours = (r) => Math.round((r.until - Date.now()) / 36e5);
  let [, { id }] = await call('/r', P('works', 'a')); assert.equal(hours(one(id)), 24);
  assert.equal((await call('/v', { id, still: true, device: D('b') }, '1'))[1].counted, false, 'ta sama sieć nie potwierdza'); assert.equal((await call('/v', { id, still: true, device: D('c') }, '2'))[1].counted, true); assert.equal(hours(one(id)), 72); assert.equal(db.prepare('SELECT good FROM trust').get().good, 1);
  [, { id }] = await call('/r', P('jam', 'a')); assert.equal((await call('/v', { id, still: false, device: D('a') }))[1].counted, true); assert.equal(one(id), undefined, 'autor wycofał');
  assert.equal((await call('/r', P('jam', 'a', { lon: 21 })))[0], 429, 'za daleko w tym samym czasie');
  for (const type of ['police', 'accident', 'hazard']) { [, { id }] = await call('/r', P(type, 'z'), '9'); for (const v of ['3', '4']) await call('/v', { id, still: false, device: D(v) }, v); }
  assert.equal((await call('/r', P('jam', 'z'), '9'))[0], 403, 'trzy odrzucone zgłoszenia');
  const list = { key: 'dlugie-haslo-1', action: 'list' }; assert.equal((await call('/admin', list))[0], 503); env.ADMIN_KEY = 'dlugie-haslo-1'; assert.equal((await call('/admin', list))[1].reports.length, 1);
  [, { id }] = await call('/r', P('pothole', 'q'), '7'); assert.equal((await call('/admin', { ...list, action: 'block', id }))[0], 200); assert.equal(one(id), undefined); assert.equal((await call('/r', P('jam', 'q'), '7'))[0], 403);
  let last; for (let i = 0; i < 9; i++) [last] = await call('/admin', { key: 'zle', action: 'list' }, '5'); assert.equal(last, 429); assert.equal((await call('/admin', list, '5'))[0], 429);
  assert.equal((await W.fetch(new Request('https://w/admin'), env)).headers.get('X-Frame-Options'), 'DENY');
});
test('niepotwierdzone zgłoszenie: podpis i głos', () => {
  const e = { kind: 'accident', at: 500, end: 500, unsure: true, votes: 1 }; assert.equal(ev.noteOf({ event: e, in: 500 }), 'Wypadek · 500 m · niepotwierdzone'); assert.equal(ev.speechOf({ event: e, in: 500 }), 'Niepotwierdzone zgłoszenie: wypadek za 500 metrów');
});
test('ostatnie cele, podsumowanie i ostrzeżenie pogodowe', () => {
  let l = addRecent([], { name: 'A', ll: [18, 50] }); l = addRecent(l, { name: 'B', ll: [19, 50] }); l = addRecent(l, { name: 'A2', ll: [18, 50] }); assert.deepEqual(l.map((x) => x.name), ['A2', 'B']);
  assert.deepEqual(quickPlaces({ home: { name: 'x', ll: [18, 50] } }, l).map((x) => x.name), ['Dom', 'Praca', 'B']);
  assert.equal(summaryText({ distanceM: 12400, durationS: 1080, avgKmh: 41.3, trafficStopS: 180, alerts: 2 }), '12,4 km · 18 min · średnio 41 km/h · postój w korkach 3 min · ostrzeżenia: 2');
  assert.match(roadNote({ temp: 0, wet: .5, fog: 0, snow: false, wind: 2 }), /śliska/); assert.equal(roadNote({ temp: 12, wet: 0, fog: 0, snow: false, wind: 3 }), '');
});
