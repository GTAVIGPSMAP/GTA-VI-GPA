import test from 'node:test';
import assert from 'node:assert/strict';
import {pickRoof,shapeRoof,eavesOf,createRooftops,unpackRoofs} from '../../rooftops.js';
// dom 10 × 8 m, okap 5 m, kalenica 8 m wzdłuż osi x
const A=[[0,0,5],[10,0,5],[10,4,8],[0,4,8]],B=[[10,8,5],[0,8,5],[0,4,8],[10,4,8]],ring=[[0,0],[10,0],[10,8],[0,8]],model=p=>({x:0,y:0,polys:p});
test('dach dwuspadowy: cztery ściany, dwa szczyty w jednym kawałku, bez ścian w środku',()=>{
  const s=shapeRoof(pickRoof(ring,[model([A,B])],{h:6.5}));assert.equal(s.walls.length,4);assert.ok(s.walls.every(w=>!w.inner));assert.equal(s.top,8);
  const g=s.walls.filter(w=>Math.max(...w.line.map(q=>q[1]))>7.9);assert.equal(g.length,2);for(const w of g){assert.ok(Math.abs(w.l-8)<.01);assert.equal(w.eave,5);assert.equal(w.line.length,3)}
  for(const w of s.walls){const m=[(w.a[0]+w.b[0])/2+(w.b[1]-w.a[1])/w.l,(w.a[1]+w.b[1])/2-(w.b[0]-w.a[0])/w.l];assert.ok(m[0]<0||m[0]>10||m[1]<0||m[1]>8,'na zewnątrz')}
  const e=eavesOf(s);assert.equal(e.length,6);const low=e.filter(q=>q.low);assert.equal(low.length,2);for(const q of low)assert.ok(q.p[1][2]<5&&q.p[1][2]>4.4)});
test('niższa część przy wyższej: ściana wewnętrzna tylko ponad niższym dachem',()=>{
  const hi=[[0,0,10],[10,0,10],[10,8,10],[0,8,10]],lo=[[10,0,4],[16,0,4],[16,8,4],[10,8,4]],s=shapeRoof([hi,lo]),i=s.walls.filter(w=>w.inner);assert.equal(i.length,1);assert.ok(Math.abs(i[0].base-4)<.05&&i[0].eave===10);assert.ok(s.faces.every(f=>f.flat))});
test('model innego albo przebudowanego budynku odpada',()=>{assert.equal(pickRoof(ring.map(q=>[q[0]+30,q[1]]),[model([A,B])]),null);assert.equal(pickRoof(ring,[model([A,B])],{h:14}),null);assert.equal(pickRoof(ring,[model([A])]),null)});
test('wspólny dach szeregu jest przycinany do jednego domu',()=>{const long=[[0,0,5],[40,0,5],[40,8,9],[0,8,9]],got=pickRoof(ring,[model([long])]);assert.ok(Math.max(...got[0].map(q=>q[0]))<10.01);assert.equal(Math.max(...got[0].map(q=>q[2])),9)});
test('brak spisu albo kafla nie psuje okolicy',async()=>{const f=createRooftops({base:'x',fetchJson:async()=>{throw Error('404')}}),b=[{ring:[[18,50],[18.001,50],[18.001,50.001]]}];assert.equal(await f([18,50],b),0);assert.equal(b[0].lod,undefined)});
test('kafel: różnice, liczby ujemne, kilka połaci',()=>{const n=[18000000,50000000,2,3,0,0,50,-120,7,0,3,300,-10,3,1,1,1,0,0,0,5,5,5,-10,20,1,1,0,0,0],u=[];for(let v of n){v=v<0?-2*v-1:2*v;while(v>127){u.push(v%128+128);v=Math.floor(v/128)}u.push(v)}
  const r=unpackRoofs({b:btoa(String.fromCharCode(...u))});assert.equal(r.length,2);assert.deepEqual(r[0],[18000000,50000000,[[0,0,50,-120,7,50,-117,307,40],[-116,308,41,-116,308,41,-111,313,46]]]);assert.deepEqual(r[1].slice(0,2),[17999990,50000020])});
