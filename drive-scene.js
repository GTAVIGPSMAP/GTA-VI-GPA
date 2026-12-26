import * as THREE from 'https://unpkg.com/three@0.159.0/build/three.module.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.159.0/examples/jsm/loaders/GLTFLoader.js';

const $=id=>document.getElementById(id);
const BUILD='VICE-COLOR-1226AA';
let renderer,scene,camera,car,carRoot,roadGroup,cityGroup,trafficGroup,lightsGroup,worldOrigin=null,worldRouteRef=null;
let running=false,lastFrame=0,heading=0,smoothedHeading=0,mode='AUTO',routeCoords=[],lastPosition=null,modelState='LOADING';
let ambient,sun,sky,roadMat,sidewalkMat,windowMaterials=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function makeMat(color,roughness=.8,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness})}
function box(w,h,d,mat,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=false;m.receiveShadow=true;parent.add(m);return m}
function makeProceduralCar(){
 const g=new THREE.Group(),body=new THREE.MeshPhysicalMaterial({color:'#ff4f91',roughness:.24,metalness:.38,clearcoat:1,clearcoatRoughness:.12}),dark=makeMat('#101522',.2,.35),glass=new THREE.MeshPhysicalMaterial({color:'#07111d',roughness:.1,metalness:.22,clearcoat:1}),rubber=makeMat('#090b0f',.94),rim=makeMat('#67e6dc',.22,.82);
 box(2.02,.58,4.55,body,0,.64,0,g);box(1.86,.68,2.0,dark,0,1.02,-.05,g);box(1.58,.12,1.12,glass,0,1.43,-.08,g);box(1.55,.08,.82,glass,0,1.2,.96,g);
 box(1.88,.18,.13,dark,0,.42,2.2,g);box(1.88,.18,.13,dark,0,.42,-2.2,g);
 for(const x of [-1,1])for(const z of [-1.4,1.4]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.24,24),rubber);w.rotation.z=Math.PI/2;w.position.set(x,.37,z);g.add(w);const r=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.25,24),rim);r.rotation.z=Math.PI/2;r.position.set(x,.37,z);g.add(r)}
 const led=new THREE.Mesh(new THREE.BoxGeometry(1.9,.13,.06),new THREE.MeshStandardMaterial({color:'#ff2f78',emissive:'#ff075d',emissiveIntensity:4.2,roughness:.2}));led.position.set(0,.91,2.29);g.add(led);
 const lamps=new THREE.Mesh(new THREE.BoxGeometry(1.8,.07,.07),new THREE.MeshStandardMaterial({color:'#b8fff6',emissive:'#57e9e1',emissiveIntensity:1.8}));lamps.position.set(0,.8,-2.28);g.add(lamps);
 return g;
}
function makeWindowTexture(night=true){
 const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');
 x.fillStyle='#303942';x.fillRect(0,0,256,512);
 for(let y=16;y<500;y+=34)for(let xx=14;xx<250;xx+=31){
  const lit=Math.random()<(night?.62:.08);x.fillStyle=lit?(Math.random()>.5?'#ffd99a':'#ffe9c2'):'#101a25';x.fillRect(xx,y,17,23);
  x.fillStyle='#59636b';x.fillRect(xx-2,y-2,21,2);
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1);return t;
}
function makeBuilding(x,z,w,h,d){
 const tex=makeWindowTexture(true),mat=new THREE.MeshStandardMaterial({color:'#b8b2ad',map:tex,roughness:.9,emissive:'#ffd08a',emissiveMap:tex,emissiveIntensity:.35});
 windowMaterials.push(mat);box(w,h,d,mat,x,h/2,z,cityGroup);
}
function addStreetLamp(x,z){
 const pole=makeMat('#303943',.55,.7),glow=new THREE.MeshStandardMaterial({color:'#fff1c8',emissive:'#ffe1a0',emissiveIntensity:1.8});
 const p=new THREE.Group();p.position.set(x,0,z);cityGroup.add(p);
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,5.2,8),pole);stem.position.y=2.6;p.add(stem);
 const arm=new THREE.Mesh(new THREE.BoxGeometry(1.35,.07,.07),pole);arm.position.set(.58,5.05,0);p.add(arm);
 const bulb=new THREE.Mesh(new THREE.BoxGeometry(.38,.09,.22),glow);bulb.position.set(1.15,4.98,0);p.add(bulb);
 const light=new THREE.PointLight('#ffdca3',.0,13,2);light.position.set(1.15,4.7,0);p.add(light);lightsGroup.add(light);return light;
}
function clearGroup(g){while(g.children.length){const o=g.children.pop();o.traverse?.(n=>{n.geometry?.dispose?.();if(n.material){for(const m of(Array.isArray(n.material)?n.material:[n.material])){m.map?.dispose?.();m.dispose?.()}}})}}
function buildWorld(coords){
 clearGroup(roadGroup);clearGroup(cityGroup);clearGroup(trafficGroup);lightsGroup.clear();windowMaterials=[];
 worldOrigin=(lastPosition||coords?.[0]||[0,0]).slice();worldRouteRef=coords;const pts=(coords||[]).map(c=>{const lat0=worldOrigin[1]*Math.PI/180;return new THREE.Vector3((c[0]-worldOrigin[0])*111320*Math.cos(lat0),0,-(c[1]-worldOrigin[1])*111320)});
 if(pts.length<2){pts.push(new THREE.Vector3(0,0,-500))}
 // Build a road ribbon per segment, preserving real route geometry and turns.
 const asphalt=makeMat('#343b43',.96),line=makeMat('#e9e3d3',.8),pink=makeMat('#ff4d91',.45,.1);
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.2)continue;
  const mid=new THREE.Vector3((a.x+b.x)/2,.01,(a.z+b.z)/2),angle=Math.atan2(dx,-dz);
  const road=box(8.5,.12,len,asphalt,mid.x,mid.y,mid.z,roadGroup);road.rotation.y=angle;
  for(const off of [-3.6,3.6]){const edge=box(.12,.018,len,line,mid.x+Math.cos(angle)*off,.08,mid.z-Math.sin(angle)*off,roadGroup);edge.rotation.y=angle}
  for(let t=0;t<len;t+=8){const dash=box(.12,.025,3,line,mid.x+Math.sin(angle)*(t-len/2),.09,mid.z+Math.cos(angle)*(t-len/2),roadGroup);dash.rotation.y=angle}
  // Side buildings, with a randomized but restrained city skyline.
  for(const side of [-1,1])for(let t=12;t<len;t+=26){
   const along=t-len/2,px=mid.x+Math.sin(angle)*along+Math.cos(angle)*side*(13+Math.random()*5),pz=mid.z+Math.cos(angle)*along-Math.sin(angle)*side*(13+Math.random()*5);
   const w=10+Math.random()*8,h=12+Math.random()*34,d=13+Math.random()*10;makeBuilding(px,pz,w,h,d);
   if(t%52<27)addStreetLamp(mid.x+Math.sin(angle)*along+Math.cos(angle)*side*6,pz);
  }
  // Neighbouring traffic: simple lit cars, offset to adjacent lanes.
  for(let k=0;k<2;k++){const t=len*(.25+k*.45),along=t-len/2;const carTraffic=makeProceduralCar();carTraffic.scale.setScalar(.58);carTraffic.position.set(mid.x+Math.cos(angle)*((k?2.8:-2.8)),.02,mid.z-Math.sin(angle)*((k?2.8:-2.8)));carTraffic.rotation.y=angle;trafficGroup.add(carTraffic)}
 }
 // Keep scene centered around current GPS position.
}
function tod(){
 const m=new Date().getHours()*60+new Date().getMinutes();
 if(mode!=='AUTO')return mode;
 if(m<330||m>=1200)return 'NIGHT';
 if(m<420||m>=1080)return 'DUSK';
 return 'DAY';
}
function applyTOD(){
 const p=tod(),night=p==='NIGHT',dusk=p==='DUSK',t=night?1:dusk?.55:0;
 scene.background=new THREE.Color(night?'#101827':dusk?'#b47a75':'#9ec9d5');
 scene.fog.color.set(night?'#202a3b':dusk?'#c08c88':'#c6dce0');scene.fog.density=night?.008:dusk?.0045:.0025;
 ambient.intensity=night?.55:dusk?1.1:1.65;sun.intensity=night?.22:dusk?1.1:1.9;
 sun.color.set(night?'#8ca9df':dusk?'#ffc18d':'#fff0d6');
 windowMaterials.forEach(m=>{m.emissiveIntensity=night?.8:dusk?.3:.04});
 scene.traverse(o=>{if(o.isPointLight)o.intensity=night?1.2:dusk?.45:0});
 if(car){car.traverse(o=>{if(o.isMesh&&o.material?.emissive){o.material.emissiveIntensity=night?3.2:1.1}})}
 const b=$('runtime-audit');if(b){b.textContent='MODEL: '+modelState+' | CAM: CHASE | TOD: '+p+' | BUILD: '+BUILD;b.dataset.car=modelState==='GLB'?'yes':'no'}
}
async function loadCar(){
 const loader=new GLTFLoader();
 // Start with a guaranteed local procedural vehicle immediately; a bundled GLB may replace it when available.\n car=makeProceduralCar();carRoot.add(car);modelState='PROC';applyTOD();\n const candidates=['./assets/car.glb'];
 for(const url of candidates){
  try{const gltf=await new Promise((resolve,reject)=>loader.load(url,resolve,undefined,reject));if(car){carRoot.remove(car);car.traverse(o=>{o.geometry?.dispose?.();if(o.material)o.material.dispose?.()})}car=gltf.scene;carRoot.add(car);
   const bounds=new THREE.Box3().setFromObject(car),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   car.position.sub(center);const targetLength=4.8,scale=targetLength/Math.max(size.x,size.y,size.z);car.scale.setScalar(scale);
   // Source model front faces +X; orient the rear toward the chase camera.
   car.rotation.y=Math.PI/2;car.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;o.frustumCulled=false;if(o.material){o.material.needsUpdate=true;if(o.material.name.toLowerCase().includes('glass')){o.material.color.set('#07111b');o.material.roughness=.12}}}});
   const led=new THREE.Mesh(new THREE.BoxGeometry(1.9,.12,.055),new THREE.MeshStandardMaterial({color:'#ff173f',emissive:'#ff092e',emissiveIntensity:3.4,roughness:.2}));led.position.set(0,.85,2.32);car.add(led);
   modelState='GLB';applyTOD();return;
  }catch(e){console.warn('[DriveScene] model load failed',url,e)}
 }
 if(!car){car=makeProceduralCar();carRoot.add(car)}modelState='PROC';applyTOD();
}
function init(){
 const canvas=$('game3d');if(!canvas||!window.THREE)return;
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#c6dce0',.0025);
  camera=new THREE.PerspectiveCamera(60,canvas.clientWidth/Math.max(1,canvas.clientHeight),.1,1600);camera.position.set(0,2.0,7.2);
  ambient=new THREE.HemisphereLight('#eaf3ff','#34404a',1.65);scene.add(ambient);
  sun=new THREE.DirectionalLight('#fff0d6',1.9);sun.position.set(-25,40,-30);scene.add(sun);
  roadGroup=new THREE.Group();cityGroup=new THREE.Group();trafficGroup=new THREE.Group();lightsGroup=new THREE.Group();carRoot=new THREE.Group();scene.add(roadGroup,cityGroup,trafficGroup,lightsGroup,carRoot);
  carRoot.position.set(0,0,0);
  loadCar();applyTOD();window.addEventListener('resize',resize);
  running=true;requestAnimationFrame(frame);window.__driveSceneError='';
 }catch(e){window.__driveSceneError=e?.message||String(e);console.error('[DriveScene] init failed',e)}
}
function resize(){if(!renderer||!camera)return;const c=$('game3d');renderer.setSize(c.clientWidth,c.clientHeight,false);camera.aspect=c.clientWidth/Math.max(1,c.clientHeight);camera.updateProjectionMatrix()}
function update(pos,hdg,coords){
 if(!running||!pos)return;
 lastPosition=pos.slice();heading=Number.isFinite(hdg)?hdg:heading;
 const delta=((heading-smoothedHeading+540)%360)-180;smoothedHeading=(smoothedHeading+delta*.22+360)%360;
 carRoot.rotation.y=-smoothedHeading*Math.PI/180;
 const rad=smoothedHeading*Math.PI/180;
 const look=new THREE.Vector3(Math.sin(rad)*10,1.0,-Math.cos(rad)*10);
 camera.position.lerp(new THREE.Vector3(-Math.sin(rad)*6.8,2.0,Math.cos(rad)*6.8),.16);
 camera.lookAt(look);
 if(coords?.length&&coords!==worldRouteRef){routeCoords=coords;buildWorld(coords)}
 if(worldOrigin){const lat0=worldOrigin[1]*Math.PI/180;const east=(pos[0]-worldOrigin[0])*111320*Math.cos(lat0),north=(pos[1]-worldOrigin[1])*111320;for(const g of [roadGroup,cityGroup,trafficGroup]){g.position.x=-east;g.position.z=north}}
}
function frame(t){if(!running)return;requestAnimationFrame(frame);const dt=Math.min(.05,(t-lastFrame)/1000||.016);lastFrame=t;
 if(car){car.position.y=.02+Math.sin(t*.002)*.008}
 if(renderer&&scene&&camera)renderer.render(scene,camera);
}
function setMode(m){mode=m;applyTOD()}
function status(){return {model:modelState,camera:'CHASE',tod:tod(),build:BUILD,error:window.__driveSceneError||''}}
window.DriveScene={init,update,setMode,status,BUILD};\n// The module can finish downloading after the page load event on mobile Safari.\nif(document.readyState!=='loading')queueMicrotask(init);
if(document.readyState==='complete'||document.readyState==='interactive')init();\nelse window.addEventListener('DOMContentLoaded',init,{once:true});
window.addEventListener('DOMContentLoaded',()=>{const b=$('tod-toggle');if(b)b.addEventListener('click',()=>{mode=mode==='AUTO'?'DAY':mode==='DAY'?'NIGHT':'AUTO';setMode(mode);b.textContent='PORA: '+mode})});
setInterval(()=>{if(running)applyTOD()},60000);
