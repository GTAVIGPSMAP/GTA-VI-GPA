// rodzaj pojazdu z rozkładu, długości i napis na tablicy
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
// transit3d.js importuje three z przeglądarki, więc do testu wycinamy czyste funkcje
const src=readFileSync(new URL('../../transit3d.js',import.meta.url),'utf8');
const cut=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b)).replace(/export /g,'');
const {TYPES,lengthOf,isRail,vehicleOf,boardLayout}=new Function(cut('const BUS=','/* ---------- geometria')+cut('const COLS=','function board(')+'return {TYPES,lengthOf,isRail,vehicleOf,boardLayout}')();
test('długości odpowiadają nazwom z rozkładu',()=>{
  for(const [c,l] of [['b8',8],['b11',11],['b12',12],['b18',18],['e12',12],['r12',12]])assert.ok(Math.abs(lengthOf(c)-l)<.4,c+' '+lengthOf(c));
  assert.ok(lengthOf('hh')>lengthOf('h')*2);assert.ok(isRail('t')&&isRail('k')&&!isRail('b18'));
});
test('rodzaj pojazdu: rozkład wygrywa, inaczej typowy dla przewoźnika',()=>{
  assert.deepEqual(vehicleOf('g_1','610','b8'),{code:'b8',paint:'gzm',known:true});
  assert.deepEqual(vehicleOf('g_1','M105','b18'),{code:'b18',paint:'gzm',known:true});
  assert.equal(vehicleOf('g_1','AP','b12').paint,'lotnisko');assert.equal(vehicleOf('g_1','B','r12').paint,'trolej');
  assert.deepEqual(vehicleOf('g_1','T6'),{code:'t',paint:'tramwaj',known:false});
  assert.deepEqual(vehicleOf('a_1','194'),{code:'b12',paint:'krakow',known:false});
  assert.equal(vehicleOf('k_1','S1').code,'k');
});
test('drzwi i osie mieszczą się w członie i nie zachodzą na koła',()=>{
  for(const [c,t] of Object.entries(TYPES))for(const [L,axles,doors] of t.s){
    for(const [a,b] of doors){assert.ok(a>-L/2&&b<L/2&&b>a,c);if(!t.rail)for(const z of axles)assert.ok(z+t.wheel<a||z-t.wheel>b,`${c}: koło ${z} w drzwiach ${a}`)}
    for(const z of axles)assert.ok(Math.abs(z)<L/2,c);
  }
});
test('długi kierunek dzieli się na dwa wiersze, krótki zostaje w jednym',()=>{
  const m=(s,h)=>s.length*h*.5;
  assert.equal(boardLayout('S1','Gliwice',m).rows.length,1);
  const t=boardLayout('M105','Szczygłowice Centrum Przesiadkowe',m);assert.deepEqual(t.rows.map(r=>r[0]),['Szczygłowice','Centrum Przesiadkowe']);
  assert.equal(boardLayout('7','',m).rows[0][0],'');
});
