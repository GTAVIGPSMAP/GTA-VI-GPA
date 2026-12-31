import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFirms, plan, firmWords, addOwn } from '../../firms.js';
import { createSearch } from '../../search.js';
const pos = [18.67, 50.29];
const files = { 'i/sa': { 'salon_@18_100': 2, 'salon_@21_104': 1, salonik: 1 }, 'i/kw': { kwiat: 2 }, 'i/tr': { transb: 1 }, 's/sa/salon_@18_100': [['Salon Kwiat', 18.6, 50.2, 'Długa 1', 'Gliwice', 'x'], ['Salon Inny', 18.7, 50.3, '', 'Zabrze', 'atm']], 's/kw/kwiat': [['Salon Kwiat', 18.6, 50.2, 'Długa 1', 'Gliwice', 'flowers_and_gifts_store'], ['Kwiatek', 21, 52, '', 'Warszawa', '']], 's/tr/transb': [['Transbudex Sp. z o.o.', 18.9, 50.1, 'Fabryczna 3', 'Knurów', 'manufacturer']] };
const make = (log = []) => createFirms({ base: 'https://f', getJson: async (u) => { const k = u.slice(10, -5); log.push(k); if (!(k in files)) throw Object.assign(Error('404'), { status: 404 }); return files[k]; } });
test('firmy: wybiera rzadsze słowo i nie czyta wielkich plików', async () => { const log = [], r = await make(log)('salon kwiat', pos); assert.deepEqual([r[0].name, r[0].where, r[0].kind], ['Salon Kwiat', 'Długa 1, Gliwice', 'Kwiaty i prezenty']); assert.ok(!log.includes('s/sa/salon_@18_100')); });
test('firmy: częste słowo tylko z okolicy, forma prawna bez znaczenia', async () => {
  assert.deepEqual(plan(files['i/sa'], 'salon', pos).keys, ['salon_@18_100', 'salonik']); assert.deepEqual(firmWords('Transbudex Sp. z o.o.'), ['transbudex']);
  assert.equal((await make()('TRANSBUDEX spółka z o.o.', pos))[0].name, 'Transbudex Sp. z o.o.'); assert.equal((await make()('transbudex knurów', pos)).length, 1); assert.equal((await make()('zzz nic', pos)).length, 0);
});
test('firmy: literówka wybaczona dopiero po SZUKAJ', async () => { assert.equal((await make()('trasnbudex', pos)).length, 0); const r = await make()('trasnbudex', pos, { fuzzy: true }); assert.equal(r[0].guess, true); const k = await make()('transbudek', pos, { fuzzy: true }); assert.equal(k[0].name, 'Transbudex Sp. z o.o.'); });
test('szukanie: firma spoza OSM trafia na listę, własne miejsce wygrywa, awaria spisu nie psuje reszty', async () => {
  const s = (firms, own = () => []) => createSearch({ getJson: async () => ({ features: [] }), mapbox: async () => ({ features: [] }), firms, own });
  assert.equal((await s(make())('transbudex', pos))[0].where, 'Fabryczna 3, Knurów');
  const mine = addOwn(null, { name: 'Transbudex', ll: [18.6, 50.2] }); assert.equal((await s(make(), () => mine)('transbudex', pos))[0].own, true); assert.equal(addOwn(mine, { name: 'TRANSBUDEX', ll: [1, 2] }).length, 1);
  assert.deepEqual(await s(async () => { throw Error('brak sieci'); })('transbudex', pos), []);
});
