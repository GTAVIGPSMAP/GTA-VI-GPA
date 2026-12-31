// Moje auto w three.js: zdjęcie tyłu rzucone na karoserię, własny model GLB i pliki z pamięci telefonu. Dane liczy mojeauto.js.
import * as THREE from 'three';
import {carRig,shadowTexture,glowTexture,makeBeam} from './car.js?v=80';
import {makeRide} from './rides3d.js?v=80';
import {ownSpec,ownStore,findWheels,glbError,GLB_RAW} from './mojeauto.js?v=80';

/* ---------- zdjęcie na tylnych ścianach ---------- */
/** Dokleja do materiałów karoserii próbkowanie zdjęcia: tylko powierzchnie zwrócone do tyłu, miękko na brzegach. Kolor idzie przez zwykłe oświetlenie, więc nocą ciemnieje razem z autem. */
export function wearPhoto(ride,image){
  const t=ride.tail,tex=new THREE.CanvasTexture(image);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const U={uFoto:{value:tex},uFotoR:{value:new THREE.Vector4(-t.w,t.y0,t.w*2,t.y1-t.y0)},uFotoZ:{value:new THREE.Vector2(t.z,t.deck)}},mats=new Set();
  ride.shell.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)mats.add(o.material)});let first=true;
  for(const m of mats){
    // klosz lampy kończy się tam, gdzie zdjęcie, dlatego reszta płytki jest odrzucana
    const lamp=m.emissive&&m.emissive.getHex()!==0&&!m.map;
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFotoP;varying vec3 vFotoN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFotoP=position;vFotoN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vFotoP;varying vec3 vFotoN;uniform sampler2D uFoto;uniform vec4 uFotoR;uniform vec2 uFotoZ;float fotoK=0.0;vec3 fotoC=vec3(0.0);`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        { vec2 q=(vFotoP.xy-uFotoR.xy)/uFotoR.zw;float back=normalize(vFotoN).z*(gl_FrontFacing?1.0:-1.0);
          #ifdef FLIP_SIDED
          back=-back; // szyby rysują się w dwóch przebiegach, w pierwszym strony są zamienione
          #endif
          float up=smoothstep(uFotoZ.y-.06,uFotoZ.y+.05,vFotoP.y);
          vec2 e=smoothstep(vec2(0.0),vec2(.02,.03),q)*smoothstep(vec2(0.0),vec2(.02,.02),1.0-q);
          fotoK=e.x*e.y*smoothstep(mix(.2,.06,up),mix(.42,.2,up),back)*(1.0-up*smoothstep(.3,.55,abs(normalize(vFotoN).x)))*smoothstep(uFotoZ.x-.05,uFotoZ.x+.05,vFotoP.z);
          fotoC=texture2D(uFoto,clamp(q,0.0,1.0)).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,fotoC,fotoK);diffuseColor.a=mix(diffuseColor.a,1.0,fotoK);${lamp?'\n          if(vFotoP.z>uFotoZ.x&&vFotoP.y<uFotoZ.y&&fotoK<.5)discard;':''} }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,fotoK);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.0-fotoK;')
      .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.0-.75*fotoK;\n#endif')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n${lamp?`{ float red=smoothstep(.06,.25,fotoC.r-max(fotoC.g*.8,fotoC.b));
          totalEmissiveRadiance*=mix(1.0,red*(.5+1.6*fotoC.r),fotoK); } // świeci tylko klosz, nie lakier obok`:''}`)};
    m.customProgramCacheKey=()=>'foto'+(lamp?1:0);m.needsUpdate=true;
    if(first){first=false;m.addEventListener('dispose',()=>tex.dispose())} // teksturę zwalnia ten, kto zwalnia auto
  }
  return ride;
}

/* ---------- model z pliku ---------- */
/** Wczytuje GLB. Biblioteka jest dociągana dopiero wtedy, gdy ktoś jej potrzebuje. */
export async function readGlb(buf,raw=false){
  const bad=raw?glbError(buf,GLB_RAW):glbError(buf);if(bad)throw Error(bad);
  const {GLTFLoader}=await import('./vendor/gltf-0.159.0/loaders/GLTFLoader.js'),manager=new THREE.LoadingManager();
  // plik ma być kompletny: żadnych adresów z zewnątrz, więc model nic nie pobiera z sieci
  manager.setURLModifier(u=>/^(blob|data):/.test(u)?u:'data:,');
  const g=await new GLTFLoader(manager).parseAsync(buf,'');let tris=0;const box=new THREE.Box3().setFromObject(g.scene),size=box.getSize(new THREE.Vector3());
  g.scene.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position?.count||0)/3});
  if(!tris||!Number.isFinite(size.x+size.y+size.z)||Math.max(size.x,size.z)<=0)throw Error('W pliku nie ma bryły auta');if(tris>(raw?6e6:400000))throw Error('Model ma za dużo szczegółów dla telefonu, limit to '+(raw?'6 milionów':'400 tysięcy')+' trójkątów');
  // podpis autora: Sketchfab wpisuje go do pliku, a licencje CC wymagają, żeby go pokazać
  const x=g.asset?.extras;if(x?.author)g.scene.userData.credit={author:String(x.author).slice(0,80),title:String(x.title||'').slice(0,80),license:String(x.license||'').slice(0,80)};
  const kept=g.scene.userData.credit||g.scene.children[0]?.userData.credit;if(kept)g.scene.userData.credit=kept;
  return g.scene;
}
/** Auto z modelu: środek w osi, dół na ziemi, długość jak w ustawieniach. Światła to same poświaty, bo nie wiemy, gdzie model ma lampy. */
export function makeGlb(scene,{len=4.7,turn=0,paint='#8f979f',repaint=false}={}){
  const car=new THREE.Group(),body=new THREE.Group(),fit=new THREE.Group(),inner=scene.clone(true);car.add(body);body.add(fit);fit.add(inner);
  const coat=new Set(),drop=[];inner.traverse(o=>{if(o.isLight||o.isCamera)drop.push(o);if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals();for(const m of [o.material].flat())if(m.userData.paint){coat.add(m);if(repaint){m.color.set(paint);m.map=null}}}});for(const o of drop)o.removeFromParent();
  fit.rotation.y=turn*Math.PI/2;car.updateMatrixWorld(true);let b=new THREE.Box3().setFromObject(fit),s=b.getSize(new THREE.Vector3());fit.scale.setScalar(len/Math.max(.001,s.x,s.z)); // dłuższy bok to długość, także zanim ktoś obróci model
 car.updateMatrixWorld(true);
  b=new THREE.Box3().setFromObject(fit);const c=b.getCenter(new THREE.Vector3());fit.position.set(-c.x,-b.min.y,-c.z);car.updateMatrixWorld(true);b=new THREE.Box3().setFromObject(fit);s=b.getSize(new THREE.Vector3());
  /* koła: węzły o kształcie walca przy czterech rogach; dziecko koła jedzie razem z rodzicem */
  const nodes=[],byId=new Map(),q=new THREE.Box3();inner.traverse(o=>{if(o===inner)return;q.setFromObject(o);if(q.isEmpty())return;byId.set(o.id,o);nodes.push({id:o.id,min:q.min.toArray(),max:q.max.toArray()})});
  const hubs=nodes.filter(n=>/^kolo\d/.test(byId.get(n.id).name)).map(n=>({ids:[n.id],c:byId.get(n.id).getWorldPosition(new THREE.Vector3()).toArray(),r:(n.max[1]-n.min[1])/2}));
  const found=hubs.length===4?hubs:findWheels(nodes,{min:b.min.toArray(),max:b.max.toArray()}),wheels=[];let radius=.33;
  if(found){radius=found.reduce((a,w)=>a+w.r,0)/4;for(const w of found){const steer=new THREE.Group(),spin=new THREE.Group();steer.position.set(...w.c);steer.add(spin);car.add(steer);steer.updateMatrixWorld(true);
    const own=w.ids.map(i=>byId.get(i)),tops=own.filter(o=>{for(let p=o.parent;p;p=p.parent)if(own.includes(p))return false;return true});for(const o of tops)spin.attach(o);wheels.push({steer,spin,front:w.c[2]<0})}}
  const lamp=()=>new THREE.MeshStandardMaterial(),L={tail:lamp(),stop:lamp(),left:lamp(),right:lamp(),reverse:lamp(),head:lamp()},glow=glowTexture(),x=s.x*.36,y=Math.min(s.y*.56,1.1),z=s.z/2+.05;
  const halo=(color,px,py,w,h)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:glow,color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));m.position.set(px,py,z);body.add(m);return m};
  const H={tail:[-x,x].map(v=>halo('#c01020',v,y,.7,.3)),stop:[-x,x].map(v=>halo('#ff2418',v,y,.95,.5)),left:[halo('#ff9a20',-x*1.15,y,.6,.42)],right:[halo('#ff9a20',x*1.15,y,.6,.42)],reverse:[-.4,.4].map(v=>halo('#e8f0ff',v,y*.5,.5,.3))};
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(s.x*1.65,len*1.3),new THREE.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.85,depthWrite:false,fog:false,toneMapped:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.075;shadow.renderOrder=-1;car.add(shadow);
  const beam=makeBeam();beam.rotation.x=-Math.PI/2;beam.position.set(0,.13,-len/2-17);car.add(beam);car.traverse(o=>{o.frustumCulled=false});
  const M={paint:new THREE.MeshPhysicalMaterial({color:paint}),glass:new THREE.MeshPhysicalMaterial()},rig=carRig({car,body,M,L,H,wheels,shadow,beam,radius});
  return {...rig,setPaint(c){if(repaint)for(const m of coat)m.color.set(c)},paintable:coat.size>0,length:len,height:s.y,wheels:wheels.length};
}

/** Tylna ściana nadwozia dla zdjęcia: wymiary i punkty dopasowania. */
export function rearOf(own){const r=makeRide({...ownSpec(own),photo:true});r.group.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())if(m){m.map?.dispose();m.dispose()}});return r.tail}

/* ---------- pliki i budowanie ---------- */
export const store=ownStore();
let cache={stamp:null,photo:null,glb:null},busy=null;
export async function toCanvas(buf,type,max=0){
  const url=URL.createObjectURL(new Blob([buf],{type}));try{const i=new Image();i.src=url;await i.decode();const k=max?Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)):1,c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));c.getContext('2d',{willReadFrequently:true}).drawImage(i,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(url)}
}
/** Podmienia pliki w pamięci bez czytania z dysku (po zapisie w kreatorze). */
export const prime=(stamp,photo,glb)=>{cache={stamp,photo,glb}};
async function load(own){
  const next={stamp:own.stamp,photo:null,glb:null};
  if(own.photo)try{const f=await store.get('photo');if(f)next.photo=await toCanvas(f.buf,f.type)}catch(e){console.warn('[moje auto] zdjęcie',e)}
  if(own.glb)try{const f=await store.get('glb');if(f)next.glb=await readGlb(f.buf)}catch(e){console.warn('[moje auto] model',e)}
  return next;
}
/** Auto z podanych części; zepsuty model albo zdjęcie nie zatrzymują budowania. */
export function buildOwn(own,{photo=null,glb=null}={}){
  if(own.glb&&glb)try{return makeGlb(glb,{len:own.len/1000,turn:own.turn,paint:own.paint,repaint:own.repaint})}catch(e){console.warn('[moje auto] model',e)}
  const spec=ownSpec(own),on=!!(own.photo&&photo),ride=makeRide({...spec,photo:on,lamp:on?own.lamp:null});return on?wearPhoto(ride,photo):ride;
}
/** Od razu daje auto z wymiarów; gdy zdjęcie albo model dojdą z pamięci telefonu, woła again() raz. */
export function makeOwn(own,again){
  const ready=cache.stamp===own.stamp;
  if(!ready&&(own.photo||own.glb)&&busy!==own.stamp){busy=own.stamp;load(own).then(n=>{if(busy!==own.stamp)return;busy=null;cache=n;if(n.photo||n.glb)again?.()})}
  return buildOwn(own,ready?cache:{});
}
