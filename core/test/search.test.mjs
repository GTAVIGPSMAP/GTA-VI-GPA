import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearch, rank, split, fromPhoton } from '../../search.js';
const home = [18.67, 50.29];
const ph = (name, key, value, lon, lat, o = {}) => ({ geometry: { coordinates: [lon, lat] }, properties: { name, osm_key: key, osm_value: value, countrycode: 'PL', ...o } });
const geo = (name, lon, lat, feature_type = 'street', place = '') => ({ geometry: { coordinates: [lon, lat] }, properties: { name, feature_type, place_formatted: place } });
const make = (photon, geocode, box = []) => {
  const urls = [];
  const run = createSearch({ getJson: async (u) => { urls.push(u); return { features: photon(new URL(u).searchParams.get('q')) }; }, mapbox: async (u) => { urls.push(u); return { features: u.includes('searchbox') ? box : geocode(new URL(u).searchParams.get('q')) }; } });
  return { run, urls };
};
test('galeria z drugiego końca Polski wygrywa z przypadkową ulicą obok', async () => {
  const s = make(() => [ph('Atrium Felicity', 'shop', 'mall', 22.63, 51.23, { city: 'Lublin' })], () => [geo('Felicjana', 18.68, 50.29)]);
  const r = await s.run('felicity', home);
  assert.deepEqual(r.map((x) => x.name), ['Atrium Felicity']);
  assert.equal(r[0].where, 'Lublin');
});
test('sama sieć: najbliższy sklep pierwszy, przystanek na końcu', () => {
  const items = fromPhoton({ features: [ph('Auchan', 'shop', 'supermarket', 19.02, 50.26), ph('Auchan', 'highway', 'bus_stop', 18.671, 50.29), ph('Auchan', 'shop', 'supermarket', 18.66, 50.27), ph('Auchan', 'shop', 'supermarket', 18.6599, 50.2699), ph('Auchan', 'shop', 'supermarket', 14.5, 50.27, { countrycode: 'CZ' })] });
  const r = rank(items, 'auchan', home);
  assert.deepEqual(r.map((x) => x.ll[0]), [18.66, 19.02, 18.671]);
});
test('ulica w danych sklepu i odmiana miasta', () => {
  const items = fromPhoton({ features: [ph('Auchan', 'shop', 'supermarket', 18.67, 50.291, { street: 'Inna', city: 'Zabrze' }), ph('Auchan', 'shop', 'supermarket', 18.65, 50.26, { street: 'Rybnicka', housenumber: '207', city: 'Gliwice' })] });
  assert.equal(rank(items, 'Auchan Rybnicka', home)[0].where, 'Rybnicka 207, Gliwice');
  assert.equal(rank(items, 'auchan w Gliwicach', home)[0].ll[0], 18.65);
});
test('sklep bez ulicy w danych: szukany przy podanej ulicy', async () => {
  const s = make((q) => q === 'auchan' ? [ph('Auchan', 'shop', 'supermarket', 18.651, 50.261), ph('Auchan', 'shop', 'supermarket', 19.02, 50.26)] : [], (q) => q === 'rybnicka' ? [geo('Rybnicka', 18.65, 50.262)] : [geo('Rybnicka', 18.65, 50.262)]);
  const r = await s.run('auchan rybnicka', home);
  assert.deepEqual([r[0].name, r[0].ll[0], r[1].name], ['Auchan', 18.651, 'Rybnicka']);
  assert.deepEqual(split('silesia city center katowice'), { what: 'silesia city center', near: 'katowice' });
});
test('adres działa jak dotąd, płatne wyszukiwanie tylko po SZUKAJ i bez wyniku', async () => {
  const a = make(() => [], () => [geo('Rybnicka 5', 18.65, 50.262, 'address')]);
  assert.equal((await a.run('Rybnicka 5', home, { final: true }))[0].name, 'Rybnicka 5');
  assert.ok(!a.urls.some((u) => u.includes('searchbox')));
  const b = make(() => [], () => [], [{ geometry: { coordinates: [18.6, 50.3] }, properties: { name: 'Nowy Sklep', feature_type: 'poi' } }]);
  assert.equal((await b.run('nowy sklep', home)).length, 0);
  assert.equal((await b.run('nowy sklep', home, { final: true }))[0].name, 'Nowy Sklep');
});
test('awaria jednego źródła nie psuje wyszukiwania', async () => {
  const run = createSearch({ getJson: async () => { throw Error('x'); }, mapbox: async () => ({ features: [geo('Rybnicka', 18.65, 50.26)] }), local: () => [{ name: 'Forum Gliwice', position: [18.67, 50.3], category: 'mall', brandId: 'forum_gliwice' }] });
  assert.equal((await run('rybnicka', home))[0].name, 'Rybnicka');
  assert.equal((await run('forum', home))[0].name, 'Forum Gliwice');
});
