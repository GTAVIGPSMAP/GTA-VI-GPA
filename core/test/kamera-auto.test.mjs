import test from 'node:test';
import assert from 'node:assert/strict';
import {aheadLimit} from '../../camera.js';
const yOf=(m,{zoom,pitch,height,lat,centre})=>{const s=m*512*2**zoom/(40075016.686*Math.cos(lat*Math.PI/180)),D=height*1.5,p=pitch*Math.PI/180;return centre+s*Math.cos(p)*D/(D-s*Math.sin(p))/height};
test('na rondzie auto zostaje na ekranie, w poziomie i w pionie',()=>{for(const v of [{zoom:20,pitch:62,height:674,lat:50.2,centre:.66},{zoom:20,pitch:62,height:850,lat:50.2,centre:.61},{zoom:19.8,pitch:64,height:390,lat:54,centre:.66}]){
  assert.ok(Math.abs(yOf(aheadLimit(v),v)-.82)<.001);assert.ok(yOf(22,v)>.9)}});
test('zwykła jazda nie jest ograniczana',()=>assert.ok(aheadLimit({zoom:20.55,pitch:75.6,height:850,lat:50.2,centre:.61})>10));
