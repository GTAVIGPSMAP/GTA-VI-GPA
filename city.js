// Szczegóły miasta w 3D: sklepy, kościoły, dachy, boiska, parkingi, latarnie, sygnalizacja, przystanki.
// Układ lokalny w metrach: x na wschód, z na południe, y w górę.
import * as THREE from 'three';
import {placeSignals,roundaboutEntries,roundaboutSvg,stationSpot,pushOff} from './roadside.js?v=23';
import {makeTrees} from './trees.js?v=23';
import {LIGHT} from './atmosphere.js?v=23';
import {makeCars} from './traffic.js?v=23';

const D=Math.PI/180,R=6378137;
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// kolory jak w rzeczywistości; nazwy zwykłym tekstem (bez logotypów)
const BRANDS=[
  [/lidl/i,{name:'LIDL',wall:'#ece8e1',band:'#0a50a8',accent:'#ffd400',bg:'#0a50a8',fg:'#ffe100'}],
  [/biedronka/i,{name:'BIEDRONKA',wall:'#f3eee4',band:'#ffd200',accent:'#d8131b',bg:'#ffd200',fg:'#c60c14'}],
  [/[żz]abka/i,{name:'ŻABKA',wall:'#e8efe6',band:'#0b7a3b',accent:'#8ccf3f',bg:'#0b7a3b',fg:'#ffffff'}],
  [/kaufland/i,{name:'KAUFLAND',wall:'#efebe6',band:'#d6001c',accent:'#ffffff',bg:'#d6001c',fg:'#ffffff'}],
  [/^dino|market dino/i,{name:'DINO',wall:'#d9b79a',band:'#14633a',accent:'#d7262d',bg:'#14633a',fg:'#ffffff'}],
  [/aldi/i,{name:'ALDI',wall:'#e9e7e2',band:'#14245c',accent:'#ff7a00',bg:'#14245c',fg:'#ffffff'}],
  [/netto/i,{name:'NETTO',wall:'#eee9df',band:'#ffd900',accent:'#111111',bg:'#ffd900',fg:'#111111'}],
  [/rossmann/i,{name:'ROSSMANN',wall:'#eee9e6',band:'#c3002d',accent:'#ffffff',bg:'#c3002d',fg:'#ffffff'}],
  [/carrefour/i,{name:'CARREFOUR',wall:'#eceae6',band:'#1d4f9c',accent:'#d8202a',bg:'#ffffff',fg:'#1d4f9c'}],
  [/stokrotka/i,{name:'STOKROTKA',wall:'#f0ece2',band:'#2f8f3a',accent:'#ffd200',bg:'#2f8f3a',fg:'#ffffff'}],
  [/lewiatan/i,{name:'LEWIATAN',wall:'#eee8df',band:'#1c5bb0',accent:'#f08a00',bg:'#f08a00',fg:'#12346c'}],
  [/orlen/i,{name:'ORLEN',wall:'#f0eeea',band:'#d5141c',accent:'#ffffff',bg:'#d5141c',fg:'#ffffff'}],
];
export function brandOf(tags){
  const t=[tags.brand,tags.name,tags.operator].filter(Boolean).join(' ');
  for(const [re,b] of BRANDS)if(re.test(tags.brand||tags.name||t))return b;
  if(tags.amenity==='pharmacy')return {name:'APTEKA',wall:'#eef1ee',band:'#0f8a4a',accent:'#ffffff',bg:'#0f8a4a',fg:'#ffffff'};
  if(tags.amenity==='fuel')return {name:(tags.brand||'STACJA').toUpperCase().slice(0,12),wall:'#f0eeea',band:'#e0562f',accent:'#ffffff',bg:'#e0562f',fg:'#ffffff'};
  if(tags.shop)return {generic:true,name:(tags.name||'SKLEP').toUpperCase().slice(0,16),wall:'#f6d9d2',band:'#ff5fa2',accent:'#35c6cf',bg:'#2b1b4a',fg:'#7ff5ee'};
  return null;
}

export const overpassQuery=(lng,lat,r=700)=>{
  const a=`(around:${r},${lat},${lng})`;
  return `[out:json][timeout:25];(nwr${a}[shop~"^(supermarket|convenience|chemist|bakery|doityourself|butcher|greengrocer)$"];nwr${a}[amenity~"^(place_of_worship|parking|fuel|pharmacy|hospital|clinic)$"];nwr${a}[building~"^(church|chapel|hospital)$"];way${a}[leisure=pitch];node${a}[highway~"^(traffic_signals|bus_stop|street_lamp)$"];node${a}[natural=tree];way${a}[natural=tree_row];node${a}[highway=crossing];way${a}[barrier~"^(guard_rail|fence)$"];);out geom 1500;way(around:600,${lat},${lng})[highway~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|service|track|footway|pedestrian)$"];out geom 5000;(way(around:600,${lat},${lng})[building];relation(around:600,${lat},${lng})[building];);out geom 5000;way(around:600,${lat},${lng})[railway~"^(rail|light_rail|tram)$"][bridge];out geom 200;`;
};

/* ---------- zbieranie trójkątów z cieniowaniem w kolorach wierzchołków ---------- */
const SUN=new THREE.Vector3(-.45,.75,.48).normalize();
class Mesher{
  constructor(shade){this.p=[];this.c=[];this.shade=shade;this.col=new THREE.Color()}
  tri(a,b,c,color){
    let k=1;
    if(this.shade){
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
      k=.66+.4*Math.abs((n[0]*SUN.x+n[1]*SUN.y+n[2]*SUN.z)/l);
      if(Math.abs(n[1]/l)<.5)k=.62+.42*Math.max(0,(n[0]*SUN.x+n[2]*SUN.z)/l+.35);
    }
    this.col.set(color);
    for(const q of [a,b,c]){this.p.push(...q);this.c.push(this.col.r*k,this.col.g*k,this.col.b*k)}
  }
  quad(a,b,c,d,color){this.tri(a,b,c,color);this.tri(a,c,d,color)}
  // graniastosłup z podstawy [[x,z],...]
  prism(ring,y0,y1,color,top=color){
    const pts=orient(ring);
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];this.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],color)}
    if(top===null)return;
    for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(pts.map(q=>new THREE.Vector2(q[0],q[1])),[]))
      this.tri([pts[i][0],y1,pts[i][1]],[pts[k][0],y1,pts[k][1]],[pts[j][0],y1,pts[j][1]],top);
  }
  // prostopadłościan obrócony: środek, osie jednostkowe u, długość wzdłuż u, szerokość w poprzek
  box(x,z,u,len,wid,y0,y1,color){
    const v=[-u[1],u[0]],h=len/2,w=wid/2;
    this.prism([[-h,-w],[h,-w],[h,w],[-h,w]].map(([s,t])=>[x+u[0]*s+v[0]*t,z+u[1]*s+v[1]*t]),y0,y1,color);
  }
  mesh(opts={}){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false,...opts}));
    m.frustumCulled=false;return m;
  }
}

/* ---------- geometria obrysów ---------- */
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const orient=p=>area(p)<0?p.slice().reverse():p;
const centroid=p=>[p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length];
export const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
// najmniejszy prostokąt wokół obrysu, u = dłuższa oś
function obb(p){
  let best=null;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5)continue;
    let u=[(b[0]-a[0])/l,(b[1]-a[1])/l],s0=1e9,s1=-1e9,t0=1e9,t1=-1e9;
    for(const q of p){const s=q[0]*u[0]+q[1]*u[1],t=-q[0]*u[1]+q[1]*u[0];s0=Math.min(s0,s);s1=Math.max(s1,s);t0=Math.min(t0,t);t1=Math.max(t1,t)}
    let len=s1-s0,wid=t1-t0;const size=len*wid;
    if(best&&size>=best.size)continue;
    const sm=(s0+s1)/2,tm=(t0+t1)/2,c=[u[0]*sm-u[1]*tm,u[1]*sm+u[0]*tm];
    if(wid>len){u=[-u[1],u[0]];[len,wid]=[wid,len]}
    best={c,u,len,wid,size};
  }
  return best;
}
const grow=(p,d)=>{const c=centroid(p);return p.map(q=>{const dx=q[0]-c[0],dz=q[1]-c[1],l=Math.hypot(dx,dz)||1;return [q[0]+dx/l*d,q[1]+dz/l*d]})};
function edges(p){
  const q=orient(p),out=[];
  for(let i=0;i<q.length;i++){
    const a=q[i],b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1.5)continue;
    let n=[(b[1]-a[1])/l,-(b[0]-a[0])/l];
    if(inside((a[0]+b[0])/2+n[0]*.3,(a[1]+b[1])/2+n[1]*.3,q))n=[-n[0],-n[1]];
    out.push({a,b,l,n,m:[(a[0]+b[0])/2,(a[1]+b[1])/2]});
  }
  return out;
}
const segDist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1),q=[a[0]+dx*t,a[1]+dz*t];return {d:Math.hypot(p[0]-q[0],p[1]-q[1]),q,u:[dx/(Math.hypot(dx,dz)||1),dz/(Math.hypot(dx,dz)||1)]}};

/* ---------- napisy ---------- */
const texCache=new Map();
function textTex(text,bg,fg){
  const key=text+bg+fg;if(texCache.has(key))return texCache.get(key);
  const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');
  x.fillStyle=bg;x.fillRect(0,0,512,128);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';
  let size=92;do{x.font=`900 ${size}px -apple-system,Arial,sans-serif`;size-=4}while(x.measureText(text).width>470&&size>20);
  x.fillText(text,256,70);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;texCache.set(key,t);return t;
}
function c12Tex(){
  if(texCache.has('c12'))return texCache.get('c12');
  const c=document.createElement('canvas');c.width=c.height=256;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;texCache.set('c12',t);
  const img=new Image();img.onload=()=>{c.getContext('2d').drawImage(img,0,0,256,256);t.needsUpdate=true};
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(roundaboutSvg());
  return t;
}
function canvasSign(key,draw){
  if(texCache.has(key))return texCache.get(key);
  const c=document.createElement('canvas');c.width=c.height=128;draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;texCache.set(key,t);return t;
}
const limitTex=v=>canvasSign('v'+v,x=>{x.fillStyle='#c8141e';x.beginPath();x.arc(64,64,62,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(64,64,48,0,7);x.fill();x.fillStyle='#111';x.font='900 56px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(v,64,68)});
const crossingTex=()=>canvasSign('d6',x=>{x.fillStyle='#1553b7';x.fillRect(2,2,124,124);x.fillStyle='#fff';x.beginPath();x.moveTo(64,14);x.lineTo(116,108);x.lineTo(12,108);x.fill();
  x.strokeStyle='#111';x.lineWidth=8;x.lineCap='round';x.beginPath();x.moveTo(66,54);x.lineTo(60,78);x.lineTo(48,96);x.moveTo(60,78);x.lineTo(78,96);x.moveTo(50,70);x.lineTo(76,68);x.stroke();x.fillStyle='#111';x.beginPath();x.arc(68,44,8,0,7);x.fill()});
const backTex=()=>canvasSign('back',x=>{x.fillStyle='#7d828a';x.beginPath();x.arc(64,64,60,0,7);x.fill()});
// asfalt: ziarno, łaty o różnej szorstkości i połysk przy patrzeniu pod płaskim kątem
function asphaltMaterial(){
  return new THREE.ShaderMaterial({side:THREE.DoubleSide,depthWrite:false,vertexColors:true,
    uniforms:{tint:{value:new THREE.Color('#ffffff')},sheen:{value:new THREE.Vector4(.7,.76,.85,.12)},eye:{value:new THREE.Vector3(0,6,0)}},
    vertexShader:`varying vec3 vColor2;varying vec3 vP;void main(){vColor2=color;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform vec3 tint;uniform vec4 sheen;uniform vec3 eye;varying vec3 vColor2;varying vec3 vP;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float d=distance(vP,eye);
        float grain=(n(vP.xz*9.0)-.5)*.28*(1.0-smoothstep(12.0,45.0,d))+(n(vP.xz*1.7)-.5)*.1;
        float patchy=n(vP.xz*.13);
        vec3 c=vColor2*tint*(1.0+grain+(patchy-.5)*.12);
        float graze=pow(1.0-clamp((eye.y-vP.y)/max(d,.001),0.0,1.0),9.0);
        c+=sheen.rgb*sheen.a*graze*(.35+.65*patchy)*(1.0-smoothstep(90.0,260.0,d));
        gl_FragColor=vec4(c,1.0);
        #include <colorspace_fragment>
      }`});
}
// tablica na ścianie: n = kierunek na zewnątrz, napis czytelny od strony patrzącego
function sign(group,x,y,z,n,w,h,tex){
  const r=[n[1],-n[0]],hw=w/2,pts=[[x-r[0]*hw,y-h/2,z-r[1]*hw],[x+r[0]*hw,y-h/2,z+r[1]*hw],[x+r[0]*hw,y+h/2,z+r[1]*hw],[x-r[0]*hw,y+h/2,z-r[1]*hw]];
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide,alphaTest:.5,fog:false,toneMapped:false}));
  m.frustumCulled=false;group.add(m);
}

/* ---------- elewacje: familok, domek, blok, kamienica, hala, szpital ---------- */
const STYLES={
  cegla:{walls:['#9c4434','#8c3b30','#a85240'],bay:2.7,floor:3,roofs:['#a84635','#5a3836','#8f3f38']},
  familok:{walls:['#a5604a','#9a8f86','#c4ab8a','#b39178','#cfc8bd'],bay:2.9,floor:3,roofs:['#8e4a3c','#7d4238','#5f4a46']},
  domek:{walls:['#e8e1d3','#f0ede7','#d9c7a3','#c9c4bc','#dccbb5','#bfc4c2','#e3d6bd','#a9a29a'],bay:3.4,floor:3,roofs:['#8c4535','#6e3b30','#4a4744','#5a3f36','#97503c','#3d3c40']},
  blok:{walls:['#d8b991','#b7bec6','#d9d2c3','#cfae9e','#c3c9b8','#e0d6c4'],bay:3.2,floor:2.9,roofs:['#6a6765','#55534f']},
  kamienica:{walls:['#c4a07a','#b08780','#a89a88','#9ca3a6','#cbb89a'],bay:2.8,floor:3.5,roofs:['#74433a','#4f4a4a']},
  hala:{walls:['#cfc8c4','#b9bfc9','#d6c2ae'],bay:5,floor:4,roofs:['#6b6478']},
  szpital:{walls:['#f4f1ee'],bay:3,floor:3.2,roofs:['#a9a4b0']},
};
const facadeCache=new Map();
function facade(style,v){
  const key=style+v;if(facadeCache.has(key))return facadeCache.get(key);
  const wall=v==='w'?'#ffffff':STYLES[style].walls[v],N=4,S=64,make=()=>{const cv=document.createElement('canvas');cv.width=cv.height=N*S;return cv};
  const base=make(),lit=make(),x=base.getContext('2d'),g=lit.getContext('2d');
  let seed=11+key.length*97+(v==='w'?7:v)*131;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  x.fillStyle=wall;x.fillRect(0,0,N*S,N*S);
  if(style==='cegla'){ // cegła i fugi
    for(let y=0;y<N*S;y+=6){x.fillStyle='rgba(235,205,185,.35)';x.fillRect(0,y,N*S,1);for(let i=(y/6%2)*6;i<N*S;i+=13)x.fillRect(i,y,1,6)}
    for(let i=0;i<500;i++){x.fillStyle=rnd()<.5?'rgba(60,10,10,.22)':'rgba(255,170,120,.16)';x.fillRect(rnd()*N*S|0,(rnd()*N*S/6|0)*6+1,11,5)}
  }
  for(let j=0;j<N;j++){
    const top=j*S;
    if(style==='blok'){ // ocieplone bloki: poziome pasy w dwóch kolorach
      if(j%2&&v!=='w'){x.fillStyle=['#96a5b5','#d9cbb0','#b98f72','#9fb0a8','#c4b7a4','#b9a0a0'][v];x.fillRect(0,top,N*S,S)}
      x.fillStyle='rgba(60,40,80,.18)';x.fillRect(0,top+S-3,N*S,3)
    }
    if(style==='kamienica'){x.fillStyle='rgba(255,245,230,.55)';x.fillRect(0,top+S-5,N*S,5)}
    for(let i=0;i<N;i++){
      const left=i*S;let wx=left+18,wy=top+14,w=28,h=36;
      if(style==='hala'){if(j%2||i%2)continue;wy=top+10;h=16;w=40;wx=left+12}
      if(style==='kamienica'){wx=left+20;w=24;h=40;wy=top+11}
      if(style==='domek'){w=26;h=28;wy=top+17}
      if(style==='cegla'){x.fillStyle='#c8262c';x.fillRect(wx-5,wy-5,w+10,h+10);x.fillStyle='#e9d8c0';x.fillRect(wx-6,wy-10,w+12,5)}
      x.fillStyle=style==='szpital'?'#c9d8e4':'#f4efe6';x.fillRect(wx-2,wy-2,w+4,h+4);
      x.fillStyle='#35506b';x.fillRect(wx,wy,w,h);
      x.fillStyle='rgba(0,0,0,.42)';x.fillRect(wx,wy,w,4);x.fillRect(wx,wy,3,h); // cień we wnęce
      x.fillStyle='rgba(255,255,255,.5)';x.fillRect(wx-4,wy+h+2,w+8,3);x.fillStyle='rgba(0,0,0,.3)';x.fillRect(wx-4,wy+h+5,w+8,3); // parapet
      x.fillStyle='rgba(190,225,255,.35)';x.fillRect(wx,wy,w,h*.4);
      x.fillStyle=style==='szpital'?'#c9d8e4':'#f4efe6';x.fillRect(wx+w/2-1,wy,2,h);if(/familok|cegla|kamienica/.test(style))x.fillRect(wx,wy+h*.38,w,2);
      if(rnd()<(style==='hala'?.2:style==='szpital'?.6:/familok|cegla/.test(style)?.22:style==='blok'?.2:.3)){g.fillStyle=['#ffd9a0','#ffeac2','#f4b56a','#ffd9a0',/familok|cegla/.test(style)?'#ffcf8a':'#bfe9ff'][rnd()*5|0];g.fillRect(wx+1,wy+1,w/2-2,h-2);g.fillRect(wx+w/2+1,wy+1,w/2-2,h-2)}
      if(style==='blok'&&i%2===v%2){x.fillStyle='rgba(50,30,70,.55)';x.fillRect(left+10,top+40,44,4);x.fillStyle='#f6f0ea';x.fillRect(left+10,top+44,44,13);g.clearRect(left+10,top+40,44,17)}
    }
  }
  const tex=cv=>{const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
  const out={base:tex(base),lit:tex(lit),bay:STYLES[style].bay*N,floor:STYLES[style].floor*N};facadeCache.set(key,out);return out;
}
export function styleOf(h){
  const t=h.type||'',o=h.o;
  if(/industrial|warehouse|retail|commercial|supermarket|hangar|manufacture/.test(t))return 'hala';
  if(/garage|garages|shed|hut|roof|carport/.test(t)||h.a<45||h.h<3.2)return 'garaz';
  if(h.h>11.5)return 'blok';
  if(/^(house|detached|semidetached_house|bungalow|farm)$/.test(t))return h.brick?'cegla':'domek';
  if(/^(apartments|dormitory)$/.test(t)&&h.a>=250&&!h.brick)return 'blok';
  if(h.a>1400)return 'hala';
  // familok: niski dom wielorodzinny, zwykle podłużny i ceglany
  if(h.brick)return 'cegla';
  if(t==='terrace')return 'familok';
  // bez opisu w danych: familok to długi, wąski dom wielorodzinny, reszta małych to domy jednorodzinne
  if(h.a>=200&&h.a<=900&&o&&o.len/o.wid>=1.8&&o.wid>=8&&o.wid<=15)return 'familok';
  if(h.a<300)return 'domek';
  return 'kamienica';
}

/* ---------- jezdnie i chodniki z danych o drogach ---------- */
// szerokość i pasy: z tagu lanes, a gdy go brak, z rodzaju drogi
export function roadSpec(t){
  const hw=t.highway||'',base=hw.replace('_link',''),link=hw.endsWith('_link');
  if(/^(footway|pedestrian)$/.test(hw))return {walk:true,w:hw==='pedestrian'?4:1.8};
  const oneway=/^(yes|1|-1|true)$/.test(t.oneway)||t.junction==='roundabout'||base==='motorway';
  const main=/^(motorway|trunk|primary|secondary|tertiary)$/.test(base);
  const tagged=parseInt(t.lanes,10);
  let lanes,w;
  if(main){lanes=clamp(tagged||(link?1:oneway&&/motorway|trunk/.test(base)?2:oneway?1:2),1,6);w=lanes===1?4.2:lanes*(/motorway|trunk/.test(base)?3.6:base==='tertiary'?3.05:3.3)}
  else if(hw==='service'){lanes=1;w=3.4}
  else if(hw==='track'){lanes=1;w=2.8}
  else{lanes=oneway?1:2;w=hw==='living_street'?4.6:oneway?3.8:5.4} // osiedlowe: wąskie, bez linii
  const side=s=>{
    const v=t['sidewalk:'+s]||t['sidewalk:both'];
    if(v)return v!=='no'&&v!=='separate';
    if(t.sidewalk)return t.sidewalk==='both'||t.sidewalk===s||t.sidewalk==='yes';
    return !link&&/^(primary|secondary|tertiary|residential|unclassified)$/.test(hw);
  };
  return {w,lanes,oneway,main,left:side('left'),right:side('right'),service:/service|track/.test(hw)};
}
function strip(mesh,a,b,off,width,y,color,extend=0){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;
  const u=[dx/l,dz/l],r=[-u[1],u[0]],P=(s,t)=>[a[0]+u[0]*s+r[0]*t,y,a[1]+u[1]*s+r[1]*t];
  mesh.quad(P(-extend,off-width/2),P(l+extend,off-width/2),P(l+extend,off+width/2),P(-extend,off+width/2),color);
}
function disc(mesh,p,r,y,color){
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,b=(i+1)/10*Math.PI*2;mesh.tri([p[0],y,p[1]],[p[0]+Math.cos(a)*r,y,p[1]+Math.sin(a)*r],[p[0]+Math.cos(b)*r,y,p[1]+Math.sin(b)*r],color)}
}
// przerywana (dash>0) albo ciągła linia wzdłuż łamanej
function marking(mesh,pts,off,dash,gap,width=.14){
  let total=0;const len=pts.slice(1).map((p,i)=>{const l=Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]);total+=l;return l});
  let run=0;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],l=len[i-1];if(l<.05)continue;
    const at=s=>[a[0]+(b[0]-a[0])*s/l,a[1]+(b[1]-a[1])*s/l];
    const lo=Math.max(0,3-run),hi=Math.min(l,total-3-run); // bez linii na samych końcach (skrzyżowania)
    if(hi>lo){
      if(!dash)strip(mesh,at(lo),at(hi),off,width,.09,'#f6f0ff');
      else for(let s=Math.floor((run+lo)/(dash+gap))*(dash+gap)-run;s<hi;s+=dash+gap){const s0=Math.max(s,lo),s1=Math.min(s+dash,hi);if(s1>s0)strip(mesh,at(s0),at(s1),off,width,.09,'#f6f0ff')}
    }
    run+=l;
  }
}

/* ---------- budowanie sceny ---------- */
const run=g=>{let r;while(!(r=g.next()).done);return r.value};
export const buildCity=args=>run(citySteps(args));
/** Buduje po kawałku (kilka ms na klatkę), żeby jazda się nie zacinała. */
export async function buildCityAsync(args,pause,budget=6){
  const g=citySteps(args);let start=performance.now(),r;
  while(!(r=g.next()).done)if(performance.now()-start>budget){await pause();start=performance.now()}
  return r.value;
}
function* citySteps({origin,elements,buildings,roads,land=[]}){
  let step=0;
  const kx=Math.cos(origin[1]*D)*D*R,ky=D*R;
  const XZ=(lng,lat)=>[(lng-origin[0])*kx,-(lat-origin[1])*ky];
  const ringOf=r=>{const p=r.map(q=>XZ(q[0],q[1]));if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.1)p.pop();return p};
  const osmRing=e=>e.geometry&&e.geometry.length>3?ringOf(e.geometry.map(q=>[q.lon,q.lat])):null;
  const group=new THREE.Group(),solid=new Mesher(true),glow=new Mesher(false),exclude=[];

  // relacje (np. duży szpital lub kościół) zamieniamy na obrysy z części zewnętrznych
  const list=[];
  for(const e of elements){
    if(e.type!=='relation'){list.push(e);continue}
    const parts=(e.members||[]).filter(m=>m.role!=='inner'&&m.geometry?.length>1).map(m=>m.geometry.slice());
    const same=(a,b)=>Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7;
    while(parts.length){
      const ring=parts.shift();
      for(let joined=true;joined&&!same(ring[0],ring.at(-1));){
        joined=false;
        for(let i=0;i<parts.length;i++){
          const p=parts[i];if(same(p.at(-1),ring.at(-1)))p.reverse();
          if(same(p[0],ring.at(-1))){ring.push(...p.slice(1));parts.splice(i,1);joined=true;break}
        }
      }
      list.push({type:'way',tags:e.tags,geometry:ring});
    }
  }
  // budynki z jednego źródła (OpenStreetMap), żeby nic się nie nakładało;
  // dane z mapy służą tylko wtedy, gdy OSM nie odpowiada
  const colour=v=>/^(#[0-9a-f]{6}|#[0-9a-f]{3}|white|grey|gray|beige|yellow|orange|red|brown|green|blue|black|pink)$/i.test(v||'')?v.toLowerCase():null;
  const raw=[];
  for(const e of list){
    const t=e.tags;if(e.type!=='way'||!t?.building||t.building==='no'||t.building==='roof')continue;
    const p=osmRing(e);if(p&&p.length>=3)raw.push({p,t});
  }
  const complete=raw.length>0;
  if(!complete)for(const f of buildings){
    const g=f.geometry,rings=g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(p=>p[0]):[];
    for(const r of rings){const p=ringOf(r);if(p.length>=3)raw.push({p,t:{},h:+f.properties.height||0,type:f.properties.type})}
  }
  const houses=[];
  for(const x of raw.map(x=>({...x,c:centroid(x.p),a:Math.abs(area(x.p))})).sort((a,b)=>b.a-a.a)){
    if(++step%40===0)yield;
    // obrys leżący w większym budynku to duplikat
    if(Math.hypot(...x.c)>600||x.a<8||houses.some(h=>Math.abs(h.c[0]-x.c[0])<80&&Math.abs(h.c[1]-x.c[1])<80&&inside(x.c[0],x.c[1],h.p)))continue;
    const t=x.t,type=t.building&&t.building!=='yes'?t.building:x.type||'',levels=parseFloat(t['building:levels']),height=parseFloat(t.height);
    let hh=height>0?height:levels>0?levels*3:x.h>3.5?x.h:0;
    if(!hh)hh=/garage|shed|hut|carport|service|kiosk/.test(type)?3:/church|chapel/.test(type)?9:/hospital/.test(type)?10:/apartments/.test(type)&&x.a>350?13.5:/retail|commercial|industrial|warehouse|supermarket/.test(type)?5:x.a>=170?5.5:x.a>=60?4.2:3;
    houses.push({p:x.p,c:x.c,a:x.a,h:hh,type,o:obb(x.p),tags:t,brick:t['building:material']==='brick',colour:colour(t['building:colour']),roofColour:colour(t['roof:colour'])});
  }
  const segs=[];
  for(const f of roads){
    const g=f.geometry,cls=f.properties.class;
    if(f.properties.structure==='tunnel'||!/^(primary|secondary|tertiary|street|street_limited|service|track)$/.test(cls))continue;
    for(const l of g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[])
      for(let i=1;i<l.length;i++){const a=XZ(...l[i-1]),b=XZ(...l[i]);if(Math.min(Math.hypot(...a),Math.hypot(...b))<420)segs.push({a,b,cls,bridge:f.properties.structure==='bridge',oneway:String(f.properties.oneway)==='true'})}
  }
  const nearRoad=p=>{let best={d:1e9,q:p,u:[1,0]};for(const s of segs){const h=segDist(p,s.a,s.b);if(h.d<best.d)best=h}return best};
  const houseAt=p=>houses.find(h=>inside(p[0],p[1],h.p));
  const used=new Set();
  // ulice (bez dróg serwisowych), żeby nic dużego nie stanęło na jezdni
  const streets=[];
  for(const e of elements){
    const t=e.tags||{};if(e.type!=='way'||!t.highway||!e.geometry||/^(service|track|footway|pedestrian|path|cycleway)$/.test(t.highway))continue;
    const pts=e.geometry.map(q=>XZ(q.lon,q.lat));
    if(pts.some(q=>Math.hypot(...q)<560))streets.push({pts,w:roadSpec(t).w});
  }
  /* sklep wolnostojący: cały budynek w barwach sieci */
  function store(p,h,b){
    const small=Math.abs(area(p))<320,H=small?Math.max(3.3,h+.25):Math.max(4.4,h+.4),out=grow(p,.3),B=small?.8:1.2;
    solid.prism(out,0,H,b.wall,'#b9b4ae');
    solid.prism(grow(p,.45),H-B,H+.2,b.band,null);
    solid.prism(grow(p,.4),H-B-.15,H-B,b.accent,null);
    solid.prism(grow(p,.45),0,.5,'#6f6873',null);
    exclude.push(grow(p,3));
    const walls=edges(out).filter(e=>e.l>6).sort((x,y)=>nearRoad(x.m).d-x.l*.6-(nearRoad(y.m).d-y.l*.6));
    walls.slice(0,3).forEach((e,i)=>{
      const u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l],at=(s,o)=>[e.a[0]+u[0]*s+e.n[0]*o,e.a[1]+u[1]*s+e.n[1]*o];
      if(i===0){ // witryna i wejście
        const w=Math.min(e.l*.7,22),s0=(e.l-w)/2,A=at(s0,.75),B=at(s0+w,.75);
        glow.quad([A[0],.3,A[1]],[B[0],.3,B[1]],[B[0],2.4,B[1]],[A[0],2.4,A[1]],'#9fdcef');
        for(let s=s0;s<=s0+w+.01;s+=w/7){const q=at(s,.8);solid.box(q[0],q[1],u,.12,.12,.3,2.4,'#39323f')}
        const c=at(e.l/2,1.2);solid.box(c[0],c[1],u,Math.min(w,6),1.4,2.5,2.68,b.band);
      }
      const q=at(e.l/2,.62),w=Math.min(e.l*.55,small?4:8);
      sign(group,q[0],H-B/2+.05,q[1],e.n,w,Math.min(w/4,small?.85:1.5),textTex(b.name,b.bg,b.fg));
    });
    const o=obb(p);
    for(let i=0;i<3;i++){const t=(i-1)*o.len*.22;solid.box(o.c[0]+o.u[0]*t,o.c[1]+o.u[1]*t,o.u,2.6,1.8,H,H+1,'#d9d5d0')}
    // pylon z nazwą przy ulicy
    const road=nearRoad(o.c);
    if(!small&&road.d<60&&road.d>10){
      const dir=[(o.c[0]-road.q[0])/road.d,(o.c[1]-road.q[1])/road.d],x=road.q[0]+dir[0]*6+road.u[0]*16,z=road.q[1]+dir[1]*6+road.u[1]*16;
      if(!houseAt([x,z])&&pushOff([x,z],streets,1.6)?.[0]===x){
        solid.box(x,z,road.u,.3,.3,0,4,'#8d8794');solid.box(x,z,road.u,.35,2.8,3.8,5,b.band);
        for(const s of [1,-1])sign(group,x+road.u[0]*.2*s,4.4,z+road.u[1]*.2*s,[road.u[0]*s,road.u[1]*s],2.6,.9,textTex(b.name,b.bg,b.fg));
      }
    }
  }
  /* stacja paliw: wiata na słupach, dystrybutory, pylon; pawilon zostaje osobnym budynkiem */
  function fuelStation(p,ring,b){
    const spot=stationSpot(p,streets,h=>houseAt(h));
    if(!spot)return; // brak miejsca obok drogi: lepiej bez wiaty niż wiata na jezdni
    const {c,u,n}=spot;
    const at=(s,t)=>[c[0]+u[0]*s+n[0]*t,c[1]+u[1]*s+n[1]*t],box=(s,t,len,wid,y0,y1,col)=>{const q=at(s,t);solid.box(q[0],q[1],u,len,wid,y0,y1,col)};
    exclude.push([at(-12,-8),at(12,-8),at(12,8),at(-12,8)]);
    box(0,0,22,13,.02,.09,'#8b8b8e'); // płyta postojowa
    for(const s of [-7,7])for(const t of [-3.2,3.2])box(s,t,.4,.4,0,4.7,'#d6d6d8');
    box(0,0,17,9.6,4.7,4.85,'#f1f1ee');box(0,0,17.3,9.9,4.85,5.6,b.band);box(0,0,17.4,10,4.95,5.1,b.accent);
    for(const s of [-4.5,0,4.5]){
      box(s,0,2.6,1.1,.09,.28,'#c9c7c2');
      box(s,0,.95,.55,.28,1.75,'#e9e9e6');box(s,0,1,.6,1.45,1.75,b.band);box(s,0,.6,.62,1.05,1.35,'#20242c');
      for(const e of [-1.35,1.35])box(s+e,0,.18,.18,.28,1,'#e0b400'); // słupki ochronne
    }
    for(const t of [-1,1]){const q=at(0,t*5.02);sign(group,q[0],5.22,q[1],[n[0]*t,n[1]*t],5,.72,textTex(b.name,b.bg,b.fg))}
    const q=at(12.5,-5);
    solid.box(q[0],q[1],u,.5,2.4,0,6,'#3a3a40');solid.box(q[0],q[1],u,.6,2.7,4.6,6.2,b.band);
    for(const s of [-1,1]){
      const dir=[u[0]*s,u[1]*s],x=q[0]+dir[0]*.33,z=q[1]+dir[1]*.33;
      sign(group,x,5.4,z,dir,2.5,.9,textTex(b.name,b.bg,b.fg));
      ['PB 95','ON','LPG'].forEach((f,i)=>sign(group,x,3.9-i*.8,z,dir,2,.62,textTex(f,'#17171c','#f4f4f0')));
    }
    if(ring&&!houses.some(h=>inside(h.c[0],h.c[1],ring))){ // brak pawilonu w danych
      const k=at(0,11),w=[[-6,-3],[6,-3],[6,3],[-6,3]].map(([s,t])=>[k[0]+u[0]*s+n[0]*t,k[1]+u[1]*s+n[1]*t]);
      store(w,3.4,b);
    }
  }
  /* lokal w bloku lub kamienicy: tylko witryna z szyldem na właściwej ścianie */
  function front(pt,house,b){
    const list=edges(house.p).filter(e=>e.l>3);if(!list.length)return;
    list.sort((x,y)=>segDist(pt,x.a,x.b).d-segDist(pt,y.a,y.b).d);
    const e=list[0],u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l],w=Math.min(e.l-.4,6);
    const s=clamp((pt[0]-e.a[0])*u[0]+(pt[1]-e.a[1])*u[1],w/2,e.l-w/2);
    const x=e.a[0]+u[0]*s,z=e.a[1]+u[1]*s,at=(o,t=0)=>[x+e.n[0]*o+u[0]*t,z+e.n[1]*o+u[1]*t];
    let q=at(.22);solid.box(q[0],q[1],u,w,.4,0,3.4,b.wall);
    const A=at(.45,-w/2+.5),B=at(.45,w/2-.5);
    glow.quad([A[0],.3,A[1]],[B[0],.3,B[1]],[B[0],2.35,B[1]],[A[0],2.35,A[1]],'#bfeee0');
    for(let i=0;i<=4;i++){const m=at(.48,-w/2+.5+i*(w-1)/4);solid.box(m[0],m[1],u,.12,.1,.3,2.35,'#39323f')}
    q=at(.6);solid.box(q[0],q[1],u,w,.6,2.45,2.62,b.band);
    q=at(.5);sign(group,q[0],3,q[1],e.n,w*.85,.7,textTex(b.name,b.bg,b.fg));
  }

  /* kościół: ceglane mury, dach dwuspadowy, wieża z hełmem i krzyżem */
  function gable(o,y0,rise,over,color,wall){
    const u=o.u,v=[-u[1],u[0]],L=o.len/2+over,W=o.wid/2+over,P=(s,t,y)=>[o.c[0]+u[0]*s+v[0]*t,y,o.c[1]+u[1]*s+v[1]*t];
    for(const t of [-W,W])solid.quad(P(-L,t,y0),P(L,t,y0),P(L,0,y0+rise),P(-L,0,y0+rise),color);
    for(const s of [-o.len/2,o.len/2])solid.tri(P(s,-o.wid/2,y0),P(s,o.wid/2,y0),P(s,0,y0+rise*(o.wid/2)/W),wall);
  }
  function church(p,h){
    const o=obb(p);if(!o||o.size<60)return;
    const H=clamp(Math.max(h+.8,o.wid*.6),8,14),brick='#a9473a',roof='#7c3438',copper='#5fa290',stone='#e8cdb4';
    exclude.push(grow(p,3));
    solid.prism(grow(p,.3),0,H,brick,'#8f4a42');
    const rise=Math.min(10,o.wid*.6);
    gable(o,H,rise,.7,roof,brick);
    solid.prism(grow(p,.55),H-.45,H,stone,null);
    solid.prism(grow(p,.55),0,.9,'#8d7068',null);
    for(const s of [-1,1]){ // sterczyny na szczytach
      const x=o.c[0]+o.u[0]*s*o.len/2,z=o.c[1]+o.u[1]*s*o.len/2;
      solid.box(x,z,o.u,.5,.5,H+rise-.4,H+rise+1.6,stone);
    }
    for(const e of edges(grow(p,.36))){ // okna łukowe
      for(let s=1;s<e.l;s+=4.2){ // przypory
        const u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l],x=e.a[0]+u[0]*s+e.n[0]*.45,z=e.a[1]+u[1]*s+e.n[1]*.45;
        solid.box(x,z,u,.75,.9,0,H*.72,'#96402f');solid.box(x-e.n[0]*.2,z-e.n[1]*.2,u,.6,.5,H*.72,H*.88,stone);
      }
      for(let s=2.5;s<e.l-2;s+=4.2){
        const u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l],A=[e.a[0]+u[0]*s+e.n[0]*.05,e.a[1]+u[1]*s+e.n[1]*.05],B=[A[0]+u[0]*1.3,A[1]+u[1]*1.3],M=[(A[0]+B[0])/2,(A[1]+B[1])/2];
        const col=hash(A[0],A[1])<.5?'#ffcf7a':'#ff8fc4';
        glow.quad([A[0],2.2,A[1]],[B[0],2.2,B[1]],[B[0],H*.62,B[1]],[A[0],H*.62,A[1]],col);
        glow.tri([A[0],H*.62,A[1]],[B[0],H*.62,B[1]],[M[0],H*.62+1.1,M[1]],col);
      }
    }
    const side=Math.min(7,Math.max(4,o.wid*.42)),ends=[1,-1].map(s=>[o.c[0]+o.u[0]*s*(o.len/2-side/2+.6),o.c[1]+o.u[1]*s*(o.len/2-side/2+.6)]);
    const t=nearRoad(ends[0]).d<nearRoad(ends[1]).d?ends[0]:ends[1],TH=H+13;
    solid.box(t[0],t[1],o.u,side,side,0,TH,'#b25040');
    for(const y of [TH*.45,TH*.7,TH-.6])solid.box(t[0],t[1],o.u,side+.6,side+.6,y,y+.45,stone);
    const corner=(a,b,k)=>[t[0]+o.u[0]*a*k-o.u[1]*b*k,t[1]+o.u[1]*a*k+o.u[0]*b*k];
    const spire=(x,z,r,y0,len)=>{const q=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>[x+o.u[0]*a-o.u[1]*b,z+o.u[1]*a+o.u[0]*b]);for(let i=0;i<4;i++){const A=q[i],B=q[(i+1)%4];solid.tri([A[0],y0,A[1]],[B[0],y0,B[1]],[x,y0+len,z],copper)}};
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const [x,z]=corner(a,b,side/2);solid.box(x,z,o.u,1,1,TH-1,TH+2,'#b25040');spire(x,z,.65,TH+2,3.2)}
    for(const [a,b,dx,dz] of [[1,0,.18,1.5],[-1,0,.18,1.5],[0,1,1.5,.18],[0,-1,1.5,.18]]){const [x,z]=corner(a,b,side/2+.06);glow.box(x,z,o.u,dx,dz,TH-4.2,TH-1.6,'#ffd9a0')}
    spire(t[0],t[1],side/2+.15,TH,4.5);
    solid.box(t[0],t[1],o.u,side*.36,side*.36,TH+2.5,TH+6,copper);
    spire(t[0],t[1],side*.28,TH+6,8);
    const top=TH+13.6;
    solid.box(t[0],t[1],o.u,.28,.28,top,top+3.2,'#ffd469');solid.box(t[0],t[1],o.u,.28,1.7,top+2,top+2.3,'#ffd469');
  }

  // dach czterospadowy
  function hip(o,y0,rise,over,color){
    const u=o.u,v=[-u[1],u[0]],L=o.len/2+over,W=o.wid/2+over,R=Math.max(0,o.len/2-o.wid/2),P=(s,t,y)=>[o.c[0]+u[0]*s+v[0]*t,y,o.c[1]+u[1]*s+v[1]*t];
    for(const t of [-W,W])solid.quad(P(-L,t,y0),P(L,t,y0),P(R,0,y0+rise),P(-R,0,y0+rise),color);
    const side=new THREE.Color(color).multiplyScalar(.85).getStyle();
    for(const k of [-1,1])solid.tri(P(k*L,-W,y0),P(k*L,W,y0),P(k*R,0,y0+rise),side);
  }
  /* szpital i przychodnia: białe mury, czerwony krzyż, szyld */
  const extra=[]; // ściany rysowane osobno (elewacje z teksturą)
  function cross(x,z,u,y,s){solid.box(x,z,u,s,s*.32,y,y+.35,'#e3202c');solid.box(x,z,u,s*.32,s,y,y+.36,'#e3202c')}
  function hospital(house,name){
    used.add(house);exclude.push(grow(house.p,3));
    const H=Math.max(7,house.h+.7);extra.push({h:house,style:'szpital',H});
    solid.prism(grow(house.p,.35),H-.5,H+.25,'#d8303a',null);
    const o=house.o;if(!o)return;
    solid.box(o.c[0],o.c[1],o.u,6,6,H,H+.25,'#ffffff');cross(o.c[0],o.c[1],o.u,H+.25,4.6);
    const e=edges(grow(house.p,.4)).filter(q=>q.l>6).sort((a,b)=>nearRoad(a.m).d-a.l*.5-(nearRoad(b.m).d-b.l*.5))[0];
    if(e)sign(group,e.m[0]+e.n[0]*.25,H-1.4,e.m[1]+e.n[1]*.25,e.n,Math.min(9,e.l*.7),1.5,textTex('✚ '+name,'#ffffff','#d0121c'));
  }

  /* boisko */
  function pitch(p,tags){
    const o=obb(p);if(!o||o.size<120)return;
    const sport=tags.sport||'',hard=/basket|tennis|volley|multi/.test(sport);
    const base=sport.includes('tennis')?'#3f7fc4':hard?'#e0704a':'#2fa46b';
    exclude.push(grow(p,1.5));
    solid.prism(p,0,.12,base,base);
    const u=o.u,v=[-u[1],u[0]],L=o.len*.92,W=o.wid*.9;
    const at=(s,t)=>[o.c[0]+u[0]*s+v[0]*t,o.c[1]+u[1]*s+v[1]*t];
    if(!hard)for(let i=0;i<8;i+=2){const q=at(-L/2+(i+.5)*L/8,0);solid.box(q[0],q[1],u,L/8,W,.1,.135,'#38b877')}
    const line=(s,t,len,wid)=>{const q=at(s,t);solid.box(q[0],q[1],u,len,wid,.1,.17,'#fff6ee')};
    line(0,-W/2,L,.3);line(0,W/2,L,.3);line(-L/2,0,.3,W);line(L/2,0,.3,W);line(0,0,.3,W);
    const r=Math.min(W*.18,9);
    for(let i=0;i<20;i++){const a=i/20*Math.PI*2,q=at(Math.cos(a)*r,Math.sin(a)*r);solid.box(q[0],q[1],[-Math.sin(a)*u[0]+Math.cos(a)*v[0],-Math.sin(a)*u[1]+Math.cos(a)*v[1]],r*.33,.3,.1,.17,'#fff6ee')}
    for(const s of [-1,1]){
      const bw=Math.min(W*.55,20),bl=Math.min(L*.13,12);
      line(s*(L/2-bl),0,.3,bw);line(s*(L/2-bl/2),-bw/2,bl,.3);line(s*(L/2-bl/2),bw/2,bl,.3);
      if(hard){const q=at(s*(L/2),0);solid.box(q[0],q[1],u,.2,.2,0,3.2,'#d8d4e0');solid.box(q[0]-u[0]*s*.4,q[1]-u[1]*s*.4,u,.12,1.6,2.8,3.8,'#ffffff');continue}
      const gw=Math.min(7.3,W*.3),gh=Math.min(2.4,gw*.34);
      for(const t of [-gw/2,gw/2]){const q=at(s*L/2,t);solid.box(q[0],q[1],u,.18,.18,0,gh,'#ffffff')}
      const q=at(s*L/2,0);solid.box(q[0],q[1],u,.18,gw,gh-.18,gh,'#ffffff');
    }
  }

  /* parking: asfalt, miejsca, zaparkowane auta, znak P */
  function parking(p,tags){
    if(tags.parking==='underground')return;
    const o=obb(p);if(!o||o.size<60)return;
    exclude.push(grow(p,.5));
    solid.prism(p,0,.1,'#5a5370','#5a5370');
    const u=o.u,v=[-u[1],u[0]],colors=['#ff6fae','#35c6cf','#f3eee4','#2b2740','#ffb259','#8b7fd8','#d94b5b'];
    let cars=0;
    for(let t=-o.wid/2+2.8,row=0;t<o.wid/2-2;t+=row++%2?11:5.6){
      for(let s=-o.len/2+1.6;s<o.len/2-1.4;s+=2.7){
        const x=o.c[0]+u[0]*s+v[0]*t,z=o.c[1]+u[1]*s+v[1]*t;if(!inside(x,z,p))continue;
        solid.box(x+u[0]*1.35,z+u[1]*1.35,v,4.8,.12,.08,.13,'#e9e4f2');
        const r=hash(Math.round(x*3),Math.round(z*3));
        if(r<.38&&cars<60&&pushOff([x,z],streets,1.6)?.every((v,i)=>v===[x,z][i])){
          cars++;const c=colors[Math.floor(r*97)%colors.length];
          solid.box(x,z,v,4.2,1.85,.35,1,c);solid.box(x,z,v,2.2,1.7,1,1.55,'#2a3550');solid.box(x,z,v,1.6,1.72,1.55,1.64,c);
          for(const a of [-1.3,1.3])solid.box(x+v[0]*a,z+v[1]*a,v,.7,1.95,.02,.55,'#17141f');
        }
      }
    }
    const road=nearRoad(o.c);let best=p[0],bd=1e9;
    for(const q of p){const d=nearRoad(q).d;if(d<bd){bd=d;best=q}}
    solid.box(best[0],best[1],road.u,.12,.12,0,2.4,'#d8d4e0');
    for(const s of [1,-1])sign(group,best[0]+road.u[0]*.1*s,2.85,best[1]+road.u[1]*.1*s,[road.u[0]*s,road.u[1]*s],.95,.95,textTex('P','#1560d4','#ffffff'));
  }

  function signalPole(p,u){
    const [x,z]=p;
    solid.box(x,z,u,.22,.22,0,4.2,'#3b3550');solid.box(x,z,u,.5,.55,3.2,4.7,'#17141f');
    const lit=Math.floor(hash(x,z)*3);
    ['#ff3b4f','#ffc233','#3dff9a'].forEach((c,i)=>glow.box(x-u[0]*.27,z-u[1]*.27,u,.06,.32,4.25-i*.45,4.57-i*.45,i===lit?c:'#3a3244')); // lampy od strony nadjeżdżających
  }
  function busStop(p){
    const road=nearRoad(p),u=road.u,d=road.d||1;
    let n=[(p[0]-road.q[0])/d,(p[1]-road.q[1])/d];if(road.d<.5)n=[-u[1],u[0]];
    const x=road.q[0]+n[0]*Math.max(5.5,road.d),z=road.q[1]+n[1]*Math.max(5.5,road.d);
    for(const s of [-1.9,1.9])solid.box(x+u[0]*s+n[0]*.6,z+u[1]*s+n[1]*.6,u,.14,.14,0,2.6,'#2b2740');
    solid.box(x+n[0]*.6,z+n[1]*.6,u,3.9,.12,.5,2.2,'#7fd8e6');
    solid.box(x,z,u,4.3,1.7,2.6,2.78,'#ff5fa2');
    solid.box(x+u[0]*2.7,z+u[1]*2.7,u,.14,.14,0,3.2,'#d8d4e0');
    for(const s of [1,-1])sign(group,x+u[0]*(2.7+.09*s),3.5,z+u[1]*(2.7+.09*s),[u[0]*s,u[1]*s],1.1,.9,textTex('BUS','#1560d4','#ffffff'));
  }

  /* dane z OpenStreetMap */
  const shops=[],lamps=[],signalNodes=[],osmTrees=[];
  const insideRing=ring=>houses.filter(h=>!used.has(h)&&inside(h.c[0],h.c[1],ring)).sort((a,b)=>b.a-a.a);
  const medical=t=>/^(hospital|clinic)$/.test(t.amenity)||t.building==='hospital';
  const medName=t=>t.amenity==='clinic'?'PRZYCHODNIA':'SZPITAL';
  for(const e of list){
    const tags=e.tags||{};
    if(++step%15===0)yield;
    if(e.type==='node'){
      const p=XZ(e.lon,e.lat);if(Math.hypot(...p)>(medical(tags)||tags.amenity==='place_of_worship'?600:420))continue;
      if(medical(tags)){const h=houseAt(p);if(h&&!used.has(h))hospital(h,medName(tags));continue}
      if(tags.highway==='traffic_signals')signalNodes.push({p,direction:tags['traffic_signals:direction']||tags.direction});
      else if(tags.highway==='bus_stop')busStop(p);
      else if(tags.highway==='street_lamp')lamps.push(p);
      else if(tags.natural==='tree')osmTrees.push({x:p[0],z:p[1],needle:tags.leaf_type==='needleleaved'});
      else if(tags.shop||/pharmacy|fuel/.test(tags.amenity))shops.push({p,tags});
      else if(tags.amenity==='place_of_worship'){const h=houseAt(p);if(h&&!used.has(h)){used.add(h);church(h.p,h.h)}}
      continue;
    }
    if(tags.natural==='tree_row'){
      const row=(e.geometry||[]).map(q=>XZ(q.lon,q.lat));
      for(let i=1;i<row.length;i++){const a=row[i-1],b=row[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let d=0;d<l;d+=8)osmTrees.push({x:a[0]+(b[0]-a[0])*d/l,z:a[1]+(b[1]-a[1])*d/l})}
      continue;
    }
    const ring=osmRing(e);if(!ring)continue;
    const worship=tags.amenity==='place_of_worship'||/^(church|chapel)$/.test(tags.building);
    if(Math.hypot(...centroid(ring))>(worship||medical(tags)?600:420))continue;
    if(medical(tags)){ // obrys budynku albo całego terenu szpitala
      const found=tags.building?[houseAt(centroid(ring))].filter(Boolean):insideRing(ring).filter(h=>h.a>120).slice(0,6);
      found.forEach((h,i)=>{if(!used.has(h)){hospital(h,medName(tags));if(i)used.add(h)}});continue;
    }
    if(worship&&!tags.building){const h=insideRing(ring)[0];if(h&&h.a>150){used.add(h);church(h.p,h.h)}continue}
    if(tags.leisure==='pitch')pitch(ring,tags);
    else if(tags.amenity==='parking')parking(ring,tags);
    else if(tags.amenity==='place_of_worship'&&tags.building||/^(church|chapel)$/.test(tags.building)){
      const c=centroid(ring),h=houseAt(c);if(h&&used.has(h))continue;if(h)used.add(h);church(ring,h?h.h:9);
    }else if(tags.shop||/pharmacy|fuel/.test(tags.amenity))shops.push({p:centroid(ring),ring,tags});
  }
  // markety najpierw, żeby budynek przejęła duża sieć
  shops.sort((a,b)=>(b.tags.shop==='supermarket')-(a.tags.shop==='supermarket'));
  for(const s of shops){
    const b=brandOf(s.tags);if(!b)continue;
    if(s.tags.amenity==='fuel'){fuelStation(s.p,s.ring,b);continue}
    const house=houseAt(s.p),ring=s.ring||house?.p;
    if(b.generic){ // zwykły sklepik: budynek zostaje sobą, dochodzi witryna z szyldem
      if(house)front(s.p,house,b);
      else{
        const road=nearRoad(s.p),u=road.u,v=[-u[1],u[0]],spot=pushOff(s.p,streets,5);if(!spot)continue;const [x,z]=spot;
        const p=[[-4,-3],[4,-3],[4,3],[-4,3]].map(([a,c])=>[x+u[0]*a+v[0]*c,z+u[1]*a+v[1]*c]);
        const h={p,c:s.p,h:3.4,a:48,type:'house',o:obb(p)};houses.push(h);front(s.p,h,b);
      }
      continue;
    }
    if(!ring){ // brak budynku w danych: mały pawilon
      const road=nearRoad(s.p),u=road.u,v=[-u[1],u[0]],spot=pushOff(s.p,streets,5);if(!spot)continue;const [x,z]=spot;
      store([[-4,-3],[4,-3],[4,3],[-4,3]].map(([a,c])=>[x+u[0]*a+v[0]*c,z+u[1]*a+v[1]*c]),3,b);continue;
    }
    const size=Math.abs(area(ring)),big=size<700||(s.tags.shop==='supermarket'&&size<9000);
    if(big&&!used.has(house||ring)&&(!house||house.h<11)){used.add(house||ring);store(ring,house?house.h:4.5,b)}
    else if(house)front(s.p,house,b);
  }

  /* kościoły oznaczone tylko w danych mapy */
  for(const h of houses)if(!used.has(h)&&/^(church|chapel|cathedral)$/.test(h.type)){used.add(h);church(h.p,h.h)}

  /* budynki: elewacja i dach zależnie od rodzaju */
  const walls=new Map();
  function addWalls(h,style,H,v){
    if(h.colour&&!h.brick)v='w';
    const tint=new THREE.Color(v==='w'?h.colour:'#ffffff');
    const key=style+v;if(!walls.has(key))walls.set(key,{style,v,p:[],c:[],uv:[]});
    const w=walls.get(key),f=facade(style,v),ring=orient(h.p);let run=0;
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.2)continue;
      const k=.74+.3*Math.abs(((b[1]-a[1])*SUN.x-(b[0]-a[0])*SUN.z)/l);
      // całe przęsła na ścianę, żeby okna nie były ucięte
      const bays=Math.max(1,Math.round(l/(f.bay/4)))/4,u0=(run%4)/4,u1=u0+bays,v1=H/f.floor;run++;
      for(const [p,y,uu,vv] of [[a,0,u0,0],[b,0,u1,0],[b,H,u1,v1],[a,0,u0,0],[b,H,u1,v1],[a,H,u0,v1]]){w.p.push(p[0],y,p[1]);w.uv.push(uu,vv);const g=k*(y?1.05:.7);w.c.push(tint.r*g,tint.g*g,tint.b*g)}
    }
  }
  const near=houses.filter(h=>Math.hypot(...h.c)<=520).sort((a,b)=>Math.hypot(...a.c)-Math.hypot(...b.c)).slice(0,900);
  const shade=new Mesher(false);
  const kinds={};
  for(const h of near){
    if(used.has(h))continue;
    if(++step%6===0)yield;
    const seedA=Math.round(h.c[0]/3),seedB=Math.round(h.c[1]/3),r=hash(seedA,seedB);
    const style=styleOf(h);kinds[style]=(kinds[style]||0)+1;
    if(style==='garaz'){solid.prism(grow(h.p,.15),0,h.h+.7,['#b9a9a2','#a49bb0','#c2b49a'][r*3|0],'#6d6478');continue}
    for(const e of edges(h.p)){const d=2;shade.quad([e.a[0],.045,e.a[1]],[e.b[0],.045,e.b[1]],[e.b[0]+e.n[0]*d,.045,e.b[1]+e.n[1]*d],[e.a[0]+e.n[0]*d,.045,e.a[1]+e.n[1]*d],'#150c28')}
    const S=STYLES[style],v=Math.floor(r*997)%S.walls.length,H=h.h+.7,roof=h.roofColour||S.roofs[Math.floor(r*613)%S.roofs.length];
    addWalls(h,style,H,v);
    // strop zamyka bryłę
    const ring=orient(h.p);
    for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(ring.map(q=>new THREE.Vector2(q[0],q[1])),[]))solid.tri([ring[i][0],H,ring[i][1]],[ring[k][0],H,ring[k][1]],[ring[j][0],H,ring[j][1]],'#6d6478');
    if(Math.hypot(...h.c)<240&&/familok|cegla|kamienica|blok|domek/.test(style)){
      solid.prism(grow(h.p,.12),0,.55,'#6e6862',null); // cokół
      if(style!=='domek')solid.prism(grow(h.p,.32),H-.28,H-.02,'#cfc6b8',null); // gzyms
      if(style==='blok'||style==='kamienica'){
        const e=edges(h.p).filter(q=>q.l>9).sort((a,b)=>nearRoad(a.m).d-nearRoad(b.m).d)[0];
        if(e){
          const u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l];
          for(let y=3.1;y<H-1.6;y+=style==='blok'?2.9:3.5)for(let s=2.6;s<e.l-2;s+=6.4){
            const x=e.a[0]+u[0]*s+e.n[0]*.55,z=e.a[1]+u[1]*s+e.n[1]*.55;
            solid.box(x,z,u,2.2,1.1,y-.14,y,'#b9b3aa');solid.box(x+e.n[0]*.5,z+e.n[1]*.5,u,2.2,.07,y+.85,y+.95,'#3d4046');
            for(const k of [-1.05,0,1.05])solid.box(x+e.n[0]*.5+u[0]*k,z+e.n[1]*.5+u[1]*k,u,.07,.07,y,y+.9,'#3d4046');
          }
        }
      }
    }
    const o=h.o;if(!o)continue;
    // „kostka”: kwadratowy dom z płaskim dachem, częsty w polskich miastach
    const cube=style==='domek'&&o.len/o.wid<1.25&&h.a>=70&&!h.tags?.['roof:shape']&&hash(seedB,seedA)<.2;
    if(cube){solid.prism(grow(h.p,.3),H-.05,H+.25,'#4f4d4b');solid.box(o.c[0]+o.u[0]*o.len*.2,o.c[1]+o.u[1]*o.len*.2,o.u,.7,.7,H,H+1.1,'#8a3b30')}
    if(!cube&&/familok|cegla|domek|kamienica/.test(style)&&h.tags?.['roof:shape']!=='flat'&&h.a/o.size>=.68&&o.wid<=18&&h.a<=1100){
      const rise=clamp(o.wid*(/familok|cegla/.test(style)?(H<7.5?.48:.34):.38),1.5,5.5);
      // część śląskich domów ma ciemne, drewniane szczyty
      const hipped=style==='domek'&&(h.tags?.['roof:shape']==='hipped'||o.len/o.wid<1.35);
      if(hipped)hip(o,H,rise,.45,roof);else gable(o,H,rise,.45,roof,style==='familok'&&r<.45?'#4a3230':h.colour||S.walls[v]);
      const n=/familok|cegla/.test(style)?Math.max(2,Math.floor(o.len/9)):1;
      for(let i=0;i<n;i++){const t=n===1?o.len*.22:-o.len/2+o.len*(i+.5)/n;solid.box(o.c[0]+o.u[0]*t,o.c[1]+o.u[1]*t,o.u,.8,.6,H+.3,H+rise+.8,'#8a3b30')}
    }else if(style==='blok'){ // nadbudówki klatek na dachu
      for(let s=-o.len/2+7;s<o.len/2-3;s+=16)solid.box(o.c[0]+o.u[0]*s,o.c[1]+o.u[1]*s,o.u,3.2,2.4,H,H+1.7,'#a9a6a2');
      solid.prism(grow(h.p,.2),H-.1,H+.3,'#8d8a86',null);
    }
    if(/familok|cegla|domek/.test(style)){ // drzwi od strony ulicy
      const e=edges(grow(h.p,.25)).filter(q=>q.l>3).sort((a,b)=>nearRoad(a.m).d-nearRoad(b.m).d)[0];
      if(e){const u=[(e.b[0]-e.a[0])/e.l,(e.b[1]-e.a[1])/e.l];solid.box(e.m[0]+e.n[0]*.08,e.m[1]+e.n[1]*.08,u,1.5,.12,0,2.5,style==='cegla'?'#c8262c':'#e9d8c0');solid.box(e.m[0]+e.n[0]*.14,e.m[1]+e.n[1]*.14,u,1.05,.12,0,2.2,'#5a3a34');solid.box(e.m[0]+e.n[0]*.55,e.m[1]+e.n[1]*.55,u,1.9,1,2.6,2.75,'#8f4438')}
    }
  }
  for(const x of extra)addWalls(x.h,x.style,x.H,0),solid.prism(x.h.p,x.H-.02,x.H,'#b9b4bf','#b9b4bf');

  /* jezdnie i chodniki */
  const walk=new Mesher(false),asphalt=new Mesher(false),paint=new Mesher(false),roadList=[],driveWays=[];
  for(const e of elements){
    const t=e.tags||{};
    if(e.type!=='way'||!t.highway||!e.geometry||t.area==='yes'||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no'))continue;
    const pts=e.geometry.map(q=>XZ(q.lon,q.lat));
    if(!pts.some(p=>Math.hypot(...p)<520))continue;
    if(++step%12===0)yield;
    const s=roadSpec(t);
    if(!s.walk&&!s.service)driveWays.push({pts,w:s.w,oneway:s.oneway,reversed:t.oneway==='-1',roundabout:t.junction==='roundabout'});
    if(s.walk){for(let i=1;i<pts.length;i++)strip(walk,pts[i-1],pts[i],0,s.w,.03,'#b4b0aa',.4);continue}
    const half=s.w/2,color=t.highway==='track'?'#8a7760':s.service?'#6b6b70':'#4e4f55';
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];
      for(const [on,dir] of [[s.right,1],[s.left,-1]])if(on){
        strip(walk,a,b,dir*(half+1.2),1.9,.03,'#bab6b0',.3);
        strip(walk,a,b,dir*(half+.2),.34,.04,'#e8e6e1',.2); // krawężnik
        strip(walk,a,b,dir*(half+.02),.07,.045,'#26272b',.2); // cień krawężnika
      }
      strip(asphalt,a,b,0,s.w,.055,color);
      disc(asphalt,b,half,.055,color);
      if(s.main)for(const d of [1,-1])strip(asphalt,a,b,d*(half-.14),.28,.058,'#35363b'); // rynsztok
      roadList.push({a,b,w:s.w,lanes:s.lanes,oneway:s.oneway,service:s.service});
    }
    disc(asphalt,pts[0],half,.055,color);
    if(!s.main||s.lanes<2)continue;
    const lw=s.w/s.lanes;
    for(const edge of [-1,1])marking(paint,pts,edge*(half-.25),0,0,.15);
    for(let i=1;i<s.lanes;i++){
      const off=-half+i*lw;
      if(!s.oneway&&s.lanes>=4&&i*2===s.lanes){marking(paint,pts,off-.16,0,0);marking(paint,pts,off+.16,0,0)}
      else if(!s.oneway&&t.overtaking==='no'){marking(paint,pts,off-.16,0,0);marking(paint,pts,off+.16,0,0)}
      else marking(paint,pts,off,3,s.oneway?6:4.5);
    }
  }

  /* sygnalizatory: przy prawej krawędzi, jeden na wlot */
  for(const s of placeSignals(signalNodes,driveWays))signalPole(s.p,s.u);

  /* rynsztok, przejścia, znaki, bariery, auta w zatokach */
  const plate=(x,z,u,tex,y,size)=>{ // tarcza od przodu, szary tył
    sign(group,x-u[0]*.04,y,z-u[1]*.04,[-u[0],-u[1]],size,size,tex);
    sign(group,x+u[0]*.04,y,z+u[1]*.04,[u[0],u[1]],size,size,backTex());
    solid.box(x,z,u,.08,.08,0,y-size/2,'#8d9298');
  };
  const parked=[],signs=[],signAt=(p,u,half,tex,kind,gap,size)=>{
    const r=[-u[1],u[0]],q=[p[0]+r[0]*(half+1),p[1]+r[1]*(half+1)];
    if(Math.hypot(...q)>330||signs.some(o=>o.kind===kind&&Math.hypot(o.p[0]-q[0],o.p[1]-q[1])<gap)||houseAt(q)||pushOff(q,streets,.5)?.[0]!==q[0])return;
    signs.push({p:q,kind});plate(q[0],q[1],u,tex,2.5,size);
  };
  for(const e of elements){
    const t=e.tags||{};
    if(e.type==='node'&&t.highway==='crossing'&&t.crossing!=='unmarked'){
      const p=XZ(e.lon,e.lat);if(Math.hypot(...p)>380)continue;
      const road=roadList.find(q=>!q.service&&segDist(p,q.a,q.b).d<1.5);if(!road)continue;
      const u=segDist(p,road.a,road.b).u,r=[-u[1],u[0]];
      for(let k=-road.w/2+.5;k<road.w/2-.3;k+=1){const c=[p[0]+r[0]*k,p[1]+r[1]*k];strip(paint,[c[0]-u[0]*1.6,c[1]-u[1]*1.6],[c[0]+u[0]*1.6,c[1]+u[1]*1.6],0,.5,.1,'#eceae4')}
      for(const d of [1,-1]){const du=[u[0]*d,u[1]*d];signAt([p[0]-du[0]*2,p[1]-du[1]*2],du,road.w/2,crossingTex(),'x'+d,25,.75)}
    }
    if(e.type==='way'&&/^(guard_rail|fence)$/.test(t.barrier)&&e.geometry){
      const pts=e.geometry.map(q=>XZ(q.lon,q.lat)),rail=t.barrier==='guard_rail';
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5||Math.hypot(...a)>300)continue;
        if(++step%30===0)yield;
        const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
        for(const y of rail?[.55]:[.5,1.05])solid.box(x,z,u,l,.08,y,y+(rail?.3:.06),rail?'#a7adb4':'#4a4c50');
        for(let d=0;d<=l;d+=rail?4:2.5)solid.box(a[0]+u[0]*d,a[1]+u[1]*d,u,.1,.1,0,rail?.85:1.15,'#6e737a');
      }
    }
    if(e.type!=='way'||!t.highway||!e.geometry)continue;
    const spec=roadSpec(t);if(spec.walk||spec.service)continue;
    const pts=e.geometry.map(q=>XZ(q.lon,q.lat));
    if(!pts.some(p=>Math.hypot(...p)<330))continue;
    const limit=parseInt(t.maxspeed,10);
    if(limit&&spec.main&&pts.length>1){const l=Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1])||1;signAt(pts[0],[(pts[1][0]-pts[0][0])/l,(pts[1][1]-pts[0][1])/l],spec.w/2,limitTex(limit),'v'+limit,200,.75)}
    // auta tylko tam, gdzie mapa mówi, że się parkuje przy jezdni
    const bay=side=>/^(lane|street_side|on_kerb|half_on_kerb|parallel)$/.test(t['parking:'+side]||t['parking:both']||t['parking:lane:'+side]||t['parking:lane:both']||'');
    for(const [side,dir] of [['right',1],['left',-1]])if(bay(side))for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l],r=[-u[1],u[0]];
      for(let d=6;d<l-6;d+=6.2){
        const x=a[0]+u[0]*d+r[0]*dir*(spec.w/2+1.1),z=a[1]+u[1]*d+r[1]*dir*(spec.w/2+1.1),h=hash(Math.round(x),Math.round(z));
        if(h<.5||Math.hypot(x,z)>260)continue;
        if(++step%10===0)yield;
        parked.push({p:[x,z],u:[u[0]*dir,u[1]*dir],color:h*97|0});
      }
    }
  }

  /* wiadukty kolejowe nad ulicami */
  for(const e of elements){
    const t=e.tags||{};if(e.type!=='way'||!t.railway||!t.bridge||!e.geometry)continue;
    const pts=e.geometry.map(q=>XZ(q.lon,q.lat));
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.5||Math.hypot(...a)>500)continue;
      const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      solid.box(x,z,u,l+.3,5,4.7,5.1,'#6b6470');
      for(const s of [-2.6,2.6]){
        solid.box(x-u[1]*s,z+u[0]*s,u,l+.3,.3,5.1,5.35,'#5f8a6c');solid.box(x-u[1]*s,z+u[0]*s,u,l+.3,.2,6.2,6.4,'#5f8a6c');
        for(let d=-l/2;d<=l/2;d+=2.2)solid.box(x+u[0]*d-u[1]*s,z+u[1]*d+u[0]*s,u,.2,.2,5.3,6.3,'#5f8a6c');
      }
    }
    for(const p of [pts[0],pts.at(-1)]){
      const q=pts[0]===p?pts[1]:pts.at(-2),l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;
      solid.box(p[0],p[1],[(q[0]-p[0])/l,(q[1]-p[1])/l],1.6,5.6,0,4.7,'#a89a94');
    }
  }

  /* ronda: zielona wyspa, bruk i tablice ze strzałkami */
  for(const e of elements){
    const t=e.tags||{};if(e.type!=='way'||t.junction!=='roundabout'||!e.geometry||e.geometry.length<8)continue;
    const pts=e.geometry.map(q=>XZ(q.lon,q.lat));
    if(Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])>1)continue;
    pts.pop();const c=centroid(pts);if(Math.hypot(...c)>480)continue;
    const r=pts.reduce((s,p)=>s+Math.hypot(p[0]-c[0],p[1]-c[1]),0)/pts.length-roadSpec(t).w/2;
    if(r<2.5||r>60)continue;
    const circle=rad=>Array.from({length:28},(_,i)=>[c[0]+Math.cos(i/28*Math.PI*2)*rad,c[1]+Math.sin(i/28*Math.PI*2)*rad]);
    solid.prism(circle(r),0,.14,'#b3a8ac','#b3a8ac');
    solid.prism(circle(Math.max(1,r-1.6)),.14,.45,'#8a7a80','#3f9a6c');
    for(let i=0;i<14;i++){const a=hash(i,c[0])*Math.PI*2,d=hash(c[1],i)*Math.max(0,r-3),s=.8+hash(i,i)*1.2;solid.box(c[0]+Math.cos(a)*d,c[1]+Math.sin(a)*d,[Math.cos(a),Math.sin(a)],s,s,.45,.45+s*.9,i%3?'#2f7d58':'#c9b44a')}
    for(const {p,u} of roundaboutEntries(e.geometry.map(q=>XZ(q.lon,q.lat)),driveWays.filter(w=>!w.roundabout),driveWays)){
      solid.box(p[0],p[1],u,.12,.12,0,2.5,'#9d99a8');
      sign(group,p[0]-u[0]*.08,2.9,p[1]-u[1]*.08,[-u[0],-u[1]],1.1,1.1,c12Tex());
    }
  }

  /* latarnie: z OpenStreetMap, a gdy ich tam brak, po jednej stronie ulicy */
  const halos=new Mesher(false),spots=[];
  if(lamps.length<6){
    const lit=roadList.filter(q=>!q.service);
    for(const q of lit){
      const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],len=Math.hypot(dx,dz);
      for(let t=Math.min(12,len/2);t<len;t+=40){const n=[-dz/(len||1),dx/(len||1)];spots.push({p:[q.a[0]+dx*t/len+n[0]*(q.w/2+2.4),q.a[1]+dz*t/len+n[1]*(q.w/2+2.4)],to:[-n[0],-n[1]]})}
    }
  }
  for(const p of lamps){const road=nearRoad(p),d=road.d||1;spots.push({p,to:[(road.q[0]-p[0])/d,(road.q[1]-p[1])/d]})}
  const onAsphalt=(p,m)=>roadList.length?roadList.some(q=>segDist(p,q.a,q.b).d<q.w/2+m):segs.some(q=>segDist(p,q.a,q.b).d<3+m);
  const placed=[];
  spots.sort((a,b)=>Math.hypot(...a.p)-Math.hypot(...b.p));
  for(const {p,to} of spots){
    if(++step%20===0)yield;
    if(placed.length>=160)break;
    if(Math.hypot(...p)>360||placed.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<22)||houseAt(p)||onAsphalt(p,.6))continue;
    placed.push(p);
    solid.box(p[0],p[1],to,.18,.18,0,3,'#6f7378');solid.box(p[0],p[1],to,.11,.11,3,7,'#7c8086');
    solid.box(p[0]+to[0]*.65,p[1]+to[1]*.65,to,1.3,.08,6.92,7,'#7c8086');
    const x=p[0]+to[0]*1.45,z=p[1]+to[1]*1.45;
    solid.box(x,z,to,.62,.3,6.9,7.06,'#565a60');glow.box(x,z,to,.45,.22,6.85,6.9,'#ffedc8');
    for(let i=0;i<14;i++){ // plama światła na jezdni
      const a=i/14*Math.PI*2,b=(i+1)/14*Math.PI*2;
      halos.tri([x,.12,z],[x+Math.cos(a)*3.6,.12,z+Math.sin(a)*3.6],[x+Math.cos(b)*3.6,.12,z+Math.sin(b)*3.6],'#ffc98a');
    }
  }

  /* drzewa: z OpenStreetMap oraz w parkach, lasach i na cmentarzach */
  const found=[...osmTrees];
  const GAP={wood:8,scrub:11,park:14,cemetery:13};
  for(const f of land){
    const gap=GAP[f.properties.class],g=f.geometry;if(!gap)continue;
    for(const r of g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(q=>q[0]):[]){
      const ring=r.map(q=>XZ(q[0],q[1])),X=ring.map(q=>q[0]),Z=ring.map(q=>q[1]);
      for(let x=Math.ceil(Math.max(-300,Math.min(...X))/gap)*gap;x<=Math.min(300,Math.max(...X));x+=gap)
        for(let z=Math.ceil(Math.max(-300,Math.min(...Z))/gap)*gap;z<=Math.min(300,Math.max(...Z));z+=gap){
          const q=[x+(hash(x,z)-.5)*gap*.8,z+(hash(z,x)-.5)*gap*.8];
          if(inside(q[0],q[1],ring))found.push({x:q[0],z:q[1],needle:f.properties.class!=='park'&&hash(x+1,z)<.4});
        }
    }
  }
  const treeList=[];
  for(const t of found.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))){
    if(treeList.length>=900)break;
    const q=[t.x,t.z];
    if(++step%25===0)yield;
    if(Math.hypot(...q)>420||onAsphalt(q,1.6)||houses.some(h=>Math.abs(h.c[0]-t.x)<40&&Math.abs(h.c[1]-t.z)<40&&inside(t.x,t.z,grow(h.p,1.5)))||exclude.some(r=>inside(t.x,t.z,r))||treeList.some(o=>Math.abs(o.x-t.x)<3&&Math.abs(o.z-t.z)<3))continue;
    treeList.push(t);
  }
  yield;
  const trees=makeTrees(treeList);group.add(trees.group);
  const stands=makeCars(Math.max(1,parked.length));stands.set(parked);stands.setNight(false);group.add(stands.group);
  for(const t of treeList)if(Math.hypot(t.x,t.z)<260)disc(shade,[t.x,t.z],1.7,.066,'#0c0c10');
  yield;

  const sheen=asphaltMaterial();
  const solidMesh=solid.mesh(),glowMesh=glow.mesh(),haloMesh=halos.mesh({transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending});
  group.add(solidMesh,glowMesh,haloMesh);
  const shadeMesh=shade.mesh({transparent:true,opacity:.26,depthWrite:false});group.add(shadeMesh);
  const flat=[walk,asphalt,paint].map((m,i)=>{const mesh=m.mesh({depthWrite:false});if(m===asphalt){mesh.material.dispose();mesh.material=sheen}mesh.renderOrder=i-3;group.add(mesh);return mesh});
  const textured=[],windowsLit=[];
  for(const w of walls.values()){
    const g=new THREE.BufferGeometry(),f=facade(w.style,w.v);
    g.setAttribute('position',new THREE.Float32BufferAttribute(w.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(w.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(w.c,3));
    const base=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:f.base,vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false}));
    const lit=new THREE.Mesh(g.clone(),new THREE.MeshBasicMaterial({map:f.lit,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    base.frustumCulled=lit.frustumCulled=false;group.add(base,lit);textured.push(base);windowsLit.push(lit);
  }
  const setLight=l=>{ // preset z atmosphere.js
    solidMesh.material.color.set(l.tint);shadeMesh.material.opacity=l.name==='night'?.2:.3;
    for(const m of trees.crowns)m.color.set(l.crown);
    for(const m of stands.paint)m.color.set(l.tint);
    for(const m of [...flat,...textured])if(m.material!==sheen)m.material.color.set(l.tint);
    sheen.uniforms.tint.value.set(l.tint);sheen.uniforms.sheen.value.fromArray(l.sheen);
    const dark=l.name==='night'||l.name==='tunnel';
    haloMesh.visible=dark;for(const m of windowsLit)m.visible=dark||l.name==='golden';
    glowMesh.material.color.set(dark||l.name==='golden'?'#ffffff':'#cfd8e0');
  };
  const setEye=(x,y,z)=>sheen.uniforms.eye.value.set(x,y,z);
  const setPhase=phase=>setLight({name:{day:'midday',dusk:'golden',night:'night'}[phase],...LIGHT[{day:'midday',dusk:'golden',night:'night'}[phase]]});
  const lngLat=r=>r.map(([x,z])=>[origin[0]+x/kx,origin[1]-z/ky]);
  const ll=p=>[origin[0]+p[0]/kx,origin[1]-p[1]/ky];
  return {group,setPhase,setLight,setEye,ways:driveWays,origin,complete,roads:roadList.map(s=>({a:ll(s.a),b:ll(s.b),w:s.w,lanes:s.lanes,oneway:s.oneway,service:s.service})),exclude:exclude.map(lngLat),stats:{kinds,shops:shops.length,lamps:placed.length,houses:houses.length,tris:(solid.p.length+glow.p.length)/9}};
}

export function disposeCity(city){
  city?.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
}
