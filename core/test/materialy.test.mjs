import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../../materials.js',import.meta.url),'utf8'),fn=src.match(/export function packLayer[\s\S]*?\n}\n/)[0].replace('export ','');
const packLayer=new Function(fn+'return packLayer')();
test('płaska powierzchnia nie ma nachylenia',()=>{const o=new Uint8Array(64);packLayer(new Uint8Array(16).fill(128),new Uint8Array(16).fill(90),4,3,o);for(let i=0;i<64;i+=4)assert.deepEqual([...o.slice(i,i+4)],[128,128,128,90])});
test('nachylenie odwraca się od wzniesienia i zawija na krawędzi',()=>{const h=new Uint8Array(16);h[1*4+1]=20;const o=new Uint8Array(64);packLayer(new Uint8Array(16),h,4,1,o);const at=(x,y)=>[...o.slice((y*4+x)*4+1,(y*4+x)*4+3)];
  assert.deepEqual(at(0,1),[108,128]);assert.deepEqual(at(2,1),[148,128]);assert.deepEqual(at(1,0),[128,108]);assert.deepEqual(at(1,2),[128,148]);assert.deepEqual(at(3,1),[128,128])});
