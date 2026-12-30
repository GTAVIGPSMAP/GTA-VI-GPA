import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGuide, doText, farText, laneText, polishVoices, signOf, targetText } from '../../voice.js';
const S = (type, modifier, at, x = {}) => ({ at, maneuver: { type, modifier, exit: x.exit, location: [18 + at / 1e5, 50] }, ...x });
test('odległości po polsku', () => {
  assert.deepEqual([40, 120, 290, 640, 960, 1500, 2100, 5000, 12000, 22000].map(farText), ['40 metrów', '100 metrów', '300 metrów', '600 metrów', 'kilometr', 'półtora kilometra', '2 kilometry', '5 kilometrów', '12 kilometrów', '22 kilometry']);
});
test('kierunki z tablic i numery dróg', () => {
  assert.deepEqual(signOf({ destinations: 'A4, E40: Katowice, Wrocław, Kraków' }), { road: 'A4', towns: ['Katowice', 'Wrocław'] });
  assert.equal(targetText(S('off ramp', 'right', 0, { destinations: 'A4: Katowice' })), ' na A4, kierunek Katowice'); assert.equal(targetText(S('turn', 'left', 0, { name: 'Szpitalna', ref: '921' })), ', Szpitalna');
  assert.equal(targetText(S('turn', 'left', 0, { ref: '78' })), ' na drogę 78'); assert.equal(targetText(S('turn', 'left', 0, { ref: 'E 40; A 4' })), ' na A4'); assert.equal(targetText(S('turn', 'left', 0)), '');
  assert.equal(doText(S('roundabout', 'right', 0, { exit: 2 })), 'na rondzie zjedź drugim zjazdem'); assert.equal(doText(S('new name', 'straight', 0)), ''); assert.equal(doText(S('arrive', 'left', 0)), 'cel podróży będzie po lewej stronie');
});
const L = (...a) => ({ intersections: [{ lanes: a.map((v) => ({ valid: !!v, active: !!v, indications: ['straight'] })) }] });
test('pasy tylko, gdy wybór ma znaczenie', () => {
  assert.equal(laneText(L(0, 0, 1)), 'zajmij prawy pas'); assert.equal(laneText(L(1, 1, 0)), 'jedź jednym z dwóch lewych pasów'); assert.equal(laneText(L(1, 1)), ''); assert.equal(laneText(L(1, 0, 1)), ''); assert.equal(laneText({}), '');
});
const drive = (steps, speed, from, to) => { const g = createGuide(), out = []; for (let at = from; at < to; at += 5) { const step = steps.find((s) => s.at > at + 8) || steps.at(-1), r = g.next({ steps, step, toTurn: Math.max(0, step.at - at), speed, car: true, warn: 300, now: 60 }); if (r) out.push(r.text); } return out; };
test('przejazd: trzy komunikaty na trasie szybkiej, dwa w mieście, bez powtórek', () => {
  const steps = [S('off ramp', 'right', 6000, { destinations: 'A4: Katowice', ...L(0, 0, 1) }), S('arrive', '', 9000)];
  assert.deepEqual(drive(steps, 33, 0, 6200), ['Jedź prosto przez 6 kilometrów', 'Za 2 kilometry zjedź w prawo na A4, kierunek Katowice', 'Za 700 metrów zjedź w prawo na A4, kierunek Katowice. Zajmij prawy pas', 'Zjedź w prawo na A4', 'Jedź prosto przez 3 kilometry']);
  const city = [S('turn', 'right', 500, { name: 'Szpitalna' }), S('turn', 'left', 570, { name: 'Dworcowa' }), S('arrive', 'right', 1000)];
  assert.deepEqual(drive(city, 13, 0, 990), ['Za 250 metrów skręć w prawo, Szpitalna, potem od razu skręć w lewo', 'Skręć w prawo, Szpitalna', 'Skręć w lewo, Dworcowa', 'Za 250 metrów cel podróży będzie po prawej stronie']);
});
test('wybór głosu', () => { assert.deepEqual(polishVoices([{ name: 'Samantha', lang: 'en-US' }, { name: 'Zosia', lang: 'pl-PL', localService: true }, { name: 'Ewa (Enhanced)', lang: 'pl-PL', localService: true }]).map((v) => v.name), ['Ewa (Enhanced)', 'Zosia']); });
