import test from 'node:test';
import assert from 'node:assert/strict';
import {isTile,tileColour} from '../../roofcolor.js';
test('dachówka: czerwienie tak, papa, blacha i trawa nie',()=>{for(const c of ['#c9785a','#a8503a','#d98b6c','#b5654a'])assert.ok(isTile(c),c);for(const c of ['#8a8680','#5b5753','#c8c4bc','#9a8f86','#7f8f60','#6b5a50','',null])assert.ok(!isTile(c),c)});
test('kolor dachówki ciemnieje i nasyca się',()=>{const c=tileColour('#dfa088'),v=i=>parseInt(c.slice(i,i+2),16);assert.ok(v(1)<0xdf&&v(1)/v(5)>0xdf/0x88)});
