import test from 'node:test';import assert from 'node:assert/strict';
import {forecourt,drawIsland} from '../../stacje.js';
const R=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],B=(w,h)=>w>=h?{c:[0,0],u:[1,0],len:w,wid:h}:{c:[0,0],u:[0,1],len:h,wid:w},F=(w,h,x={})=>forecourt({ring:R(w,h),box:B(w,h),...x}),count=f=>f.rows.reduce((n,r)=>n+r.pumps.length,0);
test('mała wiata ma jeden dystrybutor, duża kilka rzędów',()=>{assert.equal(count(F(8,7.5)),1);assert.equal(count(F(16,8)),2);const big=F(24,16);assert.ok(big.rows.length===2&&count(big)===6)});
test('wszystkie dystrybutory stoją pod dachem',()=>{for(const [w,h] of [[8,7.5],[16,8],[30,12],[24,24],[12,30]])for(const r of F(w,h).rows)for(const p of r.pumps)assert.ok(Math.abs(p[0])<w/2-.3&&Math.abs(p[1])<h/2-.3,`${w}x${h} ${p}`)});
test('daszek nad wejściem nie jest stacją',()=>{assert.equal(F(6,3),null);assert.equal(F(5,5),null)});
test('wysepka ustępuje z osi dojazdu i ustawia się wzdłuż niego',()=>{const f=F(10,16,{ways:[{pts:[[-30,0],[30,0]],half:1.7}]});assert.ok(Math.abs(f.u[0])>.99);for(const r of f.rows)for(const p of r.pumps)assert.ok(Math.abs(p[1])>1.8)});
test('budynek pod wiatą zabiera miejsce dystrybutora',()=>assert.ok(count(F(24,16,{blocked:p=>p[0]>0}))<6));
test('model ma dodatnie wymiary',()=>drawIsland(F(16,8).rows[0],[1,0],{band:'#c00'},(c,u,l,w,a,b)=>assert.ok(l>0&&w>0&&b>a),()=>{}));
