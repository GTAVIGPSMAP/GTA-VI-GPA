import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../worker/api-proxy.js', import.meta.url), 'utf8');
const { default: proxy } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const O = 'https://app.pl', ctx = { waitUntil() {} }, env = (o = {}) => ({ ORIGINS: O, PHOTON_URL: 'https://photon.moj.pl/api/', OVERPASS_URL: 'https://osm.moj.pl/', ROUTING_URL: 'https://trasa.moj.pl/route', ROUTING_KEY: 'tajne', LIMIT: { limit: async () => ({ success: true }) }, ...o });
globalThis.caches = { default: { match: async () => null, put: async () => {} } };
const call = async (path, init = {}, e = env()) => { const sent = []; globalThis.fetch = async (u, i) => { sent.push([String(u), i]); return new Response('{"ok":1}', { headers: { 'Content-Type': 'application/json' } }); }; const r = await proxy.fetch(new Request('https://w.dev' + path, { headers: { Origin: O }, ...init }), e, ctx); return { r, sent }; };
test('pośrednik: tylko nasza aplikacja, limit, brak konfiguracji zamyka dostęp', async () => {
  assert.equal((await call('/szukaj?q=a', { headers: { Origin: 'https://zly.pl' } })).r.status, 403);
  assert.equal((await call('/szukaj?q=a', {}, env({ LIMIT: undefined }))).r.status, 503);
  const l = await call('/szukaj?q=a', {}, env({ LIMIT: { limit: async () => ({ success: false }) } })); assert.equal(l.r.status, 429); assert.equal(l.r.headers.get('Retry-After'), '60'); assert.equal(l.sent.length, 0);
  assert.equal((await call('/cokolwiek')).r.status, 404); assert.equal((await call('/osm')).r.status, 405);
});
test('pośrednik: klucz zostaje na serwerze, obce parametry odpadają', async () => {
  const s = await call('/szukaj?q=auchan&url=https://zly.pl'); assert.equal(s.r.status, 200); assert.match(s.sent[0][0], /^https:\/\/photon\.moj\.pl\/api\/\?q=auchan$/);
  const t = await call('/trasa', { method: 'POST', body: '{}', headers: { Origin: O } }); assert.match(t.sent[0][0], /api_key=tajne/); assert.ok(![...t.r.headers.values()].join().includes('tajne'));
  assert.equal((await call('/osm', { method: 'POST', body: 'x'.repeat(30000), headers: { Origin: O } })).r.status, 413);
});
