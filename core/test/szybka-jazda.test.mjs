import test from 'node:test';
import assert from 'node:assert/strict';
import {leadPoint,areaOf} from '../../prefetch.js';
import {buildShare} from '../../testride.js';
const pos=[18.7,50.25];
test('przy 130 km/h miasto wyprzedza auto o ponad 300 m',()=>{
  const p=leadPoint({pos,heading:0,speed:36,route:null,along:0}),d=Math.hypot((p[0]-pos[0])*71200,(p[1]-pos[1])*111320);
  assert.ok(d>300&&d<=345,String(d));
});
test('w mieście wyprzedzenie zostaje małe',()=>{
  const p=leadPoint({pos,heading:0,speed:13.9,route:null,along:0});assert.ok((p[1]-pos[1])*111320<130);
});
test('na trasie szybkiego ruchu budowanie dostaje więcej czasu w klatce',()=>{
  const o={frame:16,behind:200,turning:false,ms:6,turnMs:3};
  assert.ok(buildShare({...o,speed:36})>buildShare({...o,speed:14}));assert.ok(buildShare({...o,speed:36})<12);
});
test('żadne pole siatki nie jest przeskakiwane: przy 140 km/h droga sięga co najmniej 340 m przed auto',()=>{
  // próg 190 m jest mniejszy od oczka siatki (ok. 220 m), a pobranie i budowa zajmują do 6 s
  const v=38.9,m=111320;let at=areaOf(leadPoint({pos,heading:0,speed:v,route:null,along:0})),shown=at,job=null,worst=-1e9;
  for(let t=0;t<120;t+=.5){
    const p=[pos[0],pos[1]+v*t/m],want=areaOf(leadPoint({pos:p,heading:0,speed:v,route:null,along:0}));
    if(job&&t>=job.t){shown=job.o;job=null}
    if(!job&&(want[1]-at[1])*m>190){at=want;job={o:want,t:t+6}}
    worst=Math.max(worst,(p[1]-shown[1])*m);
  }
  assert.ok(worst<220,`auto ${Math.round(worst)} m za środkiem`);
});
