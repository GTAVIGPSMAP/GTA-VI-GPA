import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setWallColours, wallColourOf, loadWallColours } from '../../wallcolors.js';
test('kolory ścian: znany budynek dostaje kolor, brak danych niczego nie zmienia', async () => {
  assert.equal(wallColourOf('way/1'), null); setWallColours({ k: { 'way/1': 'aabbcc' } });
  assert.equal(wallColourOf('way/1'), '#aabbcc'); assert.equal(wallColourOf('way/2'), null); assert.equal(wallColourOf(undefined), null);
  await loadWallColours('x', async () => { throw Error('brak sieci'); }); assert.equal(wallColourOf('way/1'), '#aabbcc');
});
test('plik z kolorami ma poprawny zapis', () => {
  const j = JSON.parse(readFileSync(new URL('../../dane/kolory.json', import.meta.url))); const v = Object.values(j.k);
  assert.ok(v.length > 50 && v.every((c) => /^[0-9a-f]{6}$/.test(c))); assert.match(j.zrodlo, /Mapillary/);
});
