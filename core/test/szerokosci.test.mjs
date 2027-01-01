import test from 'node:test';
import assert from 'node:assert/strict';
import {applyWidths,createWidths,fitsRoad} from '../../widths.js';
const way=(id,tags)=>({type:'way',id,tags,geometry:[]});
test('szerokość z BDOT10k uzupełnia brak, a wpis z OSM zostaje',()=>{
  const e=[way(1,{highway:'residential'}),way(2,{highway:'residential',width:'6',surface:'sett'}),way(3,{highway:'service'})];
  assert.equal(applyWidths(e,{1:352,2:451}),1);assert.equal(e[0].tags.width,'3.5');assert.equal(e[0].tags.surface,'paving_stones');
  assert.equal(e[1].tags.width,'6');assert.equal(e[1].tags.surface,'sett');assert.equal(e[2].tags.width,undefined);
});
test('wąska osiedlowa jest wąska, a niepasująca szerokość głównej odpada',()=>{
  assert.ok(fitsRoad(3.5,{main:false,lanes:2}));assert.ok(!fitsRoad(25,{main:false,lanes:2}));
  assert.ok(!fitsRoad(7,{main:true,lanes:4,tagged:4}));assert.ok(fitsRoad(7.1,{main:true,lanes:2}));assert.ok(!fitsRoad(NaN,{main:true,lanes:2}));
});
test('brak kafli nie psuje okolicy',async()=>{const f=createWidths({base:'x',fetchJson:async()=>{throw Error('404')}});assert.equal(await f([18,50],[]),0)});
