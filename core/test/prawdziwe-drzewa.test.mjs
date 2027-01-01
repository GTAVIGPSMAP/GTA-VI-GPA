import test from 'node:test';
import assert from 'node:assert/strict';
import {unpackTrees,createRealTrees,thin,guessShape} from '../../realtrees.js';
test('kafel: położenie, wysokość, korona',()=>{const d=btoa(String.fromCharCode(0,0x80,0,0x80,50,25)),[t]=unpackTrees({d},18084,11081);assert.equal(t.h,10);assert.equal(t.r,2.5);assert.ok(Math.abs(t.lon-(18084.5/32768*360-180))<1e-4);assert.ok(t.lat>50&&t.lat<51)});
test('poza zmierzonym obszarem i przy awarii: null, czyli drzewa umowne',async()=>{const spis={z:15,pola:[[18,50,18.1,50.1]],k:{}};assert.equal(await createRealTrees({base:'x',fetchJson:async()=>spis})([18.5,50.5]),null);assert.deepEqual(await createRealTrees({base:'x',fetchJson:async()=>spis})([18.05,50.05]),[]);assert.equal(await createRealTrees({base:'x',fetchJson:async()=>{throw 1}})([18.05,50.05]),null)});
test('gęsty las: bliskie drzewa zostają, liczba spada, korony rosną',()=>{const L=[];for(let i=0;i<5000;i++){const a=i*2.4,r=400*Math.sqrt(i/5000);L.push({x:Math.cos(a)*r,z:Math.sin(a)*r,k:[i,i*3],wide:2})}const o=thin(L);assert.ok(o.length<1500&&o.length>900);assert.equal(o.filter(t=>Math.hypot(t.x,t.z)<95).length,L.filter(t=>Math.hypot(t.x,t.z)<95).length);assert.ok(o.at(-1).wide>2)});
test('kształt zależy od proporcji',()=>{assert.equal(guessShape(20,2,.9),'column');assert.equal(guessShape(10,4,.9),'broad');assert.equal(guessShape(10,0,.5),undefined)});
