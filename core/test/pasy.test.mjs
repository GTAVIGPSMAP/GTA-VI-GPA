import test from 'node:test';import assert from 'node:assert/strict';
import {linePlan,matchLine,addedLeft,flip,arrowRoom} from '../../pasy.js';
import {lighting,LIGHT} from '../../atmosphere.js';
const q=(n,back,x={})=>({n,lw:3.3,half:n*1.65,back,oneway:false,turnF:null,turnB:null,...x}),one=(n,turnF=null)=>q(n,0,{oneway:true,turnF});
test('zamiana pasa do lewoskrętu: oś przechodzi na drugą stronę krótko i prosto, a oba odcinki spotykają się w tym samym miejscu',()=>{
  const a=q(3,1),b=q(3,2),A=linePlan(a,[null,b],60,1),B=linePlan(b,[a,null],60,2);
  assert.ok(Math.abs(A.at(60)-B.at(0))<1e-9);assert.ok(Math.abs(A.at(40)+1.65)<1e-9&&Math.abs(B.at(20)-1.65)<1e-9);assert.ok(Math.abs(A.at(54)-(A.at(48)+A.at(60))/2)<1e-9);
  assert.equal(linePlan(a,[null,b],60,2).ends[1],true)});
test('środek skrzyżowania między dwoma poszerzeniami: oś nie wraca na środek',()=>{const p=linePlan(q(2,1),[q(3,2),q(3,2)],31,1);for(const v of [0,10,31])assert.ok(Math.abs(p.at(v)-1.65)<1e-9)});
test('linie są ciągłe na styku dla każdej zgodnej pary',()=>{for(const [a,b] of [[q(2,1),q(3,1)],[q(3,2),q(4,2)],[q(4,2),q(5,2)],[one(2),one(3)],[one(2),one(3,[['left'],['through'],['through']])],[one(3),one(3)]])for(let i=1;i<a.n;i++){const j=matchLine(a,b,i);if(j===null)continue;assert.ok(Math.abs(linePlan(a,[null,b],80,i).at(80)-linePlan(b,[a,null],80,j).at(0))<1e-9,`${a.n}→${b.n} linia ${i}`)}});
test('dodatkowy pas po lewej tylko, gdy lewy pas służy do skrętu w lewo',()=>{assert.equal(addedLeft(one(3,[['left'],['through'],['through']])),true);assert.equal(addedLeft(one(3,[['through'],['through'],['right']])),false);assert.equal(addedLeft(one(3)),false)});
test('odwrócony odcinek zamienia strony',()=>{assert.equal(flip(q(3,1)).back,2);assert.equal(flip(one(3)).back,0)});
test('strzałki omijają przesunięcie linii',()=>assert.deepEqual(arrowRoom(0,60,60,[linePlan(q(3,2),[q(3,1),null],60,2)]),[13,60]));
test('zimowe popołudnie jest dzienne, a tuż przed zachodem złote',()=>{assert.equal(lighting(13,14).tint,'#ffffff');assert.equal(lighting(4,15).tint,LIGHT.golden.tint);const m=lighting(8.5,15);assert.ok(m.tint!=='#ffffff'&&m.tint!==LIGHT.golden.tint&&Number.isFinite(m.sunI)&&m.fog.range.length===2);assert.equal(lighting(-8,20).name,'night')});
test('pas rowerowy z opisu skrętów nie jest pasem dla aut',async()=>{const {laneInfo}=await import('../../lanes.js');const f=laneInfo({'turn:lanes':'through|through|right','bicycle:lanes':'yes|designated|yes','vehicle:lanes':'yes|no|yes'},{lanes:2,oneway:true});assert.deepEqual(f.turnF,[['through'],['right']])});
