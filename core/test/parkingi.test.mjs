import test from 'node:test';import assert from 'node:assert/strict';
import {stalls,trapezoids,corners,busyShare} from '../../parkingi.js';
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],box=(w,h)=>({c:[0,0],u:[1,0],len:w,wid:h}),inR=(s,w,h)=>corners(s).every(p=>Math.abs(p[0])<=w/2+.21&&Math.abs(p[1])<=h/2+.21);
test('miejsca stoją po obu stronach alejki, w obrysie i nie na niej',()=>{const L=stalls({ring:rect(50,16.4),box:box(50,16.4),aisles:[{pts:[[-25,0],[25,0]],half:3,main:true}]});assert.equal(L.length,40);for(const s of L){assert.ok(inR(s,50,16.4));assert.ok(Math.abs(s.c[1])>=5.5)}});
test('wąska zatoka: jeden rząd, a przy parkowaniu równoległym auta stoją wzdłuż',()=>{assert.equal(stalls({ring:rect(25.4,5.2),box:box(25.4,5.2)}).length,10);const P=stalls({ring:rect(24.4,2.6),box:box(24.4,2.6),tags:{orientation:'parallel'}});assert.equal(P.length,4);assert.deepEqual(P[0].u,[1,0])});
test('miejsca narysowane w mapie mają pierwszeństwo',()=>{const m=[0,3,6].map(x=>({c:[x,0],u:[0,1],l:5,w:2.5}));assert.equal(stalls({ring:rect(50,30),box:box(50,30),spaces:m}).length,3)});
test('drzewo albo budynek zwalnia miejsce',()=>{const all=stalls({ring:rect(25.4,5.2),box:box(25.4,5.2)}),less=stalls({ring:rect(25.4,5.2),box:box(25.4,5.2),blocked:s=>Math.abs(s.c[0])<2});assert.ok(less.length<all.length)});
test('trapezy pokrywają cały obrys, także wklęsły',()=>{const L=[[0,0],[20,0],[20,10],[8,10],[8,18],[0,18]],ar=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2);assert.ok(Math.abs(trapezoids(L,[.8,.6]).reduce((s,q)=>s+ar(q),0)-ar(L))<.05)});
test('nocą parking sklepu jest prawie pusty',()=>{assert.ok(busyShare({access:'customers'},2)<.1);assert.ok(busyShare({access:'customers'},14)>.3)});
