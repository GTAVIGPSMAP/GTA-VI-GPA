// płynna jazda między odczytami GPS, postój na przystanku, zatoka
import test from 'node:test';import assert from 'node:assert/strict';
import {addSample,plan,posAt,legShare,bayShare,BAY} from '../../kursy.js';
const run=(S,halts)=>{const K=plan(S,halts),out=[];for(let t=S[0].t;t<=S.at(-1).t;t+=.1)out.push(posAt(K,t));return out};
test('jazda bez szarpania: prędkość zmienia się łagodnie i pojazd nie cofa',()=>{
  const S=[[0,0],[12,110],[24,230],[38,360],[50,470],[61,575]].map(([t,d])=>({t,d})),o=run(S,[]);
  for(let i=2;i<o.length;i++){assert.ok(o[i].d>=o[i-1].d-1e-6);assert.ok(Math.abs(o[i].v-o[i-1].v)/.1<2.6,'przyspieszenie '+(o[i].v-o[i-1].v)/.1);assert.ok(Math.abs((o[i].d-o[i-1].d)/.1-o[i].v)<.6)}
  for(const s of S)assert.ok(Math.abs(posAt(plan(S,[]),s.t).d-s.d)<.01);
});
test('wolny odcinek z przystankiem w środku to postój dokładnie przy słupku',()=>{
  const S=[[0,0],[12,120],[28,190],[40,310]].map(([t,d])=>({t,d})),o=run(S,[150]),still=o.filter(q=>q.v<.05);
  assert.ok(still.length>25,'postój '+still.length/10+' s');assert.ok(still.some(q=>Math.abs(q.d-150)<.5));assert.ok(o.some(q=>q.halt));
  for(let i=1;i<o.length;i++)assert.ok(o[i].d>=o[i-1].d-1e-6);
  assert.ok(!run(S.map(s=>({t:s.t,d:s.t*10})),[150]).slice(1).some(q=>q.v<5)); // jadący równo przejeżdża bez zatrzymania
});
test('stojący autobus dosuwa się do przystanku',()=>{const S=[[0,0],[12,130],[24,130],[36,130],[48,240]].map(([t,d])=>({t,d})),K=plan(S,[138]);assert.ok(Math.abs(posAt(K,24).d-138)<.1);assert.equal(posAt(K,24).v,0)});
test('błąd GPS wstecz nie cofa, a skok zaczyna od nowa',()=>{
  let S=[];for(const [t,d] of [[0,100],[12,200],[24,180]])S=addSample(S,t,d);assert.equal(S.at(-1).d,200);assert.equal(addSample(S,36,20).length,1);assert.equal(addSample(S,24,300).length,3);
});
test('rozkład: rusza po postoju i dojeżdża do końca',()=>{let w=-1;for(let f=0;f<=1.001;f+=.01){const x=legShare(f,90);assert.ok(x>=w-1e-9);w=x}assert.equal(legShare(.05,90),0);assert.ok(Math.abs(legShare(1,90)-1)<1e-9)});
test('zatoka: pełna głębokość przy słupku, zero poza nią',()=>{assert.equal(bayShare(0),1);assert.equal(bayShare(-10),1);assert.equal(bayShare(BAY.in0-1),0);assert.equal(bayShare(BAY.out1+1),0)});
test('bus.js nie przesłania funkcji ruchu własnymi zmiennymi',async()=>{
  const s=(await import('node:fs')).readFileSync(new URL('../../bus.js',import.meta.url),'utf8'),names=s.match(/import \{([^}]+)\} from '\.\/kursy/)[1].split(',').map(n=>n.trim().split(' as ').at(-1)),body=s.slice(s.indexOf('export function initBus'));
  for(const n of names)assert.ok(!new RegExp('(?:let|const|var|,)\\s*'+n+'\\s*=(?!=)').test(body),n);
});
