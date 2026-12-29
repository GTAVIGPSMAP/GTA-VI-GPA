// Ruch uliczny: czysta symulacja (bez grafiki). To ozdoba sceny, nie prawdziwe dane o ruchu.
const key=p=>p[0].toFixed(1)+','+p[1].toFixed(1);
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const toSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)};
const side=(a,b,c)=>Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
const gap=(a,b,c,d)=>side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0?0:Math.min(toSeg(a,c,d),toSeg(b,c,d),toSeg(c,a,b),toSeg(d,a,b));
// prostokąty aut zachodzą na siebie (z zapasem), liczone w układzie auta a
const overlap=(p,u,o)=>{const dx=o.p[0]-p[0],dz=o.p[1]-p[1],along=Math.abs(dx*u[0]+dz*u[1]),across=Math.abs(dz*u[0]-dx*u[1]),cross=Math.abs(o.u[0]*u[1]-o.u[1]*u[0])>.5;return along<5.6&&across<(cross?3.6:2.1)};
export function createSim(ways,random=Math.random,max=8,routeGap=10){
  // odcinki skierowane zgodnie z dozwolonym kierunkiem
  const edges=[],from=new Map();
  for(const w of ways)for(let i=1;i<w.pts.length;i++){
    const dirs=w.oneway?[w.reversed?-1:1]:[1,-1];
    for(const d of dirs){
      const a=d>0?w.pts[i-1]:w.pts[i],b=d>0?w.pts[i]:w.pts[i-1],len=dist(a,b);if(len<1)continue;
      const e={a,b,len,u:[(b[0]-a[0])/len,(b[1]-a[1])/len],lane:w.oneway?((w.lanes||1)>1?w.w/4:0):w.w/4};
      edges.push(e);const k=key(a);from.has(k)?from.get(k).push(e):from.set(k,[e]);
    }
  }
  const cars=[];
  let route=null,taken=new Map();
  // twarda reguła: odcinek przy aktywnej trasie (albo ją przecinający) jest zamknięty
  const closed=e=>{
    if(!route)return false;
    let v=taken.get(e);
    if(v===undefined){v=route.some((p,i)=>i&&gap(e.a,e.b,route[i-1],p)<routeGap);taken.set(e,v)}
    return v;
  };
  const at=(e,s)=>[e.a[0]+e.u[0]*s-e.u[1]*e.lane,e.a[1]+e.u[1]*s+e.u[0]*e.lane];
  function spawn(me){
    for(let tries=0;tries<20&&edges.length;tries++){
      const e=edges[random()*edges.length|0];if(closed(e))continue;
      const s=random()*e.len,c={e,s,v:7+random()*6,color:random()*8|0,p:at(e,s),u:e.u,wait:0};
      const d=dist(c.p,me);
      if(d>35&&d<220&&!cars.some(o=>dist(o.p,c.p)<14)){cars.push(c);return}
    }
  }
  /** me: [x,z] kierowcy; path: punkty aktywnej trasy w tym samym układzie albo null */
  function step(dt,me,path=null){
    if(path!==route){route=path;taken=new Map()}
    for(let i=cars.length-1;i>=0;i--){
      const c=cars[i];
      if(closed(c.e)){cars.splice(i,1);continue}
      let e=c.e,s=c.s+c.v*dt,dead=false;
      while(s>e.len){
        const next=(from.get(key(e.b))||[]).filter(n=>n.u[0]*e.u[0]+n.u[1]*e.u[1]>-.5&&!closed(n));
        if(!next.length){dead=true;break}
        s-=e.len;e=next[random()*next.length|0];
      }
      if(dead){cars.splice(i,1);continue}
      const p=at(e,s),dx=me[0]-c.p[0],dz=me[1]-c.p[1],front=dx*c.u[0]+dz*c.u[1];
      // stoimy przed kierowcą i przed każdym autem, w które byśmy wjechali
      const blocked=(front>0&&front<9&&Math.abs(dz*c.u[0]-dx*c.u[1])<2)||cars.some(o=>o!==c&&overlap(p,e.u,o)&&dist(p,o.p)<dist(c.p,o.p));
      if(blocked){c.wait+=dt;if(c.wait>5)cars.splice(i,1);continue} // zakleszczenie: auto znika
      c.wait=0;c.e=e;c.s=s;c.p=p;c.u=e.u;
      if(dist(p,me)>260)cars.splice(i,1);
    }
    if(cars.length<max)spawn(me);
    return cars.filter(c=>dist(c.p,me)>6); // nie rysujemy auta „w” aucie kierowcy
  }
  return {step};
}
