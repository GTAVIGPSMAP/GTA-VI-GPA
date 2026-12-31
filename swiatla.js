// Wspólne światła wszystkich aut: płynący kierunkowskaz, pasek pozycyjny i powitanie po otwarciu nawigacji.
import * as THREE from 'three';
/** Kierunkowskaz, który płynie od środka auta na zewnątrz i gaśnie naraz. meshes: części tylnej lampy i lusterka jednej strony. Zwraca funkcję (dt, świeci). */
export function flowing(mat,meshes,strength=1){
  const v=new THREE.Vector3(),pts=[];let a=1e9,b=-1e9;
  for(const o of meshes){const P=o.geometry.attributes.position,q=[];for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const back=v.z>0,x=Math.abs(v.x);q.push(back?x:-1);if(back){a=Math.min(a,x);b=Math.max(b,x)}}pts.push(q)}
  meshes.forEach((o,i)=>{o.geometry=o.geometry.clone();o.geometry.setAttribute('fala',new THREE.BufferAttribute(Float32Array.from(pts[i],x=>x<0?-1:(x-a)/Math.max(.01,b-a)),1));o.renderOrder=6});
  // zgaszony jest niewidoczny pod kloszem, zapalony rysuje się na nim, więc czerwone szkło nie zmienia bursztynu
  const at={value:-5};Object.assign(mat,{transparent:true,depthWrite:false,toneMapped:false});
  mat.onBeforeCompile=s=>{s.uniforms.uFala=at;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float fala;varying float vFala;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFala=fala;')
      .replace('#include <project_vertex>','#include <project_vertex>\n{ vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.0-.16*step(-.5,fala)/max(1.0,length(mvPosition.xyz))),1.0);gl_Position.z=q.z/q.w*gl_Position.w; } // segmenty leżą głębiej niż reszta lampy, więc głębię liczymy 16 cm bliżej');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uFala;varying float vFala;').replace('#include <opaque_fragment>',`#include <opaque_fragment>
{ float k=1.0-smoothstep(uFala-.12,uFala,vFala);if(k<.01)discard;gl_FragColor=vec4(1.0,${strength<1?'.34,.015':'.62,.14'},k*${strength.toFixed(2)}); }`)};
  mat.customProgramCacheKey=()=>'fala'+strength;let t=0;return (dt,on)=>{t=on?t+dt:0;at.value=on?Math.min(1.15,.12+t/FLOW*1.03):-5};
}
/** Pasek pozycyjny, który przy powitaniu zapala się od zewnątrz do środka. Zwraca funkcję (ile 0–1). */
export function filling(mat,meshes){
  const v=new THREE.Vector3(),all=[];let a=1e9,b=-1e9;for(const o of meshes){const P=o.geometry.attributes.position,q=new Float32Array(P.count);for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);q[i]=Math.abs(v.x);a=Math.min(a,q[i]);b=Math.max(b,q[i])}all.push(q)}
  meshes.forEach((o,i)=>{o.geometry=o.geometry.clone();o.geometry.setAttribute('fala',new THREE.BufferAttribute(all[i].map(x=>(b-x)/Math.max(.01,b-a)),1))});const at={value:1.2};
  mat.onBeforeCompile=s=>{s.uniforms.uFala=at;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float fala;varying float vFala;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFala=fala;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uFala;varying float vFala;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.0-smoothstep(uFala-.2,uFala,vFala);')};
  mat.customProgramCacheKey=()=>'pasek';return k=>{at.value=k*1.2};
}
/* powitanie świateł raz na otwarcie strony, czasy zmierzone na nagraniu prawdziwej lampy: dwa przeloty kierunkowskazów, potem pasek od zewnątrz do środka */
let greeted=false;const HELLO={wait:1.5,flash:[[0,.29],[.53,.82]],fill:[1.15,1.95],hold:3.4,end:4.2};
const FLOW=.2; // s, tyle trwa przelot przez lampę; potem całość świeci do końca mignięcia
/** Dokłada pokaz do gotowego auta. rig: wynik carRig, tail: materiał pozycyjnych, tails: jego siatki, H: poświaty,
    flow: {left:[f], right:[f]}, gain: ile razy jaśniej świeci pasek, strip: własny pasek LED z modelu. */
export function lightShow(rig,{tail,tails,H,flow,gain=1,strip=false}){
  const fill=tail&&tails.length?filling(tail,tails):null;let hello=-HELLO.wait;
  const update=s=>{rig.update(s);let both=false;
    if(fill){if(strip)tail.emissive.set('#ff2c18');const base=tail.emissiveIntensity*gain;tail.emissiveIntensity=base;
      if(!greeted&&(s.speed>2||s.signal))greeted=true;
      if(!greeted){hello+=Math.min(s.dt,.1);both=HELLO.flash.some(([a,b])=>hello>=a&&hello<b);const [a,b]=HELLO.fill,back=THREE.MathUtils.smoothstep(hello,HELLO.hold,HELLO.end);
        if(hello>=0){tail.emissiveIntensity=hello<a?0:1.9+(base-1.9)*back;fill(hello<a?0:Math.min(1,(hello-a)/(b-a)))}if(hello>=HELLO.end){greeted=true;fill(1)}}
      else if(hello<HELLO.end){hello=HELLO.end;fill(1)}
      if(both)for(const d of ['left','right'])H[d][0].material.opacity=.4;
      if(strip)for(const h of H.tail)h.material.opacity=Math.min(.3,tail.emissiveIntensity*.16)}
    for(const d in flow)for(const f of flow[d])f(s.dt,both||s.signal===d&&s.blink)};
  return {...rig,update,greeting:()=>!!fill&&!greeted};
}
/** Paski kierunkowskazów dla aut rysowanych kodem: geometrie lewej i prawej strony. Zgaszone są niewidoczne. */
export function flowStrips(parent,left,right){
  const flow={};for(const [d,g] of [['left',left],['right',right]]){const o=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));parent.add(o);flow[d]=[flowing(o.material,[o])]}return flow;
}
