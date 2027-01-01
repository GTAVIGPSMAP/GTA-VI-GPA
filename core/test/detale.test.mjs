import test from 'node:test';
import assert from 'node:assert/strict';
import {monumentShape,toyOf,createDetails,drawDetails} from '../../details.js';
test('kształt pomnika wynika z tagów i nazwy',()=>{
  assert.equal(monumentShape({memorial:'bust'}),'bust');assert.equal(monumentShape({name:'Kolumna Zygmunta'}),'column');assert.equal(monumentShape({name:'Pomnik Adama Mickiewicza'}),'statue');
  assert.equal(monumentShape({memorial:'war_memorial'}),'stele');assert.equal(monumentShape({name:'Głaz pamiątkowy'}),'stone');assert.equal(toyOf('basketswing'),'swing');assert.equal(toyOf('cokolwiek'),'springy');
});
test('bez spisu miasto jest po prostu bez detali',async()=>{assert.deepEqual(await createDetails({base:'x',fetchJson:async()=>{throw Error('404')}})([18,50]),[])});
test('obiekt na jezdni się nie pojawia, a zwykły rysuje skończone współrzędne',()=>{
  const p=[],m={tri:(...a)=>p.push(...a.slice(0,3).flat()),quad:(...a)=>p.push(...a.slice(0,4).flat()),box:(x,z,u,l,w,a,b)=>p.push(x,z,a,b)},o={XZ:(x,y)=>[x,y],big:()=>m,small:()=>m,flat:m,wet:m,spray:m,face:()=>[0,1],plain:r=>[[r[0],r[1],r[2]]]};
  const all=['pomnik','tank','cannon','locomotive','aircraft','krzyz','kapliczka','fontanna','plac','zabawka','lawka','kosz','slupek','hydrant','rowery','maszt','zegar','paczkomat','slup_ogl'].map((k,i)=>[k,i*5,10,k==='zabawka'?{playground:'slide'}:{}]);
  const n=drawDetails(all,{...o,blocked:()=>false});assert.equal(Object.keys(n).length,all.length);assert.ok(p.length>500&&p.every(Number.isFinite));
  assert.deepEqual(drawDetails(all,{...o,blocked:()=>true}),{});
});
