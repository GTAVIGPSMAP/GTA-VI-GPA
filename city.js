// Szczegóły miasta w 3D: sklepy, kościoły, dachy, boiska, parkingi, latarnie, sygnalizacja, przystanki.
// Układ lokalny w metrach: x na wschód, z na południe, y w górę.
import * as THREE from 'three';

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
  if(tags.shop)return {name:(tags.name||'SKLEP').toUpperCase().slice(0,16),wall:'#f6d9d2',band:'#ff5fa2',accent:'#35c6cf',bg:'#2b1b4a',fg:'#7ff5ee'};
  return null;
}

export const overpassQuery=(lng,lat,r=650)=>{
  const a=`(around:${r},${lat},${lng})`;
  return `[out:json][timeout:25];(nwr${a}[shop~"^(supermarket|convenience|chemist|bakery|doityourself|butcher|greengrocer)$"];nwr${a}[amenity~"^(place_of_worship|parking|fuel|pharmacy)$"];way${a}[building~"^(church|chapel)$"];way${a}[leisure=pitch];node${a}[highway~"^(traffic_signals|bus_stop|street_lamp)$"];);out geom 1500;`;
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
// tablica na ścianie: n = kierunek na zewnątrz, napis czytelny od strony patrzącego
function sign(group,x,y,z,n,w,h,tex){
  const r=[n[1],-n[0]],hw=w/2,pts=[[x-r[0]*hw,y-h/2,z-r[1]*hw],[x+r[0]*hw,y-h/2,z+r[1]*hw],[x+r[0]*hw,y+h/2,z+r[1]*hw],[x-r[0]*hw,y+h/2,z-r[1]*hw]];
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.FrontSide,fog:false,toneMapped:false}));
  m.frustumCulled=false;group.add(m);
}

/* ---------- budowanie sceny ---------- */
export function buildCity({origin,elements,buildings,roads}){
  const kx=Math.cos(origin[1]*D)*D*R,ky=D*R;
  const XZ=(lng,lat)=>[(lng-origin[0])*kx,-(lat-origin[1])*ky];
  const ringOf=r=>{const p=r.map(q=>XZ(q[0],q[1]));if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.1)p.pop();return p};
  const osmRing=e=>e.geometry&&e.geometry.length>3?ringOf(e.geometry.map(q=>[q.lon,q.lat])):null;
  const group=new THREE.Group(),solid=new Mesher(true),glow=new Mesher(false),exclude=[];

  const houses=[],seen=new Set();
  for(const f of buildings){
    const g=f.geometry,list=g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(p=>p[0]):[];
    for(const r of list){
      const p=ringOf(r);if(p.length<3)continue;
      const c=centroid(p),key=Math.round(c[0])+','+Math.round(c[1]);if(Math.hypot(...c)>420||seen.has(key))continue;seen.add(key);
      houses.push({p,c,h:+f.properties.height||6,a:Math.abs(area(p))});
    }
  }
  const segs=[];
  for(const f of roads){
    const g=f.geometry,cls=f.properties.class;
    if(f.properties.structure==='tunnel'||!/^(primary|secondary|tertiary|street|street_limited|service)$/.test(cls))continue;
    for(const l of g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[])
      for(let i=1;i<l.length;i++){const a=XZ(...l[i-1]),b=XZ(...l[i]);if(Math.min(Math.hypot(...a),Math.hypot(...b))<420)segs.push({a,b,cls,bridge:f.properties.structure==='bridge'})}
  }
  const nearRoad=p=>{let best={d:1e9,q:p,u:[1,0]};for(const s of segs){const h=segDist(p,s.a,s.b);if(h.d<best.d)best=h}return best};
  const houseAt=p=>houses.find(h=>inside(p[0],p[1],h.p));
  const used=new Set();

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
      if(!houseAt([x,z])){
        solid.box(x,z,road.u,.3,.3,0,4,'#8d8794');solid.box(x,z,road.u,.35,2.8,3.8,5,b.band);
        for(const s of [1,-1])sign(group,x+road.u[0]*.2*s,4.4,z+road.u[1]*.2*s,[road.u[0]*s,road.u[1]*s],2.6,.9,textTex(b.name,b.bg,b.fg));
      }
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
        if(r<.38&&cars<60){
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

  function signals(p){
    const road=nearRoad(p),u=road.u,v=[-u[1],u[0]],x=p[0]+v[0]*4.6,z=p[1]+v[1]*4.6;
    solid.box(x,z,u,.22,.22,0,4.2,'#3b3550');solid.box(x,z,u,.5,.55,3.2,4.7,'#17141f');
    const lit=Math.floor(hash(x,z)*3);
    ['#ff3b4f','#ffc233','#3dff9a'].forEach((c,i)=>{
      for(const s of [1,-1])glow.box(x+u[0]*.27*s,z+u[1]*.27*s,u,.06,.32,4.25-i*.45,4.57-i*.45,i===lit?c:'#3a3244');
    });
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
  const shops=[],lamps=[];
  for(const e of elements){
    const tags=e.tags||{};
    if(e.type==='node'){
      const p=XZ(e.lon,e.lat);if(Math.hypot(...p)>420)continue;
      if(tags.highway==='traffic_signals')signals(p);
      else if(tags.highway==='bus_stop')busStop(p);
      else if(tags.highway==='street_lamp')lamps.push(p);
      else if(tags.shop||/pharmacy|fuel/.test(tags.amenity))shops.push({p,tags});
      else if(tags.amenity==='place_of_worship'){const h=houseAt(p);if(h&&!used.has(h)){used.add(h);church(h.p,h.h)}}
      continue;
    }
    const ring=osmRing(e);if(!ring||Math.hypot(...centroid(ring))>420)continue;
    if(tags.leisure==='pitch')pitch(ring,tags);
    else if(tags.amenity==='parking')parking(ring,tags);
    else if(tags.amenity==='place_of_worship'&&tags.building||/^(church|chapel)$/.test(tags.building)){
      const c=centroid(ring),h=houseAt(c);if(h)used.add(h);church(ring,h?h.h:9);
    }else if(tags.shop||/pharmacy|fuel/.test(tags.amenity))shops.push({p:centroid(ring),ring,tags});
  }
  // markety najpierw, żeby budynek przejęła duża sieć
  shops.sort((a,b)=>(b.tags.shop==='supermarket')-(a.tags.shop==='supermarket'));
  for(const s of shops){
    const b=brandOf(s.tags);if(!b)continue;
    const house=houseAt(s.p),ring=s.ring||house?.p;
    if(!ring){ // brak budynku w danych: mały pawilon
      const road=nearRoad(s.p),u=road.u,v=[-u[1],u[0]],[x,z]=s.p;
      store([[-4,-3],[4,-3],[4,3],[-4,3]].map(([a,c])=>[x+u[0]*a+v[0]*c,z+u[1]*a+v[1]*c]),3,b);continue;
    }
    const size=Math.abs(area(ring)),big=size<700||(s.tags.shop==='supermarket'&&size<9000);
    if(big&&!used.has(house||ring)&&(!house||house.h<11)){used.add(house||ring);store(ring,house?house.h:4.5,b)}
    else if(house)front(s.p,house,b);
  }

  /* dachy domów jednorodzinnych */
  const roofs=['#b9503f','#a2423c','#8a3f55','#c76a48','#5d5678'];
  for(const h of houses){
    if(used.has(h)||h.h>13||h.a<35||h.a>600)continue;
    const o=obb(h.p);if(!o||h.a/o.size<.72||o.wid>18)continue;
    const c=roofs[Math.floor(hash(Math.round(h.c[0]),Math.round(h.c[1]))*roofs.length)];
    gable(o,h.h+.65,clamp(o.wid*.36,1.6,4),.45,c,'#f3d9cc');
    solid.box(o.c[0]+o.u[0]*o.len*.22,o.c[1]+o.u[1]*o.len*.22,o.u,.7,.7,h.h+1,h.h+.65+clamp(o.wid*.36,1.6,4)+.6,'#8a5560');
  }

  /* latarnie wzdłuż ulic */
  const halos=new Mesher(false),spots=[];
  const HALF={primary:8,secondary:7,tertiary:6.5,street:5,street_limited:5};
  for(const s of segs){
    const w=HALF[s.cls];if(!w||s.bridge)continue;
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz);
    for(let t=9;t<len;t+=34){const n=[-dz/len,dx/len];spots.push({p:[s.a[0]+dx*t/len+n[0]*(w+1.2),s.a[1]+dz*t/len+n[1]*(w+1.2)],to:[-n[0],-n[1]]})}
  }
  for(const p of lamps){const road=nearRoad(p),d=road.d||1;spots.push({p,to:[(road.q[0]-p[0])/d,(road.q[1]-p[1])/d]})}
  const placed=[];
  spots.sort((a,b)=>Math.hypot(...a.p)-Math.hypot(...b.p));
  for(const {p,to} of spots){
    if(placed.length>=220)break;
    if(Math.hypot(...p)>360||placed.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<14)||houseAt(p)||segs.some(s=>segDist(p,s.a,s.b).d<3.5))continue;
    placed.push(p);
    solid.box(p[0],p[1],to,.16,.16,0,6,'#4a4268');solid.box(p[0]+to[0]*.8,p[1]+to[1]*.8,to,1.8,.12,5.88,6,'#4a4268');
    const x=p[0]+to[0]*1.6,z=p[1]+to[1]*1.6;
    glow.box(x,z,to,.6,.3,5.72,5.9,'#ffe2b0');
    for(let i=0;i<12;i++){ // plama światła na jezdni
      const a=i/12*Math.PI*2,b=(i+1)/12*Math.PI*2;
      halos.tri([x,.25,z],[x+Math.cos(a)*5,.25,z+Math.sin(a)*5],[x+Math.cos(b)*5,.25,z+Math.sin(b)*5],'#ffb46a');
    }
  }

  const solidMesh=solid.mesh(),glowMesh=glow.mesh(),haloMesh=halos.mesh({transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending});
  group.add(solidMesh,glowMesh,haloMesh);
  const setPhase=phase=>{
    solidMesh.material.color.set({day:'#ffffff',dusk:'#d8a8cc',night:'#7f74b4'}[phase]);
    glowMesh.material.color.set(phase==='day'?'#cfd8e0':'#ffffff');
    haloMesh.visible=phase!=='day';
  };
  const lngLat=r=>r.map(([x,z])=>[origin[0]+x/kx,origin[1]-z/ky]);
  return {group,setPhase,exclude:exclude.map(lngLat),stats:{shops:shops.length,lamps:placed.length,houses:houses.length,tris:(solid.p.length+glow.p.length)/9}};
}

export function disposeCity(city){
  city?.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
}
