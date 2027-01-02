// Stacje paliw: gdzie pod wiatą stoją dystrybutory. Obrys wiaty i dojazdy są z mapy, liczba i rozstaw wysepek typowe (mapa ich nie zna).
const toSeg=(p,a,b)=>{const d=[b[0]-a[0],b[1]-a[1]],t=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]*d[0]+d[1]*d[1]||1)));return Math.hypot(p[0]-a[0]-d[0]*t,p[1]-a[1]-d[1]*t)};
/** Wymiary wiaty wzdłuż kierunku jazdy u i w poprzek. */
const span=(ring,c,u)=>{const v=[-u[1],u[0]];let a=0,b=0;for(const p of ring){a=Math.max(a,Math.abs((p[0]-c[0])*u[0]+(p[1]-c[1])*u[1]));b=Math.max(b,Math.abs((p[0]-c[0])*v[0]+(p[1]-c[1])*v[1]))}return [a*2,b*2]};
/** Kierunek przejazdu pod wiatą: droga, która pod nią wchodzi, a bez niej dłuższy bok. ways: [{pts,half}] */
export function driveDir(ring,box,ways){
  let best=null;const R=Math.min(box.len,box.wid)/2+1.5;
  for(const w of ways)for(let i=1;i<w.pts.length;i++){const a=w.pts[i-1],b=w.pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<2)continue;const d=toSeg(box.c,a,b);if(d<R&&(!best||d<best.d))best={d,u:[(b[0]-a[0])/l,(b[1]-a[1])/l]}}
  if(!best)return box.u;
  const k=Math.abs(best.u[0]*box.u[0]+best.u[1]*box.u[1]);return k>.7?box.u:[-box.u[1],box.u[0]]; // równo z wiatą
}
/** → {u, slab:[4 narożniki], rows:[{c,len,pumps:[[x,z]...]}]}; null, gdy dach jest za mały na stację. */
export function forecourt({ring,box,ways=[],blocked=()=>false}){
  const size=box.len*box.wid;if(size<34||Math.min(box.len,box.wid)<4.2)return null;
  const u=driveDir(ring,box,ways),v=[-u[1],u[0]],c=box.c,[L,W]=span(ring,c,u),P=(s,t)=>[c[0]+u[0]*s+v[0]*t,c[1]+u[1]*s+v[1]*t];
  const near=ways.filter(w=>w.pts.some((p,i)=>i&&toSeg(c,w.pts[i-1],p)<Math.hypot(L,W)/2+4)),lane=(s,t)=>Math.min(9,...near.map(w=>{let m=9;for(let i=1;i<w.pts.length;i++)m=Math.min(m,toSeg(P(s,t),w.pts[i-1],w.pts[i]));return m}));
  const n=Math.max(1,Math.min(6,Math.round(W/8))),k=L<9.5?1:L<17?2:3,gap=k>1?Math.min(6.5,(L-3)/k+.6):0,rows=[];
  for(let i=0;i<n;i++){
    let t=(i+.5)*W/n-W/2;
    // wysepka nie stoi na środku przejazdu: odsuwa się o najwyżej 2,4 m
    const clear=x=>{let m=9;for(let j=0;j<k;j++)m=Math.min(m,lane((j-(k-1)/2)*gap,x));return m};
    if(clear(t)<1.9){const o=[-2.4,2.4,-1.8,1.8].map(d=>({x:t+d,m:clear(t+d)})).filter(q=>Math.abs(q.x)<W/2-.6).sort((a,b)=>b.m-a.m)[0];if(o&&o.m>clear(t))t=o.x}
    const pumps=[];for(let j=0;j<k;j++){const p=P((j-(k-1)/2)*gap,t);if(!blocked(p))pumps.push(p)}
    if(pumps.length)rows.push({c:P(0,t),len:(k-1)*gap+2.6,pumps});
  }
  const a=L/2+3.5,b=W/2+3.5;return {u,slab:[P(-a,-b),P(a,-b),P(a,b),P(-a,b)],rows};
}
/** Model wysepki. box(c,u,długość wzdłuż u,szerokość,y0,y1,kolor), limb(p,q,r0,r1,kolor,n) */
export function drawIsland(row,u,b,box,limb){
  const v=[-u[1],u[0]],at=(c,s,t)=>[c[0]+u[0]*s+v[0]*t,c[1]+u[1]*s+v[1]*t];
  box(row.c,u,row.len,1.1,.03,.2,'#c4c2bc');
  for(const e of [-1,1]){const q=at(row.c,e*(row.len/2+.25),0);box(q,u,.14,.9,.03,.95,'#e0b400')} // barierka ochronna
  for(const p of row.pumps){
    box(p,u,1.15,.52,.2,1.95,'#e6e7e6');box(p,u,1.19,.56,1.95,2.25,b.band);box(p,u,1.19,.56,.2,.42,b.band);
    for(const s of [-1,1]){
      box(at(p,0,s*.27),u,.62,.02,1.3,1.68,'#14191d');box(at(p,0,s*.275),u,.5,.02,1.36,1.46,'#b9d7c4'); // wyświetlacz
      for(const d of [-.3,-.1,.1,.3]){const q=at(p,d,s*.3);box(q,u,.07,.07,.86,1.12,['#1d1f21','#2a7d3f','#1d1f21','#c9a21a'][Math.round((d+.3)/.2)])} // pistolety
      for(const d of [-.62,.62]){const h=at(p,d,s*.16),g=at(p,d*1.12,s*.3),m=at(p,d*.5,s*.34);limb([h[0],1.9,h[1]],[g[0],.5,g[1]],.022,.022,'#1b1d1f',5);limb([g[0],.5,g[1]],[m[0],.95,m[1]],.022,.022,'#1b1d1f',5)} // węże
    }
  }
}
