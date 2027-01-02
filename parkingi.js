// Parkingi z mapy: gdzie na obrysie mieszczą się miejsca postojowe. Czyste funkcje, metry w układzie miasta [x,z].
// Obrys, alejki i osobno narysowane miejsca są z danych; rozstaw 2,5 × 5 m to typowy wymiar, bo mapa go zwykle nie podaje.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const within=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
const toSeg=(p,a,b)=>{const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/(dot(d,d)||1)));return Math.hypot(p[0]-a[0]-d[0]*t,p[1]-a[1]-d[1]*t)};
/** Obrys pocięty na trapezy równoległe do osi u: nawierzchnia z kostki ma wtedy jeden kierunek układania. */
export function trapezoids(ring,u){
  const v=[-u[1],u[0]],P=ring.map(p=>[dot(p,u),dot(p,v)]),back=(s,t)=>[u[0]*s+v[0]*t,u[1]*s+v[1]*t],T=[...new Set(P.map(p=>Math.round(p[1]*1e3)/1e3))].sort((a,b)=>a-b),out=[];
  for(let k=1;k<T.length;k++){
    const a=T[k-1],b=T[k],m=(a+b)/2;if(b-a<.01)continue;const cut=[];
    for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];if((p[1]>m)===(q[1]>m))continue;const at=t=>p[0]+(q[0]-p[0])*(t-p[1])/(q[1]-p[1]);cut.push([at(m),at(a),at(b)])}
    cut.sort((x,y)=>x[0]-y[0]);for(let i=1;i<cut.length;i+=2)out.push([back(cut[i-1][1],a),back(cut[i][1],a),back(cut[i][2],b),back(cut[i-1][2],b)]);
  }
  return out;
}
/** Narożniki miejsca; u: kierunek auta, l: długość, w: szerokość. */
export const corners=({c,u,l,w},d=0)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>[c[0]+u[0]*i*(l/2-d)-u[1]*j*(w/2-d),c[1]+u[1]*i*(l/2-d)+u[0]*j*(w/2-d)]);
const overlap=(a,b)=>{const A=corners(a,.12),B=corners(b,.12);for(const q of [a.u,[-a.u[1],a.u[0]],b.u,[-b.u[1],b.u[0]]]){const x=A.map(p=>dot(p,q)),y=B.map(p=>dot(p,q));if(Math.max(...x)<=Math.min(...y)||Math.max(...y)<=Math.min(...x))return false}return true};
/** box: najmniejszy prostokąt {c,u,len,wid}; aisles: [{pts,half,main}] (main = alejka parkingowa); spaces: miejsca narysowane w mapie. */
export function stalls({ring,box,tags={},aisles=[],spaces=[],blocked=()=>false,most=900}){
  if(spaces.length>2)return spaces.map(s=>({...s,mapped:true}));
  const out=[],grid=new Map(),cell=p=>[Math.floor(p[0]/8),Math.floor(p[1]/8)],along=tags.orientation==='parallel';
  const put=s=>{
    if(out.length>=most||corners(s,.2).some(p=>!within(p[0],p[1],ring)))return;
    if([s.c,...corners(s,.25)].some(p=>aisles.some(a=>a.pts.some((q,i)=>i&&toSeg(p,a.pts[i-1],q)<a.half))))return;
    const [x,y]=cell(s.c);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(grid.get((x+i)+':'+(y+j))?.some(o=>overlap(o,s)))return;
    if(blocked(s))return;const k=x+':'+y;grid.has(k)?grid.get(k).push(s):grid.set(k,[s]);out.push(s);
  };
  for(const s of spaces)put(s);
  const own=aisles.some(a=>a.main)?aisles.filter(a=>a.main):aisles,step=along?6:2.5,deep=along?2.3:5;
  for(const a of own)for(let i=1;i<a.pts.length;i++){
    const p=a.pts[i-1],d=sub(a.pts[i],p),L=Math.hypot(...d);if(L<step)continue;const u=[d[0]/L,d[1]/L],n=[-u[1],u[0]],rest=(L%step)/2;
    for(const side of [1,-1])for(let s=rest+step/2;s<L;s+=step){const o=side*(a.half+deep/2+.1),c=[p[0]+u[0]*s+n[0]*o,p[1]+u[1]*s+n[1]*o];put(along?{c,u:[u[0]*side,u[1]*side],l:6,w:2.3}:{c,u:[n[0]*side,n[1]*side],l:5,w:2.5})}
  }
  if(own.length&&out.length>2||!box)return out;
  // bez alejek w mapie: rzędy wzdłuż dłuższego boku
  const u=box.u,v=[-u[1],u[0]],W=box.wid,flat=along||W<3.6,l=flat?6:Math.min(5,W-.1),w=flat?2.3:2.5,gap=flat?6:2.5,rows=[];
  if(W<8.5)rows.push(0);else for(let t=-W/2+l/2+.2,k=0;t<W/2-l/2;t+=k++%2?l+.1:l+6)rows.push(t);
  for(const t of rows)for(let s=-box.len/2+gap/2+.1;s<box.len/2-gap/2+.05;s+=gap)put({c:[box.c[0]+u[0]*s+v[0]*t,box.c[1]+u[1]*s+v[1]*t],u:flat?u:v,l,w});
  return out;
}
/** Jaka część miejsc jest zajęta. Umowne: danych na żywo nie ma. */
export const busyShare=(tags,hour)=>tags.access==='customers'||tags.shop?hour>=22||hour<6?.05:.42:tags.access==='private'?.3:.38;
