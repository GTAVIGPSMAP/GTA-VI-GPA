import test from 'node:test';
import assert from 'node:assert/strict';
import {phrases,clipsFor,joined,encodeVoice,decodeVoice} from '../../glos.js';
import {createSection,KINDS,speechOf} from '../../events.js';
const have=new Set(phrases()),clips=t=>clipsFor(joined(t),have);
test('każde ostrzeżenie z listy zdarzeń ma nagranie',()=>{for(const [kind,k] of Object.entries(KINDS))if(k.say)for(const d of [150,500,1000,1500,2600])assert.ok(clips(speechOf({event:{kind,limit:kind==='camera'?70:null},in:d})),kind+' '+d)});
test('nazwa ulicy odpada, manewr zostaje; nieznany komunikat idzie do syntezatora',()=>{
  assert.deepEqual(clips('Za 300 metrów skręć w prawo, Dworcowa'),['za 300 metrów','skręć w prawo']);assert.equal(clips('Uwaga, na trasie zostaje zakaz: 3,5 t'),null);
});
test('plik z głosem wraca bez zmian',()=>{const v=decodeVoice(encodeVoice('Adam',[['a',new Uint8Array([1,2]).buffer],['b',new Uint8Array([3]).buffer]]));assert.equal(v.name,'Adam');assert.deepEqual([...new Uint8Array(v.clip('b'))],[3])});
test('odcinek zna swój identyfikator i średnią do końca',()=>{const s=createSection(),events=[{id:'r1',kind:'section',at:0,end:1000,limit:120}];s({events,at:1,now:0,limitAt:()=>null});const r=s({events,at:990,now:30000,limitAt:()=>null});assert.equal(r.id,'r1');assert.ok(r.left<200&&r.avg>110)});
import {canardElements,osmEvents} from '../../events.js';
test('fotoradar z rejestru CANARD trafia na trasę, a obok znanego z mapy się nie dubluje',()=>{
  const coords=[[19,50],[19.02,50]],cum=[0,1430],j={camera:[[19.01,50.0001],[25,60]],section:[[19.005,50]]},k=canardElements(j,coords);assert.equal(k.length,2);
  assert.deepEqual(osmEvents(k,coords,cum).map(e=>e.kind).sort(),['camera','section']);
  const same=[{type:'node',id:1,lon:19.0101,lat:50,tags:{highway:'speed_camera',maxspeed:'50'}},...k];assert.equal(osmEvents(same,coords,cum).filter(e=>e.kind==='camera').length,1);
});
