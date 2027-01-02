// Pasy ruchu: ile ich jest w kierunku jazdy i na którym powinno być auto. Czysta logika, bez mapy i three.js.
const D=Math.PI/180,R=6378137,list=v=>v?v.split('|').map(s=>s.split(';')):null;
/** Pasy z tagów OSM. fwd/back = liczba pasów zgodnie z kierunkiem linii i przeciwnie; turn* = strzałki od lewej do prawej. */
/** turn:lanes opisuje też pasy rowerowe; na jezdni aut ich nie ma, więc wypadają z listy. */
function carLanes(t,key,turns){
  if(!turns)return turns;const [,side='']=key.match(/^turn:lanes(:.+)?$/),row=k=>(t[k+':lanes'+side]||'').split('|'),bike=row('bicycle'),cars=row('vehicle'),any=row('access'),n=turns.length;
  const out=turns.filter((_,i)=>!(bike.length===n&&bike[i]==='designated'&&(cars.length!==n||cars[i]!=='yes')||cars.length===n&&cars[i]==='no'&&bike.length===n&&/yes|designated/.test(bike[i])||any.length===n&&any[i]==='no'&&bike.length===n&&bike[i]==='designated'));return out.length?out:turns;
}
export function laneInfo(t,{lanes,oneway}){
  const n=k=>parseInt(t[k],10)||0,against=t.oneway==='-1',get=k=>carLanes(t,k,list(t[k])),turnF=t['turn:lanes:forward']?get('turn:lanes:forward'):oneway&&!against?get('turn:lanes'):list(''),turnB=t['turn:lanes:backward']?get('turn:lanes:backward'):against?get('turn:lanes'):list('');
  if(oneway)return {fwd:against?0:lanes,back:against?lanes:0,turnF,turnB};
  let fwd=n('lanes:forward')||turnF?.length||0,back=n('lanes:backward')||turnB?.length||0;
  if(!fwd&&back)fwd=lanes-back;if(!back&&fwd)back=lanes-fwd;
  // nieparzysta liczba bez opisu: nie wiadomo, czyj jest środkowy, więc liczymy go obu stronom
  if(!(fwd>0))fwd=Math.ceil(lanes/2);if(!(back>0))back=Math.ceil(lanes/2);
  return {fwd:Math.min(fwd,lanes),back:Math.min(back,lanes),turnF,turnB};
}
/** Odsunięcie w prawo od osi jezdni. want: 'left' | 'right' | 'through' */
export function laneOffset(road,reversed=false,want='through'){
  if(road.service||road.lanes<2)return 0;
  const W=road.laneW||road.w,m=(road.mid||0)*(reversed?-1:1),lw=W/road.lanes,count=Math.max(1,(reversed?road.back:road.fwd)||(road.oneway?road.lanes:Math.ceil(road.lanes/2)));
  if(typeof want==='object'){ // pas znany z opisu skrzyżowania; na węższej drodze przed nim ten sam skraj
    const left=want.count-1-want.right,k=want.count===count?want.right:left<want.right?count-1-Math.min(left,count-1):Math.min(want.right,count-1);return m+W/2-lw*(k+.5);
  }
  const turns=reversed?road.turnB:road.turnF;let i=want==='left'?count-1:0; // i liczone od prawej krawędzi
  if(turns&&turns.length===count){
    const ok=a=>want==='left'?a.some(x=>/^(left|sharp_left|reverse)$/.test(x)):want==='right'?a.some(x=>/^(right|sharp_right)$/.test(x)):a.some(x=>/^(through|none|)$/.test(x));
    for(let k=0;k<count;k++)if(ok(turns[count-1-k])){i=k;break}
  }
  return m+W/2-lw*(i+.5);
}
/** Który pas zająć na danym metrze trasy: przed skrętem w lewo lewy, poza tym prawy. */
export function wantAt(steps,at,reach=130){
  const s=steps?.find(q=>q.at>at-4&&q.maneuver.type!=='depart');if(!s||s.at-at>reach||/roundabout|rotary|arrive|continue|new name/.test(s.maneuver.type)&&!/^(sharp )?(left|right)$|uturn/.test(s.maneuver.modifier||''))return 'through';
  const m=s.maneuver.modifier||'';return /roundabout|rotary|arrive/.test(s.maneuver.type)?'through':/^(sharp )?left$|uturn/.test(m)?'left':/^(sharp )?right$/.test(m)?'right':'through';
}
/** Wyszukiwanie jezdni pod trasą. find(punkt, kierunek w stopniach, want) → przesunięcie w prawo od punktu do środka pasa. */
export function createLaneFinder(roads){
  if(!roads.length)return ()=>null;
  const o=roads[0].a,kx=Math.cos(o[1]*D)*D*R,ky=D*R,C=40,grid=new Map(),xy=p=>[(p[0]-o[0])*kx,(p[1]-o[1])*ky];
  for(const r of roads){
    const a=xy(r.a),b=xy(r.b),s={r,a,b},n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/20)),seen=new Set();
    for(let i=0;i<=n;i++){const k=Math.floor((a[0]+(b[0]-a[0])*i/n)/C)+':'+Math.floor((a[1]+(b[1]-a[1])*i/n)/C);if(!seen.has(k)){seen.add(k);grid.has(k)?grid.get(k).push(s):grid.set(k,[s])}}
  }
  return (p,heading,want,prev=null)=>{
    const [x,y]=xy(p),h=heading*D,ux=Math.sin(h),uy=Math.cos(h),cx=Math.floor(x/C),cy=Math.floor(y/C);let best=null;
    for(const i of [-1,0,1])for(const j of [-1,0,1])for(const s of grid.get((cx+i)+':'+(cy+j))||[]){
      const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],l=Math.hypot(dx,dy);if(l<.1)continue;
      const along=(dx*ux+dy*uy)/l;if(Math.abs(along)<.9)continue;
      const reversed=along<0;if(s.r.oneway&&!(reversed?s.r.back:s.r.fwd))continue;
      const t=Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/(l*l))),vx=s.a[0]+dx*t-x,vy=s.a[1]+dy*t-y,d=Math.hypot(vx,vy),rise=(s.r.ha||0)+((s.r.hb||0)-(s.r.ha||0))*t,cost=d+(s.r.service?3:0)+(prev===null?0:Math.abs(rise-prev)*1.5); // na wiadukcie trzymamy się tego samego poziomu
      if(d<9&&(!best||cost<best.cost))best={cost,s,reversed,rise,side:vx*uy-vy*ux};
    }
    return best&&{side:best.side,reversed:best.reversed,shift:best.side+laneOffset(best.s.r,best.reversed,want),lift:best.rise,road:best.s.r};
  };
}
/** Uzupełnia luki najbliższą wartością i wygładza zmiany pasa (okno w próbkach). */
export function smoothShifts(raw,fallback,win=5){
  let v=raw.slice(),last=null;
  for(let i=0;i<v.length;i++)if(v[i]==null)v[i]=last;else last=v[i];
  last=null;for(let i=v.length-1;i>=0;i--)if(v[i]==null)v[i]=last;else last=v[i];
  v=v.map(x=>x??fallback);
  for(let k=0;k<2;k++)v=v.map((_,i)=>{let s=0,n=0;for(let j=Math.max(0,i-win);j<=Math.min(v.length-1,i+win);j++){s+=v[j];n++}return s/n});
  return v;
}
/** Łamana odsunięta o zmienną odległość, bez pętli na ostrych zakrętach. pts w układzie [x wschód, z południe]. */
export function shiftPath(pts,shifts){
  const out=[],keep=[];
  pts.forEach((p,i)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=[(b[0]-a[0])/l,(b[1]-a[1])/l],q=[p[0]-u[1]*shifts[i],p[1]+u[0]*shifts[i]],e=out.at(-1);
    if(e&&(q[0]-e[0])*u[0]+(q[1]-e[1])*u[1]<.8)return;
    // punkt za zakrętem leży przed końcem poprzedniej prostej: skracamy ją
    while(out.length>1){const e1=out.at(-1),e0=out.at(-2);if((q[0]-e1[0])*(e1[0]-e0[0])+(q[1]-e1[1])*(e1[1]-e0[1])>=0)break;out.pop();keep.pop()}
    out.push(q);keep.push(i);
  });
  return {pts:out,keep};
}
