import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEntitlements, verifyPass } from '../../entitlements.js';
import { FLAGS, flagsFor, compare, cityLook } from '../../features.js';
import { createRegions, createPacks, packTiles, unpackTile } from '../../regions.js';
import { createAreaLoader } from '../../area.js';
import { createCache } from '../../buildings/cache.js';
const src = readFileSync(new URL('../../worker/billing.js', import.meta.url), 'utf8'), W = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), pub = await crypto.subtle.exportKey('jwk', pair.publicKey), priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
const install = 'a'.repeat(32), DAY = 864e5, mem = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), del: (k) => m.delete(k) }; };
const pass = (o = {}) => W.sign({ v: 1, tier: 'pro', install, iat: 1000, exp: 1000 + 7 * DAY, ...o }, priv), buy = { purchases: async () => [{ token: 'x' }] };
const make = (o = {}) => { let t = 2000; const store = mem(), e = createEntitlements({ store, billing: buy, exchange: () => pass(), publicKey: pub, install, release: true, now: () => t, ...o }); return { e, store, at: (v) => { t = v; } }; };
test('flagi: PRO zawiera całe FREE, a bezpieczeństwo jazdy jest za darmo', () => {
  const f = flagsFor('free'), p = flagsFor('pro');
  for (const k of Object.keys(FLAGS)) assert.ok(!f[k] || p[k], k);
  for (const k of ['route', 'radar', 'alerts', 'search', 'blocks']) assert.equal(f[k], true);
  assert.equal(flagsFor('cokolwiek').offline, false); assert.equal(cityLook(f).facades, false); assert.ok(compare().length > 10);
});
test('podpis: tylko serwer nadaje PRO', async () => {
  const good = await pass(); assert.equal((await verifyPass(good, pub, { install, now: 2000 })).tier, 'pro');
  const [b, s] = good.split('.'), fake = Buffer.from(JSON.stringify({ v: 1, tier: 'pro', install, iat: 0, exp: 9e15 })).toString('base64url');
  for (const [x, o] of [[fake + '.' + s, {}], [b, {}], ['', {}], [null, {}], [good, { install: 'b'.repeat(32) }], [good, { now: 1000 + 8 * DAY }], [good, { now: 1000 - 2 * DAY }]]) assert.equal(await verifyPass(x, pub, { install, now: 2000, ...o }), null);
  assert.equal(await verifyPass(good, null, { install }), null);
});
test('zakup, brak sieci, wygaśnięcie i zwrot', async () => {
  const a = make(); assert.equal((await a.e.load()).tier, 'free'); let seen = 0; a.e.onChange(() => { seen++; throw Error('błąd widoku'); });
  assert.equal((await a.e.refresh()).tier, 'pro'); assert.equal(seen, 1);
  const off = createEntitlements({ store: a.store, billing: { purchases: async () => { throw Error('offline'); } }, exchange: async () => { throw Error('offline'); }, publicKey: pub, install, release: true, now: () => 2 * DAY });
  assert.equal((await off.load()).tier, 'pro'); assert.equal((await off.refresh()).tier, 'pro');
  const late = createEntitlements({ store: a.store, billing: null, exchange: null, publicKey: pub, install, release: true, now: () => 9 * DAY }); assert.deepEqual([(await late.load()).tier, late.state.reason], ['free', 'wygasło']);
  const refund = createEntitlements({ store: a.store, billing: buy, exchange: async () => { throw Object.assign(Error('zwrot'), { revoked: true }); }, publicKey: pub, install, release: true, now: () => 3000 }); await refund.load(); assert.equal((await refund.refresh()).tier, 'free'); assert.equal(a.store.get('pass'), null);
  const none = make({ billing: { purchases: async () => [] } }); none.store.set('pass', await pass()); assert.equal((await none.e.refresh()).tier, 'free');
});
test('wydanie ignoruje przełącznik podglądu', async () => {
  const r = make({ billing: null }); r.store.set('preview', 'pro'); assert.equal((await r.e.load()).tier, 'free'); assert.equal(r.e.preview('pro').tier, 'free');
  const d = make({ release: false }); assert.equal((await d.e.load()).tier, 'pro'); assert.equal(d.e.preview('free').tier, 'free');
});
test('serwer: stany subskrypcji', () => {
  const s = (state, days, id = 'pro_rok') => W.decide({ subscriptionState: 'SUBSCRIPTION_STATE_' + state, lineItems: [{ productId: id, expiryTime: new Date(days * DAY).toISOString() }] }, ['pro_rok'], 10 * DAY).ok;
  assert.deepEqual([s('ACTIVE', 20), s('IN_GRACE_PERIOD', 11), s('CANCELED', 12), s('CANCELED', 9), s('ON_HOLD', 20), s('PAUSED', 20), s('EXPIRED', 9), s('PENDING', 20), s('ACTIVE', 20, 'inny')], [true, true, true, false, false, false, false, false, false]);
});
test('serwer: potwierdza zakup w Google i nie wydaje dokumentu bez tego', async () => {
  const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']), pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', rsa.privateKey)).toString('base64') + '\n-----END PRIVATE KEY-----';
  const env = { PACKAGE: 'pl.x', PRODUCTS: 'pro_rok', ORIGINS: 'https://localhost', GOOGLE_SA: JSON.stringify({ client_email: 'a@b', private_key: pem }), SIGN_KEY: JSON.stringify(priv), LIMIT: { limit: async () => ({ success: true }) } }; const calls = []; let ack = 200;
  globalThis.fetch = async (u, i) => { u = String(u); calls.push(u); if (u.includes('oauth2')) return Response.json({ access_token: 't', expires_in: 3600 }); if (u.endsWith(':acknowledge')) return new Response('{}', { status: ack }); return Response.json({ subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING', lineItems: [{ productId: 'pro_rok', expiryTime: new Date(Date.now() + 30 * DAY).toISOString() }] }); };
  const ask = (o = {}, h = { Origin: 'https://localhost' }) => W.default.fetch(new Request('https://w/pro', { method: 'POST', headers: h, body: JSON.stringify({ token: 'k'.repeat(40), install, ...o }) }), env);
  const r = await ask(), j = await r.json(); assert.equal(r.status, 200); assert.ok(calls.some((u) => u.endsWith(':acknowledge'))); const p = await verifyPass(j.pass, pub, { install }); assert.ok(p.exp <= Date.now() + 7 * DAY);
  ack = 500; assert.equal((await ask()).status, 502); assert.equal((await ask({}, { Origin: 'https://zly' })).status, 403); assert.equal((await ask({ install: 'x' })).status, 400);
});
const M = { v: 1, wersja: '1', bbox: [18.6, 50.2, 18.8, 50.4], z: { okolica: 14, punkty: 11 }, okolica: { 9041: [5535], 9042: [5535] }, punkty: { 1130: [691] }, regiony: [{ id: 't', nazwa: 'Test', bbox: [18.6, 50.2, 18.8, 50.4], bajty: 9 }] };
const file = { e: [['w', 10, { highway: 'primary' }, [[18.67, 50.29], [18.7, 50.29]]], ['n', 3, { shop: 'supermarket' }, [18.671, 50.291]], ['r', 13, { building: 'yes' }, [[18.67, 50.29], [18.671, 50.29], [18.671, 50.291], [18.67, 50.29]]]] };
const db = () => { const m = new Map(); return { m, get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, keys: async (p) => [...m.keys()].filter((k) => k.startsWith(p)), del: async (l) => l.forEach((k) => m.delete(k)) }; };
test('własne kafle: bez dubli, poza obszarem null, w wydaniu Overpass nigdy nie jest pytany', async () => {
  const net = async (u) => u.endsWith('manifest.json') ? M : file, R = createRegions({ edge: false, base: 'b', cache: createCache({ idb: null }), fetchJson: net });
  const a = await R.area([18.67, 50.29]); assert.deepEqual(a.map((e) => e.type), ['way', 'node', 'relation']); assert.equal(a[2].members[0].geometry.length, 4); assert.equal(await R.area([21, 52]), null);
  const none = { load: async () => ({ buildings: [], covered: false, partial: false, note: '' }) }, load = createAreaLoader({ cache: createCache({ idb: null }), overpass: false, regions: R, fetchText: async () => { throw Error('Overpass!'); }, providers: { geoportal: none, osm: none, overture: none, mapbox: none } });
  assert.equal((await load({ origin: [18.67, 50.29], query: 'q' })).elements.length, 3); assert.equal((await load({ origin: [21, 52], query: 'q' })).elements.length, 0);
});
test('paczka: przerwana dokańcza się, potem działa bez sieci, usuwa tylko swoje', async () => {
  const d = db(); let n = 0; const P = createPacks({ base: 'b', db: d, lanes: 1, fetchJson: async () => { if (++n === 2) throw Error('sieć'); return file; } }), reg = M.regiony[0];
  assert.equal(packTiles(M, reg).length, 3); assert.equal((await P.download(M, reg)).ready, false); assert.equal((await P.list()).t, undefined);
  n = 9; assert.equal((await P.download(M, reg)).ready, true); assert.equal(n, 10);
  const R = createRegions({ edge: false, base: 'b', cache: createCache({ idb: null }), packs: P, fetchJson: async () => { throw Error('offline'); } }); assert.equal((await R.area([18.67, 50.29])).length, 3); assert.equal((await R.points([[18.67, 50.29]])).length, 3);
  await P.remove(M, reg); assert.deepEqual([...d.m.keys()].filter((k) => k.startsWith('1/')), []); assert.equal(unpackTile(null).length, 0);
});
test('kafle: przy granicy województwa pytamy inne źródło, a pomiar odcinkowy ma swoje punkty', async () => {
  const row = [5534, 5535, 5536], m = { ...M, bbox: [18, 50, 20, 51], okolica: { 9040: row, 9041: row, 9042: row }, punkty: { 1130: [691] } }, f = { e: [['e', 7, { type: 'enforcement', enforcement: 'average_speed', maxspeed: '70' }, [['from', 18.66, 50.29], ['to', 18.67, 50.29]]]] };
  const R = createRegions({ base: 'b', cache: createCache({ idb: null }), fetchJson: async (u) => (u.endsWith('manifest.json') ? m : f) });
  assert.equal(await R.area([19.9, 50.06]), null, 'Kraków leży w prostokącie Śląska, ale nie mamy jego danych'); assert.equal(await R.points([[18.66, 50.29], [19.9, 50.06]]), null);
  const [e] = await R.points([[18.66, 50.29]]); assert.equal(e.type, 'relation'); assert.deepEqual(e.members[0], { type: 'node', role: 'from', lon: 18.66, lat: 50.29 });
});
