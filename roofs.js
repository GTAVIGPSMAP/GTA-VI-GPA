// Generator dachów z obrysu budynku. Czysta geometria (bez three.js), jednostki: metry, y w górę.
// Zabudowa prostokątna (także L, T, U): suma dachów na największych wpisanych prostokątach o tym samym nachyleniu;
// tam, gdzie się przecinają, same powstają kosze i kalenice. Inne wypukłe obrysy: dach wielospadowy.
// Gdy obrys jest zbyt nieregularny, zwracamy null i budynek dostaje płaski dach z attyką: nigdy dziurę.
const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const MAX_RISE=6.5;

function cluster(values,tol){
  const v=[...values].sort((a,b)=>a-b),out=[];
  for(const x of v)if(!out.length||x-out.at(-1).at(-1)>tol)out.push([x]);else out.at(-1).push(x);
  return out.map(g=>g.reduce((a,b)=>a+b)/g.length);
}
/** Największe prostokąty wpisane w obrys o kątach prostych, w układzie osi u; null, gdy obrys nie jest prostokątny. */
export function rectangles(ring,u,limit=6){
  const L=ring.map(([x,z])=>[x*u[0]+z*u[1],-x*u[1]+z*u[0]]);let straight=0,all=0;
  for(let i=0;i<L.length;i++){
    const a=L[i],b=L[(i+1)%L.length],dx=Math.abs(b[0]-a[0]),dz=Math.abs(b[1]-a[1]),l=Math.hypot(dx,dz);
    all+=l;if(Math.min(dx,dz)<l*.17)straight+=l;
  }
  if(straight<all*.86)return null;
  const S=cluster(L.map(p=>p[0]),.9),T=cluster(L.map(p=>p[1]),.9),n=S.length-1,m=T.length-1;
  if(n<1||m<1||n>16||m>16)return null;
  const full=[];
  for(let i=0;i<n;i++){full.push([]);for(let j=0;j<m;j++)full[i].push(inside((S[i]+S[i+1])/2,(T[j]+T[j+1])/2,L))}
  const ok=(a,b,c,d)=>{if(a<0||c<0||b>=n||d>=m)return false;for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)if(!full[i][j])return false;return true};
  const out=[];
  for(let a=0;a<n;a++)for(let c=0;c<m;c++)if(full[a][c])for(let b=a;b<n&&full[b][c];b++)for(let d=c;d<m;d++){
    if(!ok(a,b,c,d))break;
    if(ok(a-1,b,c,d)||ok(a,b+1,c,d)||ok(a,b,c-1,d)||ok(a,b,c,d+1))continue; // da się powiększyć
    const r={s0:S[a],s1:S[b+1],t0:T[c],t1:T[d+1]};
    if(Math.min(r.s1-r.s0,r.t1-r.t0)>=2.4)out.push(r);
  }
  const size=r=>(r.s1-r.s0)*(r.t1-r.t0);
  return out.length?out.sort((a,b)=>size(b)-size(a)).slice(0,limit):null;
}
/**
 * ring: [[x,z]...], u: dłuższa oś budynku.
 * Zwraca {faces, gables, eaves, ridges, rise}:
 *   faces  – połacie: {p:[[x,y,z]...], uv:[[metry wzdłuż okapu, metry w górę połaci]...]}
 *   gables – trójkąty ścian szczytowych, eaves – odcinki okapu [a,b], ridges – kalenice {a,b,y,n}
 */
export function pitchedRoof(ring,u,{y,pitch=.7,hip=false,over=.4,simple=false}){
  const rects=rectangles(ring,u,simple?1:6),out={faces:[],gables:[],eaves:[],ridges:[],rise:0};
  if(rects){
    const v=[-u[1],u[0]],W=(s,t,h)=>[u[0]*s+v[0]*t,h,u[1]*s+v[1]*t];
    const wide=Math.max(...rects.map(r=>Math.min(r.s1-r.s0,r.t1-r.t0)));
    if(wide>24)return null; // za szeroki na dach spadzisty
    const k=Math.min(pitch,MAX_RISE/(wide/2)),eave=y-over*k;
    rects.forEach((r,index)=>{
      // q(wzdłuż kalenicy, w poprzek)
      const flip=r.t1-r.t0>r.s1-r.s0,[a0,a1,b0,b1]=flip?[r.t0,r.t1,r.s0,r.s1]:[r.s0,r.s1,r.t0,r.t1],q=(a,b,h)=>flip?W(b,a,h):W(a,b,h);
      const half=(b1-b0)/2,mid=(b0+b1)/2,top=y+half*k,run=half+over,slope=Math.hypot(1,k);
      // szczyt tylko na zewnętrznym końcu, który nie wchodzi w większą część budynku
      const isGable=(a,dir)=>{
        if(hip)return false;
        const P=(d)=>flip?[mid,a+dir*d]:[a+dir*d,mid],near=P(-.6),far=P(.6);
        const L=ring.map(([x,z])=>[x*u[0]+z*u[1],-x*u[1]+z*u[0]]);
        if(inside(far[0],far[1],L))return false;
        return !rects.slice(0,index).some(o=>near[0]>o.s0&&near[0]<o.s1&&near[1]>o.t0&&near[1]<o.t1);
      };
      const g0=isGable(a0,-1),g1=isGable(a1,1),e0=a0-over,e1=a1+over;
      const r0=g0?e0:Math.min(a0+half,(a0+a1)/2),r1=g1?e1:Math.max(a1-half,(a0+a1)/2);
      for(const side of [-1,1]){
        const b=mid+side*run,P=[q(e0,b,eave),q(e1,b,eave),q(r1,mid,top),q(r0,mid,top)];
        out.faces.push({p:P,uv:[[e0,0],[e1,0],[r1,run*slope],[r0,run*slope]]});out.eaves.push([P[0],P[1]]);
      }
      for(const [g,e,c,a] of [[g0,e0,r0,a0],[g1,e1,r1,a1]]){
        if(g)out.gables.push([q(a,b0,y),q(a,b1,y),q(a,mid,top)]);
        else{const P=[q(e,mid-run,eave),q(e,mid+run,eave),q(c,mid,top)];out.faces.push({p:P,uv:[[-run,0],[run,0],[0,run*slope]]});out.eaves.push([P[0],P[1]])}
      }
      if(r1-r0>.5)out.ridges.push({a:q(r0,mid,top),b:q(r1,mid,top),y:top,l:r1-r0,half,k,main:index===0,q:(s,t,h)=>q(r0+s,mid+t,h)});
      else if(index===0)out.ridges.push({a:q((r0+r1)/2,mid,top),b:q((r0+r1)/2,mid,top),y:top,l:0,half,k,main:true,q:(s,t,h)=>q((r0+r1)/2+s,mid+t,h)});
      out.rise=Math.max(out.rise,top-y);
    });
    return out;
  }
  // wypukły obrys o dowolnych kątach: do każdej ściany należy obszar, z którego jest do niej najbliżej
  const R=area(ring)<0?ring.slice().reverse():ring,E=[];
  for(let i=0;i<R.length;i++){
    const a=R[i],b=R[(i+1)%R.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.4)continue;
    E.push({a,l,d:[(b[0]-a[0])/l,(b[1]-a[1])/l],n:[-(b[1]-a[1])/l,(b[0]-a[0])/l]}); // n do środka
  }
  if(E.length<3||E.length>14)return null;
  const D=(e,p)=>(p[0]-e.a[0])*e.n[0]+(p[1]-e.a[1])*e.n[1];
  if(R.some(p=>E.some(e=>D(e,p)<-.6)))return null; // wklęsły
  const clip=(poly,f)=>{const o=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],x=f(a),z=f(b);if(x>=0)o.push(a);if(x>=0!==z>=0){const t=x/(x-z);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return o};
  const X=R.map(p=>p[0]),Z=R.map(p=>p[1]),x0=Math.min(...X)-3,x1=Math.max(...X)+3,z0=Math.min(...Z)-3,z1=Math.max(...Z)+3;
  if(Math.min(x1-x0,z1-z0)>30)return null;
  const parts=E.map(e=>{
    let p=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
    for(const o of E){p=clip(p,q=>D(o,q)+over);if(o!==e&&p.length)p=clip(p,q=>D(o,q)-D(e,q))}
    return {e,p};
  }).filter(x=>x.p.length>2);
  const deep=Math.max(...parts.flatMap(x=>x.p.map(q=>D(x.e,q)))),k=Math.min(pitch,MAX_RISE/deep),slope=Math.hypot(1,k);
  let peak=null;
  for(const {e,p} of parts){
    out.faces.push({p:p.map(q=>[q[0],y+D(e,q)*k,q[1]]),uv:p.map(q=>[(q[0]-e.a[0])*e.d[0]+(q[1]-e.a[1])*e.d[1],(D(e,q)+over)*slope])});
    for(const q of p)if(!peak||D(e,q)>peak.d)peak={d:D(e,q),q};
  }
  out.rise=deep*k;const c=[peak.q[0],y+out.rise,peak.q[1]];
  out.ridges.push({a:c,b:c,y:c[1],l:0,half:deep,k,main:true,q:(s,t,h)=>[c[0]+s,h,c[2]+t]});
  return out;
}
/** Obrys odsunięty do środka o d (narożniki na styku odsuniętych ścian), do attyki. */
export function inset(ring,d){
  const R=area(ring)<0?ring.slice().reverse():ring;
  return R.map((p,i)=>{
    const a=R[(i+R.length-1)%R.length],b=R[(i+1)%R.length],n=(q,r)=>{const l=Math.hypot(r[0]-q[0],r[1]-q[1])||1;return [-(r[1]-q[1])/l,(r[0]-q[0])/l]};
    const u=n(a,p),v=n(p,b),k=d/Math.max(.35,1+u[0]*v[0]+u[1]*v[1]);
    return [p[0]+(u[0]+v[0])*k,p[1]+(u[1]+v[1])*k];
  });
}
