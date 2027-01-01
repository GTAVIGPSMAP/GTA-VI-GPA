import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {cityOf,colourOf,fenceTone,wallTone,screenTone,isConcrete} from '../../barwy.js';
test('kolor z mapy wygrywa ze standardem miasta i materiałem',()=>{
  const p=cityOf([16.93,52.41]);assert.equal(p.name,'Poznań');assert.equal(cityOf([18.67,50.22]),null);
  assert.equal(fenceTone({fence_type:'railing',colour:'yellow'},p,true)[0],colourOf({colour:'yellow'}));
  assert.equal(fenceTone({fence_type:'railing'},p,true)[0],p.rail);assert.notEqual(fenceTone({fence_type:'railing'},p,false)[0],p.rail);
  assert.equal(colourOf({colour:'#FA0'}),'#ffaa00');assert.equal(colourOf({colour:'tęczowy'}),null);assert.equal(wallTone({material:'brick',colour:'white'}),colourOf({colour:'white'}));
});
test('ekrany: granatowa stal tylko na A4 Katowice–Kraków',()=>{
  assert.equal(screenTone({},[19.3,50.14],'A4').post,'#222d5a');assert.notEqual(screenTone({},[19.3,50.14],'S1').post,'#222d5a');assert.notEqual(screenTone({},[18.6,50.3],'A4').post,'#222d5a');assert.ok(screenTone({material:'glass'},[18,50]).glass);
});
test('beton rozpoznajemy po tagu surface',()=>{assert.ok(isConcrete({surface:'concrete'})&&isConcrete({surface:'concrete:plates'})&&!isConcrete({surface:'asphalt'})&&!isConcrete({surface:'concrete_blocks'}))});
test('przypomnienie o wysiadaniu: po poprzednim przystanku, a przy celu „teraz”',()=>{
  const s=readFileSync(new URL('../../bus.js',import.meta.url),'utf8'),a=s.indexOf('export function alightAt'),f=new Function(s.slice(a,s.indexOf('/* ---------- rozkład',a)).replace('export ','')+'return alightAt')(),at=[0,800,2000,2600];
  assert.equal(f(at,2,500),null);assert.equal(f(at,2,900),'ready');assert.equal(f(at,2,1950),'now');assert.equal(f(at,2,2100),'past');assert.equal(f(at,3,2010),null);assert.equal(f(at,3,2300),'ready');
});
