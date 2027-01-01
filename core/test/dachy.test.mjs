import test from 'node:test';
import assert from 'node:assert/strict';
import {readBuilding,encodeRoofs,level} from '../../narzedzia/dachy.js';
const poly=p=>`<gml:surfaceMember><gml:Polygon gml:id="a"><gml:exterior><gml:LinearRing><gml:posList srsDimension="3">${[...p,p[0]].flat().join(' ')}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></gml:surfaceMember>`;
const A=[[100,200,10],[110,200,10],[110,203,13],[100,203,13]],G=[[100,200,5],[110,200,5],[110,206,5],[100,206,5]];
test('połacie z opisem powierzchni',()=>{const b=readBuilding(`<bldg:Building><bldg:boundedBy><bldg:RoofSurface>${poly(A)}</bldg:RoofSurface></bldg:boundedBy><bldg:boundedBy><bldg:GroundSurface>${poly(G)}</bldg:GroundSurface></bldg:boundedBy></bldg:Building>`);assert.equal(b.ground,5);assert.deepEqual(b.roofs,[A])});
test('bez opisu powierzchni podłoga i ściany odpadają',()=>{const W=[[100,200,5],[110,200,5],[110,200,10],[100,200,10]],b=readBuilding(`<Building>${poly(A)}${poly(G)}${poly(W)}</Building>`);assert.deepEqual(b.roofs,[A]);assert.ok(level(W)<.01&&level(G)>.99)});
test('zapis i odczyt',()=>{const v=new DataView(encodeRoofs({k:1},[{ground:5,roofs:[A]}])),n=v.getUint32(4,true);let o=8+n;assert.equal(v.getInt32(o,true),10000);assert.equal(v.getUint16(o+12,true),1);assert.equal(v.getUint16(o+14,true),4);assert.deepEqual([v.getInt16(o+16+12,true),v.getInt16(o+18+12,true),v.getInt16(o+20+12,true)],[1000,300,800])});
