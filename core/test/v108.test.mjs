import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from '../../ground.js';
const tick = () => new Promise((r) => setTimeout(r, 1));
test('kafle: najwyżej kilka naraz, po 429 ponowienie, na końcu oddaje błąd', async () => {
  let now = 0, top = 0; const hits = {};
  const q = createQueue({ max: 3, tries: 3, wait: tick, get: async (u) => { now++; top = Math.max(top, now); await tick(); now--; hits[u] = (hits[u] || 0) + 1; return { status: u === 'zly' ? 429 : hits[u] < 2 ? 429 : 200 }; } });
  const r = await Promise.all([...'abcdefgh', 'zly'].map((u) => q(u)));
  assert.ok(top <= 3); assert.ok(r.slice(0, 8).every((x) => x.status === 200)); assert.equal(r[8].status, 429); assert.equal(hits.zly, 3);
});
test('przerwany kafel nie blokuje kolejki', async () => {
  const q = createQueue({ max: 1, get: async () => { await tick(); return { status: 200 }; } }), c = new AbortController(); c.abort();
  const a = q('a'), b = q('b', c.signal), d = q('d'); await assert.rejects(b); assert.equal((await a).status, 200); assert.equal((await d).status, 200);
});
