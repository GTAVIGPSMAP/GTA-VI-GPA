import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, KINDS, KIND_SIZE, LIMITS, GLB_MAX, findModels, cleanOwn, cleanPlate, cleanLamp, ownSpec, fitSpec, homography, project, goodQuad, rectify, fitSize, pickColor, findWheels,sideFromWheels,goodSide,sideMarks,doorSpots,findTyres,matchGain,spline,modelMarks,goodMarks,findLamps,guessMarks,unwrap,bodyColor,islands,wheelOf,paintOf,GLB_RAW, glbError } from '../../mojeauto.js';
import { pickRide, carSpec, rideName } from '../../garage.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, a + ' ' + b);
test('moje auto: tabela ma tylko sensowne i niepowtarzalne wiersze', () => {
  assert.ok(MODELS.length >= 45); assert.equal(new Set(MODELS.map((m) => m.name + m.from)).size, MODELS.length);
  for (const m of MODELS) { assert.ok(KINDS.some((k) => k[0] === m.body), m.name); for (const k of ['len', 'width', 'height', 'base']) assert.ok(Number.isInteger(m[k]) && m[k] >= LIMITS[k][0] && m[k] <= LIMITS[k][1], m.name + k); assert.ok(m.base > m.len * 0.52 && m.base < m.len * 0.68, m.name); assert.ok(!m.to || m.to >= m.from); }
  const o = MODELS[0]; assert.deepEqual([o.name, o.body, o.len, o.width, o.height, o.base], ['Skoda Octavia', 'liftback', 4698, 1829, 1470, 2686]);
});
test('moje auto: podpowiedzi rozumieją rok, nadwozie, skróty i ogonki', () => {
  for (const q of ['Skoda Octavia 2025, sedan', 'škoda octavia', 'octavia 2025']) { const m = findModels(q)[0]; assert.equal(m.name, 'Skoda Octavia'); assert.equal(m.from, 2024); }
  assert.equal(findModels('octavia 2021')[0].from, 2020); assert.equal(findModels('octavia kombi 2025')[0].name, 'Skoda Octavia Combi'); assert.match(findModels('vw golf')[0].name, /Golf/);
  for (const q of ['', '   ', 'polonez', '2025', null, '<%>']) assert.deepEqual(findModels(q), []);
});
test('moje auto: zepsuty albo wrogi zapis nie szkodzi', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}, { body: '__proto__' }, { body: 'suv<script>' }]) assert.equal(cleanOwn(bad), null);
  const o = cleanOwn({ body: 'kombi', name: '<img onerror=x>\u202e\u0000', len: NaN, width: 1e9, height: '1500', base: 99999, paint: 'url(x)', plate: 'sk <1> 23;4567890', text: 'a'.repeat(99), wheel: 'constructor', rim: {}, tint: 1, photo: 'tak', lamp: { x0: 'a' }, turn: -3, stamp: Infinity, extra: 1 });
  assert.ok(!/[<>\u202e\u0000]/.test(o.name + o.text + o.plate)); assert.deepEqual([o.len, o.width, o.height, o.paint, o.wheel, o.tint, o.photo, o.lamp, o.turn, o.stamp], [KIND_SIZE.kombi[0], 2200, 1500, '#8f979f', 'multi', false, false, null, 1, 0]);
  assert.ok(o.base <= o.len - 1000 && o.text.length === 14 && o.plate.length <= 9); assert.ok(!('extra' in o)); assert.deepEqual(cleanOwn(JSON.parse(JSON.stringify(o))), o); assert.equal(cleanPlate('sk 12-345'), 'SK 12345');
  assert.equal(cleanLamp({ x0: 0.5, x1: 0.51, y0: 0, y1: 1 }), null); assert.deepEqual(cleanLamp({ x0: 2, x1: 0.5, y0: 0.6, y1: 0.4 }), { x0: 0.5, x1: 1, y0: 0.4, y1: 0.6 });
});
test('moje auto w garażu: tylko PRO, bez PRO zostaje sedan, a zapis się nie zmienia', () => {
  const s = { car: 'own', own: { name: 'Skoda Octavia', body: 'liftback', paint: '#112233' }, paint: '#ff0000' }, copy = JSON.stringify(s);
  const r = pickRide(s, true); assert.equal(r.car.id, 'own'); assert.equal(rideName(r), 'Skoda Octavia'); const c = carSpec(r); assert.deepEqual([c.body, c.paint, c.emblem, c.name], ['liftback', '#112233', false, undefined]);
  const f = pickRide(s, false); assert.equal(f.car.id, 'sedan'); assert.equal(f.own, null); assert.equal(JSON.stringify(s), copy); assert.equal(pickRide({ car: 'own', own: 'x' }, true).car.id, 'sedan');
});
const S = { len: 4.5, R: 0.33, axle: [-1.4, 1.3], track: 0.77, half: [[0, 0.7], [0.5, 0.9], [1, 0.7]], roof: [[0, 0.6]], deck: [[0, 0.8], [1, 1]], belt: [[0, 0.7], [1, 0.9]], top: [[0.2, 1], [0.5, 1.45], [1, 1]], sill: [[0, 0.2], [1, 0.3]], plate: 0.6 };
test('moje auto: wymiary trafiają do opisu, koła zostają okrągłe', () => {
  assert.equal(fitSpec(S, null), S);
  for (const m of MODELS) { const f = fitSpec(S, ownSpec(cleanOwn(m)).dims); near(f.len + 0.145, m.len / 1000); near(f.axle[1] - f.axle[0], m.base / 1000, 0.02); near(Math.max(...f.half.map((p) => p[1])) * 2 + 0.04, m.width / 1000); near(Math.max(...f.top.map((p) => p[1])) + 0.012, m.height / 1000); assert.ok(f.track + 0.11 < m.width / 2000 + 0.001 && f.R > 0.26 && f.R < 0.46); }
  for (const len of [2500, 6500]) for (const width of [1300, 2200]) for (const height of [1100, 2900]) for (const base of [1600, 4200]) { const f = fitSpec(S, ownSpec(cleanOwn({ body: 'suv', len, width, height, base })).dims); assert.ok(f.axle[0] - f.R > -f.len / 2 && f.axle[1] + f.R < f.len / 2 && f.axle[1] > f.axle[0]); }
});
test('moje auto: prostowanie zdjęcia', () => {
  const q = [[10, 20], [90, 10], [95, 88], [5, 80]], H = homography(q); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { const p = project(H, u, v); near(p[0], q[i][0]); near(p[1], q[i][1]); });
  assert.equal(homography([[0, 0], [0, 0], [0, 0], [0, 0]]), null);
  assert.ok(goodQuad([[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]])); assert.ok(!goodQuad([[0.9, 0.1], [0.1, 0.1], [0.9, 0.9], [0.1, 0.9]])); assert.ok(!goodQuad([[0.1, 0.1], [0.12, 0.1], [0.12, 0.12], [0.1, 0.12]])); assert.ok(!goodQuad([[0, NaN], [1, 0], [1, 1], [0, 1]])); assert.ok(!goodQuad(null));
  // szachownica 2×2 widziana pod kątem wraca do czterech równych pól
  const w = 200, h = 160, src = new Uint8ClampedArray(w * h * 4), Q = [[30, 20], [170, 40], [180, 140], [20, 120]], hq = homography(Q); for (let i = 0; i < 260; i++) for (let j = 0; j < 260; j++) { const [x, y] = project(hq, (i + 0.5) / 260, (j + 0.5) / 260), o = ((y | 0) * w + (x | 0)) * 4; src[o] = (i < 130) === (j < 130) ? 255 : 0; src[o + 3] = 255; }
  const out = rectify(src, w, h, Q, 40, 40), at = (x, y) => out[(y * 40 + x) * 4]; assert.ok(at(8, 8) > 200 && at(31, 31) > 200 && at(31, 8) < 50 && at(8, 31) < 50);
  assert.deepEqual(fitSize(4000, 3000, 768), [768, 576]); assert.deepEqual(fitSize(300, 200, 768), [300, 200]);
});
test('moje auto: kolor ze zdjęcia to średnia łatki, ciemne zdjęcie lekko rozjaśnione', () => {
  const img = (c, white) => { const d = new Uint8ClampedArray(100 * 100 * 4); for (let i = 0; i < 1e4; i++) { const v = i % 100 < 50 ? c : [white, white, white]; d.set([...v, 255], i * 4); } return d; };
  assert.equal(pickColor(img([100, 20, 30], 230), 100, 100, 20, 50), '#64141e'); assert.equal(pickColor(img([100, 20, 30], 90), 100, 100, 20, 50), '#7d1926'); assert.equal(pickColor(img([1, 2, 3], 255), 100, 100, -50, 500), null);
});
test('moje auto: koła w modelu z pliku i kontrola pliku', () => {
  const wheel = (id, x, z, r = 0.33) => ({ id, min: [x - 0.1, 0, z - r], max: [x + 0.1, 2 * r, z + r] }), car = { min: [-0.9, 0, -2.3], max: [0.9, 1.45, 2.3] }, four = [wheel(1, -0.8, -1.4), wheel(2, 0.8, -1.4), wheel(3, -0.8, 1.3), wheel(4, 0.8, 1.3)], body = { id: 9, min: car.min, max: car.max };
  const f = findWheels([body, ...four, { ...wheel(5, -0.8, -1.4, 0.32), id: 5 }], car); assert.equal(f.length, 4); assert.deepEqual(f[0].ids.sort(), [1, 5]); near(f[0].r, 0.33); assert.equal(findWheels(four.slice(1), car), null); assert.equal(findWheels([body], car), null);
  const buf = new ArrayBuffer(32), d = new DataView(buf); assert.ok(glbError(buf)); d.setUint32(0, 0x46546c67, true); d.setUint32(4, 2, true); d.setUint32(8, 32, true); assert.equal(glbError(buf), null); d.setUint32(8, 99, true); assert.ok(glbError(buf)); d.setUint32(4, 1, true); assert.ok(glbError(buf)); assert.ok(glbError(null)); assert.ok(/12 MB/.test(glbError({ byteLength: GLB_MAX + 1 })));
});
test('moje auto: odchudzanie dzieli model na kawałki, koła i lakier', () => {
  assert.deepEqual([...islands(Uint32Array.from([0, 1, 2, 2, 3, 0, 4, 5, 6]), 7)], [0, 0, 0, 0, 4, 4, 4]);
  const w = [{ c: [-0.8, 0.33, -1.4], r: 0.33, h: 0.11 }, { c: [0.8, 0.33, 1.3], r: 0.33, h: 0.11 }]; assert.equal(wheelOf({ min: [0.75, 0.2, 1.2], max: [0.88, 0.4, 1.4] }, w), 1); assert.equal(wheelOf({ min: [-0.9, 0, -2.3], max: [0.9, 1.4, 2.3] }, w), -1); assert.equal(wheelOf({ min: [0.3, 0.2, 1.2], max: [0.88, 0.4, 1.4] }, w), -1);
  const m = (name, area, color, glass = false) => ({ name, area, glass, color }); assert.deepEqual(paintOf([m('Glass', 9, [0, 0, 0], true), m('Car Paint', 8, [0.5, 0, 0]), m('Paint black', 3, [0, 0, 0]), m('Tire', 9, [0, 0, 0])]), [1]); assert.deepEqual(paintOf([m('Material.001', 9), m('Material.002', 4), m('Interior', 20)]), [0]); assert.deepEqual(paintOf([m('Rim', 5)]), []);
  assert.ok(GLB_RAW > 1e8); assert.equal(cleanOwn({ body: 'sedan', repaint: 1 }).repaint, false);
  const g = cleanOwn({ body: 'sedan', glbWheel: 'constructor', glbRim: 'red' }); assert.deepEqual([g.glbWheel, g.glbRim], ['', '']); const h = cleanOwn({ body: 'sedan', glbWheel: 'y10', glbRim: '#17181A' }); assert.deepEqual([h.glbWheel, h.glbRim], ['y10', '#17181a']);
});
test('moje auto: zdjęcie dopasowane w ośmiu punktach', () => {
  const tail = { w: 0.95, y0: 0.2, y1: 1.47, marks: [[0.55, 1.42], [0.6, 1.02], [0.88, 0.82], [0.85, 0.24]] }, model = modelMarks(tail); assert.equal(model.length, 8); assert.ok(goodMarks(model)); near(model[0][0] + model[1][0], 1);
  // rysunek auta: niebieskie nadwozie, dwie czerwone lampy, zielone tło i czerwony dach domu
  const w = 400, h = 400, d = new Uint8ClampedArray(w * h * 4), rect = (x0, x1, y0, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set([...c, 255], (y * w + x) * 4) };
  rect(0, w, 0, h, [60, 140, 60]); rect(60, 360, 10, 40, [200, 40, 30]); rect(74, 326, 90, 306, [30, 60, 160]); rect(80, 130, 195, 215, [220, 30, 30]); rect(270, 320, 195, 215, [220, 30, 30]);
  const lamps = findLamps(d, w, h); assert.ok(lamps); near(lamps[0].x0, 0.2, 0.02); near(lamps[1].x1, 0.8, 0.02); const m = guessMarks(lamps, w, h); assert.ok(goodMarks(m)); near(m[3][0], 0.8, 0.02);
  const px = m.map(p => [p[0] * w, p[1] * h]), f = spline(model, px); model.forEach((p, i) => { const q = f(...p); near(q[0], px[i][0], 1e-3); near(q[1], px[i][1], 1e-3) });
  const col = bodyColor(d, w, h, px, model); assert.ok(parseInt(col.slice(5), 16) > 110 && parseInt(col.slice(1, 3), 16) < 60);
  const out = unwrap(d, w, h, px, model, 120, 80, [1, 2, 3]), at = (u, v) => [...out.slice((Math.floor(v * 80) * 120 + Math.floor(u * 120)) * 4).slice(0, 3)]; assert.deepEqual(at(0.01, 0.02), [1, 2, 3]); assert.ok(at(0.5, 0.75)[2] > 140); for (let i = 0; i < out.length; i += 4) assert.ok(out[i + 1] < 100, 'tło nie trafia na auto');
  assert.equal(findLamps(new Uint8ClampedArray(w * h * 4), w, h), null); assert.ok(goodMarks(guessMarks(null, w, h))); assert.ok(goodMarks(guessMarks(null, w, h, true))); assert.ok(!goodMarks([...m].reverse())); assert.ok(!goodMarks(null));
});
test('moje auto: zdjęcie boku ustawia się od kół', () => {
  const side = { z0: -2.4, z1: 2.4, marks: [[-0.4, 1.45], [0.9, 1.4], [2.3, 1], [2.3, 0.25], [1.35, 0.33], [-1.35, 0.33], [-2.3, 0.2], [-1, 0.95], [-2.3, 0.7], [1.6, 1.2]] }, t = { side, y0: 0.2, y1: 1.47 };
  const px = sideFromWheels(t, [700, 500], [300, 500]); near(px[4][0], 700, 1e-6); near(px[5][0], 300, 1e-6); assert.ok(px[0][1] < 400 && px[8][0] < 200); assert.ok(goodSide(px.map(p => [p[0] / 1000, p[1] / 800]))); assert.ok(!goodSide(px.map(p => [1 - p[0] / 1000, p[1] / 800]))); assert.ok(!goodSide(null)); assert.equal(sideMarks(t).length, 10); assert.ok(doorSpots(sideMarks(t)).every(p => p[0] > 0.2 && p[0] < 0.8));
  // dwa koła na jasnym tle
  const w = 600, h = 400, d = new Uint8ClampedArray(w * h * 4).fill(170); for (const cx of [150, 450]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = Math.hypot(x - cx, y - 290); if (r < 37) d.set(r < 24 ? [150, 150, 155, 255] : [18, 18, 20, 255], (y * w + x) * 4) }
  const f = findTyres(d, w, h, 300 / 37); assert.ok(f); near(f.front[0], 150, 9); near(f.back[0], 450, 9); near(f.front[1], 290, 9); assert.equal(findTyres(new Uint8ClampedArray(w * h * 4).fill(120), w, h, 8.1), null);
  assert.deepEqual(matchGain('#808080', '#808080'), [1, 1, 1]); assert.deepEqual(matchGain('#202020', '#f0f0f0'), [1, 1, 1]); const o = cleanOwn({ body: 'sedan', side: true, nose: 'tak' }); assert.ok(o.side && !o.nose);
});

import { PARTS, DESIGNS, cleanParts, noPart, dress } from '../../mojeauto.js';
test('części: tylko znane, dozwolone w danym nadwoziu', () => {
  assert.deepEqual(cleanParts({ front: 'slim', grille: 'zły', __proto__: { rear: 'bar' }, constructor: 1, exhaust: 'quad', x: 2 }, 'suv'), { front: 'slim', exhaust: 'quad' });
  assert.deepEqual(cleanParts({ rear: 'bar', spoiler: 'wing' }, 'van'), {}); for (const v of [null, 5, 'a', []]) assert.deepEqual(cleanParts(v, 'suv'), {});
  const B = { rear: 'bar', spoiler: .16, rails: 1, cladding: 1.25, skid: 1 }; assert.deepEqual(dress(B, null, 'suv'), B);
  const d = dress(B, { spoiler: 'wing', rails: 'no', guard: 'no', roof: 'black' }, 'suv'); assert.deepEqual([d.spoiler, d.wing, d.rails, d.cladding, d.skid, d.darkRoof], [0, 1, 0, 0, 0, true]);
  for (const x of DESIGNS) { const o = cleanOwn(x); assert.deepEqual(o.parts, x.parts, x.id); assert.equal(o.wheel, x.wheel); assert.equal(o.paint, x.paint) }
  assert.ok(Object.values(PARTS).every(([n, l]) => n && l.length > 1) && noPart('van', 'rear'));
});
