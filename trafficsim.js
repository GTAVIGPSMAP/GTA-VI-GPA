// Ruch uliczny: czysta symulacja (bez grafiki). To ozdoba sceny, nie prawdziwe dane o ruchu.
const key=p=>p[0].toFixed(1)+','+p[1].toFixed(1);
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function createSim(ways,random=Math.random,max=12){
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
  const place=c=>{const r=[-c.e.u[1],c.e.u[0]];c.p=[c.e.a[0]+c.e.u[0]*c.s+r[0]*c.e.lane,c.e.a[1]+c.e.u[1]*c.s+r[1]*c.e.lane];c.u=c.e.u};
  function spawn(me){
    for(let tries=0;tries<20&&edges.length;tries++){
      const e=edges[random()*edges.length|0],c={e,s:random()*e.len,v:7+random()*6,color:random()*8|0};place(c);
      const d=dist(c.p,me);
      if(d>35&&d<220&&!cars.some(o=>dist(o.p,c.p)<14)){cars.push(c);return}
    }
  }
  function step(dt,me){
    for(let i=cars.length-1;i>=0;i--){
      const c=cars[i];
      // nie wjeżdżamy w auto przed sobą ani w kierowcę
      const ahead=q=>{const dx=q[0]-c.p[0],dz=q[1]-c.p[1],f=dx*c.u[0]+dz*c.u[1];return f>0&&f<9&&Math.abs(dx*-c.u[1]+dz*c.u[0])<2};
      if(!ahead(me)&&!cars.some(o=>o!==c&&o.u[0]*c.u[0]+o.u[1]*c.u[1]>.5&&ahead(o.p)))c.s+=c.v*dt;
      while(c.s>c.e.len){
        const next=(from.get(key(c.e.b))||[]).filter(e=>e.u[0]*c.e.u[0]+e.u[1]*c.e.u[1]>-.5);
        if(!next.length){cars.splice(i,1);break}
        c.s-=c.e.len;c.e=next[random()*next.length|0];
      }
      if(cars[i]!==c)continue;
      place(c);if(dist(c.p,me)>260)cars.splice(i,1);
    }
    if(cars.length<max)spawn(me);
    return cars.filter(c=>dist(c.p,me)>6); // nie rysujemy auta „w” aucie kierowcy
  }
  return {step};
}
