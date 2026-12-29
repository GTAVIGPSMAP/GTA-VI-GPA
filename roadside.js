// Gdzie postawić sygnalizator albo znak: zawsze przy prawej krawędzi, przed skrzyżowaniem, nigdy na jezdni.
// Układ w metrach: x na wschód, z na południe.
const key=p=>p[0].toFixed(1)+','+p[1].toFixed(1);
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const unit=(a,b)=>{const l=dist(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]};
export const rightOf=u=>[-u[1],u[0]];
function segDist(p,a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);
}
const onRoad=(p,ways,margin)=>ways.some(w=>w.pts.some((b,i)=>i&&segDist(p,w.pts[i-1],b)<w.w/2+margin));
/** Odsuwa w prawo, aż słupek zejdzie z każdej jezdni; null, gdy nie ma gdzie. */
function beside(at,u,half,ways){
  const r=rightOf(u);
  for(let off=half+.9;off<=half+6;off+=1){const p=[at[0]+r[0]*off,at[1]+r[1]*off];if(!onRoad(p,ways,.5))return p}
  return null;
}
// ile metrów wzdłuż drogi do najbliższego skrzyżowania, idąc od wierzchołka i w stronę step
function toJunction(way,i,step,degree){
  let d=0;
  for(let j=i+step;j>=0&&j<way.pts.length;j+=step){d+=dist(way.pts[j-step],way.pts[j]);if(degree.get(key(way.pts[j]))>1)return d}
  return Infinity;
}

/** ways: [{pts, w, oneway, reversed}], nodes: [{p, direction}] → [{p, u}] (u = kierunek jazdy, której dotyczy) */
export function placeSignals(nodes,ways){
  const degree=new Map();
  for(const w of ways)for(const p of w.pts)degree.set(key(p),(degree.get(key(p))||0)+1);
  const found=[];
  for(const node of nodes){
    let best=null;
    for(const way of ways)way.pts.forEach((p,i)=>{const d=dist(p,node.p);if(d<3&&(!best||way.w>best.way.w))best={way,i}});
    if(!best)continue;
    const {way,i}=best,last=way.pts.length-1;
    let step=way.oneway?(way.reversed?-1:1):node.direction==='forward'?1:node.direction==='backward'?-1:0;
    if(!step)step=toJunction(way,i,1,degree)<=toJunction(way,i,-1,degree)?1:-1;
    const u=unit(way.pts[Math.max(0,Math.min(last,i-step))],way.pts[i]);
    const u2=u[0]||u[1]?u:unit(way.pts[i],way.pts[Math.max(0,Math.min(last,i+step))]);
    const p=beside(way.pts[i],u2,way.w/2,ways);
    if(p)found.push({p,u:u2});
  }
  // kilka węzłów OSM na jednym wlocie (osobno na każdy pas) to jeden słup
  const out=[];
  for(const s of found)if(!out.some(o=>dist(o.p,s.p)<6||(dist(o.p,s.p)<25&&o.u[0]*s.u[0]+o.u[1]*s.u[1]>.7)))out.push(s);
  return out;
}

/** Znaki „ruch okrężny” przed każdym wlotem. ring: wierzchołki ronda, ways: pozostałe drogi. */
export function roundaboutEntries(ring,ways,all){
  const onRing=new Set(ring.map(key)),out=[];
  for(const way of ways)way.pts.forEach((p,i)=>{
    if(!onRing.has(key(p)))return;
    for(const step of [-1,1]){ // step: z której strony nadjeżdżamy
      if(way.oneway&&step!==(way.reversed?1:-1))continue;
      let j=i,d=0;
      while(d<7&&way.pts[j+step]){d+=dist(way.pts[j],way.pts[j+step]);j+=step}
      if(d<2)continue;
      const u=unit(way.pts[j],way.pts[j-step]),a=way.pts[j-step],t=Math.max(0,d-7)/(dist(a,way.pts[j])||1);
      const at=[way.pts[j][0]+(a[0]-way.pts[j][0])*t,way.pts[j][1]+(a[1]-way.pts[j][1])*t];
      const spot=beside(at,u,way.w/2,all);
      if(spot&&!out.some(o=>dist(o.p,spot)<6))out.push({p:spot,u});
    }
  });
  return out;
}

/** SVG znaku C-12; z numerem zjazdu w środku, gdy podany. */
export function roundaboutSvg(exit){
  const arrow=a=>`<g transform="rotate(${a} 50 50)"><path d="M75 57A26 26 0 0 0 60 26" fill="none" stroke="#fff" stroke-width="9"/><path d="M47 22L65 15L62 37Z" fill="#fff"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="48" fill="#fff"/><circle cx="50" cy="50" r="44" fill="#1553b7"/>${[0,120,240].map(arrow).join('')}${exit?`<text x="50" y="62" text-anchor="middle" font-family="-apple-system,Arial,sans-serif" font-weight="900" font-size="34" fill="#fff">${exit}</text>`:''}</svg>`;
}

/** Miejsce na wiatę stacji (22 × 13 m): jak najbliżej punktu, równolegle do ulicy i w całości poza jezdniami. */
export function stationSpot(p,ways,occupied=()=>false){
  let road=null;
  for(const w of ways)for(let i=1;i<w.pts.length;i++){const d=segDist(p,w.pts[i-1],w.pts[i]);if(!road||d<road.d)road={d,u:unit(w.pts[i-1],w.pts[i])}}
  const u=road&&road.d<80?road.u:[1,0],r=rightOf(u);
  for(const shift of [0,4,-4,8,-8,12,-12,16,-16,22,-22,28,-28]){
    const c=[p[0]+r[0]*shift,p[1]+r[1]*shift];
    const points=[];for(const s of [-11,-5.5,0,5.5,11])for(const t of [-6.5,0,6.5])points.push([c[0]+u[0]*s+r[0]*t,c[1]+u[1]*s+r[1]*t]);
    if(!points.some(q=>onRoad(q,ways,1))&&!occupied(c))return {c,u,n:shift<0?[-r[0],-r[1]]:r};
  }
  return null;
}

/** Twarda reguła dla obiektów i znaczników: nigdy na jezdni. Punkt na drodze odsuwa w bok; null, gdy się nie da. */
export function pushOff(p,ways,margin=2){
  let q=p.slice();
  for(let i=0;i<8;i++){
    let hit=null;
    for(const w of ways)for(let j=1;j<w.pts.length;j++){
      const d=segDist(q,w.pts[j-1],w.pts[j]);
      if(d<w.w/2+margin-1e-6&&(!hit||w.w/2+margin-d>hit.need))hit={need:w.w/2+margin-d,a:w.pts[j-1],b:w.pts[j],w:w.w};
    }
    if(!hit)return q;
    const u=unit(hit.a,hit.b),r=rightOf(u),side=(q[0]-hit.a[0])*r[0]+(q[1]-hit.a[1])*r[1]<0?-1:1;
    const t=(q[0]-hit.a[0])*u[0]+(q[1]-hit.a[1])*u[1],off=(hit.w/2+margin+.1)*side*(i>3?-1:1);
    q=[hit.a[0]+u[0]*t+r[0]*off,hit.a[1]+u[1]*t+r[1]*off];
  }
  return null;
}
/** To samo dla [lng,lat] i surowych elementów OpenStreetMap. */
export function offRoadLngLat(ll,elements,margin=4){
  const ky=Math.PI/180*6378137,kx=Math.cos(ll[1]*Math.PI/180)*ky,ways=[];
  for(const e of elements){
    const h=e.tags?.highway;if(!h||!e.geometry||/^(footway|pedestrian|path|cycleway|steps)$/.test(h))continue;
    if(!e.geometry.some(g=>Math.abs(g.lon-ll[0])*kx<120&&Math.abs(g.lat-ll[1])*ky<120))continue;
    ways.push({pts:e.geometry.map(g=>[(g.lon-ll[0])*kx,-(g.lat-ll[1])*ky]),w:/service|track/.test(h)?3.4:/primary|secondary|trunk|motorway/.test(h)?7:5.6});
  }
  const q=pushOff([0,0],ways,margin);
  return q?[ll[0]+q[0]/kx,ll[1]-q[1]/ky]:ll;
}
