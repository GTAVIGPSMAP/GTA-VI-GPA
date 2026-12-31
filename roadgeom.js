// Gładka geometria jezdni: ciągłe wstęgi bez szczelin na załamaniach i łuki krawężników na skrzyżowaniach.
// Układ: [x na wschód, z na południe] w metrach; dodatnie odsunięcie = prawa strona kierunku łamanej.
const len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function clean(pts){const o=[];for(const p of pts)if(!o.length||len(o.at(-1),p)>.05)o.push(p);return o}
/** Łamana odsunięta w bok; na załamaniach punkt na styku obu odcinków (z ograniczeniem przy ostrych kątach). */
export function offset(pts,d){
  return pts.map((p,i)=>{
    const n=(a,b)=>{const l=len(a,b)||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]};
    const u=i?n(pts[i-1],p):n(p,pts[1]),v=i<pts.length-1?n(p,pts[i+1]):u,k=(typeof d==='number'?d:d[i])/Math.max(.45,1+u[0]*v[0]+u[1]*v[1]);
    return [p[0]+(u[0]+v[0])*k,p[1]+(u[1]+v[1])*k];
  });
}
/** Czworokąty wstęgi: [[a,b,c,d]...] */
export function ribbon(points,off,width){
  const pts=clean(points);if(pts.length<2)return [];
  const l=offset(pts,off-width/2),r=offset(pts,off+width/2),out=[];
  for(let i=1;i<pts.length;i++)out.push([l[i-1],l[i],r[i],r[i-1]]);
  return out;
}
export function measure(pts){const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+len(pts[i-1],pts[i]));return c}
/** Fragment łamanej od s0 do s1 metrów. */
export function slice(pts,s0,s1,cum=measure(pts)){
  const at=s=>{let i=1;while(i<pts.length-1&&cum[i]<s)i++;const t=(s-cum[i-1])/(cum[i]-cum[i-1]||1);return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*t,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*t]};
  return [at(s0),...pts.filter((_,i)=>cum[i]>s0+.05&&cum[i]<s1-.05),at(s1)];
}
/** Odcinki [0,total] po wycięciu przerw [[od,do]...]. */
export function without(total,gaps){
  const out=[];let s=0;
  for(const [a,b] of gaps.slice().sort((x,y)=>x[0]-y[0])){if(a>s)out.push([s,Math.min(a,total)]);s=Math.max(s,b)}
  if(s<total)out.push([s,total]);return out.filter(([a,b])=>b-a>.6);
}
/** Węzły dróg: Map(klucz → {p, arms:[{d kierunek od węzła, half, side, main, road}]}) */
export function junctions(roads,key){
  const map=new Map();
  for(const road of roads)road.pts.forEach((p,i)=>{
    const k=key(road,i);if(!map.has(k))map.set(k,{p,arms:[]});
    for(const j of [i-1,i+1]){const q=road.pts[j];if(!q)continue;const l=len(p,q);if(l>.3)map.get(k).arms.push({d:[(q[0]-p[0])/l,(q[1]-p[1])/l],l,half:road.half,main:road.main,walks:road.walks,road})}
  });
  for(const [k,n] of map){if(n.arms.length<3)map.delete(k);else n.arms.sort((a,b)=>Math.atan2(a.d[1],a.d[0])-Math.atan2(b.d[1],b.d[0]))}
  return map;
}
/** Zaokrąglone naroża: [{corner, arc:[punkty], centre, r, walk}] między sąsiednimi wlotami. */
export function corners({p,arms},want=5){
  const out=[];
  arms.forEach((a,i)=>{
    const b=arms[(i+1)%arms.length],dot=a.d[0]*b.d[0]+a.d[1]*b.d[1],cross=a.d[0]*b.d[1]-a.d[1]*b.d[0],angle=Math.atan2(cross,dot);
    if(angle<.6||angle>2.7)return; // prawie prosto albo bardzo ostro: nie ma czego zaokrąglać
    // brzeg a po stronie b i brzeg b po stronie a
    const na=[-a.d[1],a.d[0]],nb=[b.d[1],-b.d[0]],A=[p[0]+na[0]*a.half,p[1]+na[1]*a.half],B=[p[0]+nb[0]*b.half,p[1]+nb[1]*b.half];
    const s=((B[0]-A[0])*b.d[1]-(B[1]-A[1])*b.d[0])/cross,corner=[A[0]+a.d[0]*s,A[1]+a.d[1]*s];
    const tan=Math.tan(angle/2),room=Math.min(a.l-s,b.l-((corner[0]-p[0])*b.d[0]+(corner[1]-p[1])*b.d[1]))*.8;
    const r=Math.min(want,room*tan);if(!(r>1))return;
    const t=r/tan,T0=[corner[0]+a.d[0]*t,corner[1]+a.d[1]*t],T1=[corner[0]+b.d[0]*t,corner[1]+b.d[1]*t],centre=[T0[0]+na[0]*r,T0[1]+na[1]*r];
    const a0=Math.atan2(T0[1]-centre[1],T0[0]-centre[0]);let sweep=Math.atan2(T1[1]-centre[1],T1[0]-centre[0])-a0;
    while(sweep>Math.PI)sweep-=2*Math.PI;while(sweep<-Math.PI)sweep+=2*Math.PI;
    const n=Math.max(4,Math.ceil(r*1.6));
    out.push({corner,centre,r,walk:a.walks&&b.walks,arc:Array.from({length:n+1},(_,k)=>[centre[0]+Math.cos(a0+sweep*k/n)*r,centre[1]+Math.sin(a0+sweep*k/n)*r])});
  });
  return out;
}

/** Zwężenie na końcach, gdy jezdnia przechodzi w węższą: zwraca łamaną z dodatkowymi punktami i połowę szerokości w każdym z nich. */
export function tapered(points,half,startHalf=half,endHalf=half,length=16){
  let pts=clean(points);const cum=measure(pts),total=cum.at(-1),L=Math.min(length,total*.45);
  if(startHalf>=half&&endHalf>=half||total<2)return {pts,half:pts.map(()=>half),cut:[0,0]};
  const s=new Set(cum);if(startHalf<half)for(let k=1;k<=6;k++)s.add(L*k/6);if(endHalf<half)for(let k=1;k<=6;k++)s.add(total-L*k/6);
  const at=[...s].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>.06),ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  pts=at.map(v=>slice(pts,v,v,cum)[0]);
  return {pts,half:at.map(v=>Math.min(startHalf<half?startHalf+(half-startHalf)*ease(v/L):half,endHalf<half?endHalf+(half-endHalf)*ease((total-v)/L):half)),cut:[startHalf<half?L:0,endHalf<half?L:0]};
}
/** Wstęga między dwoma odsunięciami podanymi dla każdego punktu. */
export function between(pts,l,r){const a=offset(pts,l),b=offset(pts,r),out=[];for(let i=1;i<pts.length;i++)out.push([a[i-1],a[i],b[i],b[i-1]]);return out}
/**
 * Łuk zamiast łamanej: krzywa przechodzi przez wszystkie punkty z mapy, więc droga nie zmienia miejsca, znikają tylko kanty.
 * before i after: sąsiednie punkty dróg, które są przedłużeniem. Proste odcinki i ostre skręty zostają bez zmian.
 */
export function curved(points,before=null,after=null,step=4){
  const p=clean(points);if(p.length<2||p.length<3&&!before&&!after)return p;
  const angle=(a,b,c)=>{const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];return Math.abs(Math.atan2(x*v-y*u,x*u+y*v))},at=i=>i<0?before:i>=p.length?after:p[i],bend=i=>{const a=at(i-1),c=at(i+1);if(!a||!c)return 0;const k=angle(a,p[i],c);return k>1.05?0:k};
  const o=[p[0]];
  for(let i=0;i<p.length-1;i++){
    const a=p[i],b=p[i+1],l=len(a,b),k0=bend(i),k1=bend(i+1);
    if(l>step*1.5&&l<160&&Math.max(k0,k1)>.045){
      // styczne: kierunek sąsiadów, a przy prostej lub ostrym skręcie kierunek samego odcinka
      const tan=(j,k)=>{const q=k?at(j-1):null,r=k?at(j+1):null;let x=b[0]-a[0],y=b[1]-a[1];if(q&&r){const d1=len(q,p[j])||1,d2=len(p[j],r)||1;x=(p[j][0]-q[0])/d1*d2+(r[0]-p[j][0])/d2*d1;y=(p[j][1]-q[1])/d1*d2+(r[1]-p[j][1])/d2*d1}const m=Math.hypot(x,y)||1;return [x/m*l,y/m*l]};
      const T=tan(i,k0),U=tan(i+1,k1),n=Math.min(24,Math.ceil(l/step));
      for(let s=1;s<n;s++){const t=s/n,t2=t*t,t3=t2*t,h0=2*t3-3*t2+1,h1=t3-2*t2+t,h2=3*t2-2*t3,h3=t3-t2;o.push([a[0]*h0+T[0]*h1+b[0]*h2+U[0]*h3,a[1]*h0+T[1]*h1+b[1]*h2+U[1]*h3])}
    }
    o.push(b);
  }
  return o;
}
