import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tilesFor, nextFrom, mergeRuns, aim, createTransit } from '../../transit.js';
const W = [17.03, 51.1], T = { l: ['7', 'A'], h: ['Dwa', 'Rynek'], s: [['x_1', 'Jeden', 17.03, 51.1, 3, [[0, 0, 2, [480, 10, 10]], [1, 1, 1, [1445]]]]] };
test('rozkłady: maska dni, odstępy minut i kurs po północy z poprzedniego dnia', () => {
  const g = [{ line: '7', head: 'Dwa', mask: 2, mins: [480, 490, 500] }, { line: 'A', head: 'Rynek', mask: 1, mins: [1445] }];
  assert.deepEqual(nextFrom(g, '20261230', new Date(2026, 11, 31, 8, 5)).map((d) => new Date(d.at).getMinutes()), [10, 20]);
  assert.equal(nextFrom(g, '20261230', new Date(2026, 11, 31, 0, 1))[0].line, 'A'); assert.equal(nextFrom(g, '20261230', new Date(2027, 0, 1, 8, 0)).length, 0);
  assert.ok(tilesFor(W, 300).includes('851_5110')); assert.ok(tilesFor(W, 300).length <= 4);
});
test('rozkłady: ten sam kurs z dwóch źródeł raz, wersja na żywo wygrywa', () => { const r = mergeRuns([{ line: 'S1', head: 'Gliwice', at: 6e5, planned: 6e5, delay: null }, { line: 'S1', head: 'GLIWICE', at: 72e4, planned: 6e5, delay: 120 }]); assert.equal(r.length, 1); assert.equal(r[0].delay, 120); });
test('kamera: wybiera przystanek, na który patrzy, a stojąc przy słupku nie wymaga celowania', () => {
  const s = [{ id: 'n', ll: [17.03, 51.1005], kind: 3 }, { id: 'e', ll: [17.0309, 51.1], kind: 3 }, { id: 'far', ll: [17.03, 51.104], kind: 3 }];
  assert.equal(aim(s, W, 0, 8)[0].stop.id, 'n'); assert.equal(aim(s, W, 90, 8)[0].stop.id, 'e'); assert.equal(aim(s, W, 200, 8).length, 0); assert.equal(aim([{ id: 'x', ll: [17.03005, 51.1], kind: 3 }], W, 270, 8)[0].here, true);
});
test('odjazdy: kraj, brak kafla to nie błąd, awaria tak', async () => {
  const m = { od: '20261230', dni: 10 }, mk = (f) => createTransit({ base: 'b', getJson: async (u) => u.endsWith('manifest.json') ? m : f(u) }), no = () => { throw Object.assign(Error(), { status: 404 }); };
  const t = mk((u) => u.endsWith('851_5110.json') ? T : no()), n = await t.near(W, 200); assert.equal(n[0].name, 'Jeden'); const d = await t.departures(n[0], new Date(2026, 11, 31, 7, 55)); assert.deepEqual([d.list[0].line, d.list.length, d.stale, d.live], ['7', 3, false, false]); assert.equal((await t.departures(n[0], new Date(2027, 1, 1))).stale, true);
  await assert.rejects(mk(() => { throw Error('sieć'); }).near(W, 200)); const p = await t.panel(W); assert.deepEqual((await p('stops.json'))[0], ['x_1', 'Jeden', 51.1, 17.03]); assert.equal((await p('d/x_1.json')).length, 4); assert.ok((await p('meta.json')).days['20261231'].includes(2));
});
