// Prawdziwe kształty dachów: modele 3D budynków GUGiK LoD2 z 2017 r. (CC BY 4.0), kafle dane/dachy (scripts/dachy.py).
// Czysta geometria bez three.js. Tu: dobranie połaci do budynku i rozbicie ich na ściany, okapy i połacie.
const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const box=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])}return [a,b,c,d]};
const orient=p=>area(p)<0?p.slice().reverse():p;
/** Jaka część wielokąta p leży w q (siatka punktów). */
function share(p,q){const [a,b,c,d]=box(p),s=Math.max(.35,Math.sqrt((c-a)*(d-b)/90));let n=0,k=0;for(let y=b+s/2;y<d;y+=s)for(let x=a+s/2;x<c;x+=s)if(inside(x,y,p)){n++;if(inside(x,y,q))k++}return n?k/n:0}
const convex=r=>{const R=orient(r);return R.every((b,i)=>{const a=R[(i+R.length-1)%R.length],c=R[(i+1)%R.length],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return ((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/l>-.6})};
/** Przycięcie połaci [[x,y,z]...] do wypukłego obrysu. */
function clip(p,ring){
  const R=orient(ring);let out=p;
  for(let i=0;i<R.length&&out.length>2;i++){const a=R[i],b=R[(i+1)%R.length],f=q=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]),o=[];
    for(let k=0;k<out.length;k++){const u=out[k],v=out[(k+1)%out.length],s=f(u),t=f(v);if(s>=0)o.push(u);if(s>=0!==t>=0){const m=s/(s-t);o.push(u.map((w,c)=>w+(v[c]-w)*m))}}out=o}
  return out.length>2&&Math.abs(area(out))>.6?out:null;
}
/** ring: obrys budynku, models: [{x,y,polys}] w tych samych metrach. Zwraca połacie albo null, gdy model nie pasuje do budynku. */
export function pickRoof(ring,models,{h=0}={}){
  const A=Math.abs(area(ring));if(A<18)return null;const [a,b,c,d]=box(ring),hull=convex(ring),got=[];let sum=0;
  for(const m of models)for(const p of m.polys){
    const q=p.box||=box(p);if(q[2]<a||q[0]>c||q[3]<b||q[1]>d)continue;const k=share(p,ring);if(k<.06)continue;
    const use=k>=.86?p:hull?clip(p,ring):k>=.6?p:null;if(!use)continue;got.push(use);sum+=Math.abs(area(use));
  }
  if(!got.length||sum<A*.74||sum>A*1.3)return null;
  let H=0;for(const p of got)H+=Math.abs(area(p))*p.reduce((s,q)=>s+q[2],0)/p.length;H/=sum;
  if(H<2||h>0&&Math.abs(H-h)>Math.max(2.6,h*.28))return null; // przebudowany po nalocie
  return got;
}
const plane=p=>{let x=0,y=0,z=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1])}const c=[0,1,2].map(k=>p.reduce((s,q)=>s+q[k],0)/p.length);if(Math.abs(z)<1e-6)return null;return {c,gx:-x/z,gy:-y/z}};
const zAt=(f,x,y)=>f.c[2]+f.gx*(x-f.c[0])+f.gy*(y-f.c[1]);
/**
 * Połacie → {walls, faces}.
 *   faces: {p:[[x,y,z]...], flat, slope}; płaskie mają jedną wysokość
 *   walls: {a,b,base,line:[[s,z]...]}: ściana od a do b, od wysokości base po łamaną line (s w metrach od a); na zewnątrz jest prawa strona odcinka a→b
 */
export function shapeRoof(polys){
  const F=[];for(const raw of polys){const p=orient(raw),f=plane(p);if(!f)continue;const slope=Math.hypot(f.gx,f.gy),zs=p.map(q=>q[2]),flat=slope<.11||Math.max(...zs)-Math.min(...zs)<.35;
    if(slope>4)continue;if(flat){f.gx=f.gy=0}F.push({p:p.map(q=>[q[0],q[1],flat?f.c[2]:q[2]]),f,flat,slope:flat?0:slope,box:box(p)})}
  const under=(x,y,me,ex,ey)=>{let best=null,bz=0;for(const o of F)if(o!==me&&x>=o.box[0]&&x<=o.box[2]&&y>=o.box[1]&&y<=o.box[3]&&inside(x,y,o.p)){const z=zAt(o.f,ex,ey);if(!best||z>bz){best=o;bz=z}}return best}; // wysokość sąsiada liczymy na samej krawędzi, bo strome połacie szybko opadają
  const pieces=[],all=F.flatMap(o=>o.p);
  for(const o of F)for(let i=0;i<o.p.length;i++){
    const a=o.p[i],b=o.p[(i+1)%o.p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.15)continue;const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[u[1],-u[0]],cut=[0,l];
    for(const q of all){const s=(q[0]-a[0])*u[0]+(q[1]-a[1])*u[1],t=(q[0]-a[0])*n[0]+(q[1]-a[1])*n[1];if(s>.25&&s<l-.25&&Math.abs(t)<.3&&!cut.some(v=>Math.abs(v-s)<.25))cut.push(s)}
    cut.sort((x,y)=>x-y);
    for(let k=1;k<cut.length;k++){const s=cut[k-1],e=cut[k],P=v=>[a[0]+u[0]*v,a[1]+u[1]*v,a[2]+(b[2]-a[2])*v/l],A=P(s),B=P(e),c=[(A[0]+B[0])/2,(A[1]+B[1])/2],q=under(c[0]+n[0]*.32,c[1]+n[1]*.32,o,c[0],c[1]);
      if(!q)pieces.push({a:A,b:B,u,base:0,o});else{const low=[zAt(q.f,A[0],A[1]),zAt(q.f,B[0],B[1])];if(Math.max(A[2]-low[0],B[2]-low[1])>.45&&(A[2]+B[2]-low[0]-low[1])/2>.3)pieces.push({a:A,b:B,u,base:Math.min(...low),low,o,inner:true})}}
  }
  // sąsiednie kawałki na jednej prostej i bez uskoku tworzą jedną ścianę (np. szczyt z dwóch połaci)
  const left=new Set(pieces),walls=[];
  for(const start of pieces){if(!left.has(start))continue;left.delete(start);const run=[start];
    if(!start.inner)for(const dir of [1,-1])for(;;){const e=dir>0?run.at(-1):run[0],q=dir>0?e.b:e.a;let hit=null;for(const c of left){const r=dir>0?c.a:c.b;if(!c.inner&&Math.hypot(r[0]-q[0],r[1]-q[1])<.3&&Math.abs(r[2]-q[2])<.4&&c.u[0]*e.u[0]+c.u[1]*e.u[1]>.997&&!!c.inner===!!e.inner&&Math.abs(c.base-e.base)<.5){hit=c;break}}if(!hit)break;left.delete(hit);dir>0?run.push(hit):run.unshift(hit)}
    const a=run[0].a,b=run.at(-1).b,L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,S=q=>((q[0]-a[0])*(b[0]-a[0])+(q[1]-a[1])*(b[1]-a[1]))/L,line=[];
    for(const r of run)for(const q of [r.a,r.b]){const s=Math.max(0,Math.min(L,S(q)));if(!line.length||s-line.at(-1)[0]>.05)line.push([s,q[2]]);else line.at(-1)[1]=Math.max(line.at(-1)[1],q[2])}
    if(L<.15||line.length<2)continue;walls.push({a:[a[0],a[1]],b:[b[0],b[1]],l:L,base:Math.min(...run.map(r=>r.base)),inner:!!start.inner,low:start.low,line,eave:Math.min(...line.map(q=>q[1])),faces:run.map(r=>r.o)});
  }
  return {walls,faces:F.map(({p,flat,slope,f})=>({p,flat,slope,f})),top:Math.max(...F.flatMap(o=>o.p.map(q=>q[2])))};
}
/** Okap: pas połaci wysunięty przed ścianę zewnętrzną o `out` metrów, z narożami na styku ścian. Zwraca czworokąty. */
export function eavesOf({walls,faces},out=.35){
  const E=[];for(const o of faces)if(!o.flat&&o.slope<1.7)for(let i=0;i<o.p.length;i++){const a=o.p[i],b=o.p[(i+1)%o.p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.3)continue;const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[u[1],-u[0]],m=[(a[0]+b[0])/2+n[0]*.1,(a[1]+b[1])/2+n[1]*.1];
    if(walls.some(w=>!w.inner&&Math.abs((m[0]-w.a[0])*(w.b[1]-w.a[1])-(m[1]-w.a[1])*(w.b[0]-w.a[0]))/w.l<.2&&((m[0]-w.a[0])*(w.b[0]-w.a[0])+(m[1]-w.a[1])*(w.b[1]-w.a[1]))/w.l>0&&((m[0]-w.a[0])*(w.b[0]-w.a[0])+(m[1]-w.a[1])*(w.b[1]-w.a[1]))/w.l<w.l))E.push({a,b,n,f:o.f,low:Math.abs(a[2]-b[2])<.25})}
  const at=(q,e)=>{const near=E.filter(x=>x!==e&&(Math.hypot(x.a[0]-q[0],x.a[1]-q[1])<.3||Math.hypot(x.b[0]-q[0],x.b[1]-q[1])<.3)).map(x=>x.n).find(n=>n[0]*e.n[0]+n[1]*e.n[1]<.98);let v=e.n;if(near){const k=1+near[0]*e.n[0]+near[1]*e.n[1];if(k>.8)v=[(near[0]+e.n[0])/k,(near[1]+e.n[1])/k]}const x=q[0]+v[0]*out,y=q[1]+v[1]*out;return [x,y,Math.max(q[2]-.6,Math.min(q[2]+.45,zAt(e.f,x,y)))]};
  return E.map(e=>({p:[e.a,at(e.a,e),at(e.b,e),e.b],low:e.low}));
}
/** Kafel (scripts/dachy.py) → [[lon·1e6, lat·1e6, [[x,y,z,...] w dm od tego punktu, ...]], ...] */
export function unpackRoofs({b}){
  const s=atob(b),out=[];let o=0,A=0,B=0;const g=()=>{let v=0,m=1;for(;;){const c=s.charCodeAt(o++);v+=(c&127)*m;m*=128;if(c<128)return v%2?-(v+1)/2:v/2}};
  while(o<s.length){A+=g();B+=g();const P=[];let x=0,y=0,z=0;for(let n=g();n>0;n--){const p=[];for(let k=g();k>0;k--)p.push(x+=g(),y+=g(),z+=g());P.push(p)}out.push([A,B,P])}
  return out;
}
/** Kafle dachów wokół miejsca. spis: {z,k:{x:[y...]}} */
export function createRooftops({base,fetchJson,cache=null,version=''}){
  let list=null,asking=null,fail=0;
  return async(origin,buildings,radius=620)=>{
    if(!base||Date.now()<fail)return 0;
    try{list=await(asking||=fetchJson(`${base}/spis.json?v=${version}`,{timeout:9000}))}catch(e){asking=null;fail=Date.now()+12e4;return 0}
    const z=2**list.z,X=l=>Math.floor((l+180)/360*z),Y=l=>Math.floor((1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*z),kx=Math.cos(origin[1]*Math.PI/180)*111320,ky=110574,r=radius+60,want=[];
    for(let x=X(origin[0]-r/kx);x<=X(origin[0]+r/kx);x++)for(let y=Y(origin[1]+r/ky);y<=Y(origin[1]-r/ky);y++)if(list.k[x]?.includes(y))want.push(`${list.z}/${x}/${y}`);
    if(!want.length)return 0;
    const get=p=>{const load=()=>fetchJson(`${base}/${p}.json?v=${version}`,{timeout:12000});return cache?cache.get(`dachy/${version}/${p}`,load,90*864e5).then(q=>q.data):load()};
    if(!buildings.length){await Promise.allSettled(want.map(get));return 0} // samo pobranie na zapas
    const tiles=(await Promise.allSettled(want.map(get))).filter(q=>q.status==='fulfilled').flatMap(q=>unpackRoofs(q.value)),G=new Map(),key=(x,y)=>Math.floor(x/60)+':'+Math.floor(y/60);
    for(const [lon,lat,P] of tiles){const x=(lon/1e6-origin[0])*kx,y=(lat/1e6-origin[1])*ky;if(Math.hypot(x,y)>radius+90)continue;
      const m={x,y,polys:P.map(f=>{const o=[];for(let i=0;i<f.length;i+=3)o.push([x+f[i]/10,y+f[i+1]/10,f[i+2]/10]);return o})},b=box(m.polys.flat());
      for(let i=Math.floor(b[0]/60);i<=Math.floor(b[2]/60);i++)for(let j=Math.floor(b[1]/60);j<=Math.floor(b[3]/60);j++){const k=i+':'+j;G.has(k)?G.get(k).push(m):G.set(k,[m])}}
    let n=0;
    for(const b of buildings){
      const ring=b.ring.map(q=>[(q[0]-origin[0])*kx,(q[1]-origin[1])*ky]),B=box(ring),near=new Set();
      for(let i=Math.floor(B[0]/60);i<=Math.floor(B[2]/60);i++)for(let j=Math.floor(B[1]/60);j<=Math.floor(B[3]/60);j++)for(const m of G.get(i+':'+j)||[])near.add(m);
      if(!near.size)continue;const got=pickRoof(ring,near,{h:b.measured?b.h:0});
      if(got){b.lod=got.map(p=>p.map(q=>[origin[0]+q[0]/kx,origin[1]+q[1]/ky,Math.round(q[2]*100)/100]));n++}
    }
    return n;
  };
}
