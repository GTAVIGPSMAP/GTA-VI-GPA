import test from 'node:test';
import assert from 'node:assert/strict';
import { dataBase, CONFIG } from '../../config.js';
test('adres danych idzie za nazwą konta i repozytorium', () => {
  const raw = 'https://raw.githubusercontent.com/';
  assert.equal(dataBase('gtavigpsmap.github.io', '/neonav/mapbox.html'), raw + 'GTAVIGPSMAP/Neonav');
  assert.equal(dataBase('gtavigpsmap.github.io', '/Neonav/'), raw + 'GTAVIGPSMAP/Neonav');
  assert.equal(dataBase('innekonto.github.io', '/nazwa/'), raw + 'innekonto/nazwa');
  assert.equal(dataBase('innekonto.github.io', '/mapbox.html', 'a/b'), raw + 'a/b'); // strona w katalogu głównym
  assert.equal(dataBase('localhost', '/', 'a/b'), raw + 'a/b');
  assert.equal(CONFIG.app.name, 'Neonav');
  assert.match(CONFIG.services.regions, /\/polska-ulice$/);
});
