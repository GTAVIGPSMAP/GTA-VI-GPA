// Odtwarza zapis przejazdu na tych samych regułach co aplikacja: node scripts/analiza_jazdy.mjs przejazd.json
import fs from 'node:fs';
import {createGlide} from '../motion.js';import {createOffRoute} from '../offroute.js';import {createGpsFilter} from '../gps.js';
const D=Math.PI/180,R=6378137,ride=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),hav=(a,b)=>Math.hypot((b[0]-a[0])*D*Math.cos(a[1]*D),(b[1]-a[1])*D)*R;
const line=c=>{const cum=[0];for(let i=1;i<c.length;i++)cum.push(cum[i-1]+hav(c[i-1],c[i]));return {coords:c,cum}};
const near=(l,p,from=0,to=1e9)=>{let b={d:1e9,at:0,bearing:0,point:p};const kx=Math.cos(p[1]*D)*D*R,ky=D*R;for(let i=1;i<l.coords.length;i++){if(l.cum[i]<from||l.cum[i-1]>to)continue;const a=l.coords[i-1],c=l.coords[i],ax=(a[0]-p[0])*kx,ay=(a[1]-p[1])*ky,dx=(c[0]-a[0])*kx,dy=(c[1]-a[1])*ky,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(ax+dx*t,ay+dy*t);if(d<b.d)b={d,at:l.cum[i-1]+(l.cum[i]-l.cum[i-1])*t,bearing:(Math.atan2(dx,dy)/D+360)%360,point:[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]}}return b};
const glide=createGlide(),away=createOffRoute(),ok=createGpsFilter(),routes=ride.e.filter(e=>e[1]==='trasa'&&e[2].line.length>1).map(e=>[e[0],line(e[2].line)]);let rejected=0,leaves=[],jumps=[],worst=0,along=0,cur=null,prev=null,g=ride.g;
for(let i=0;i<g.length;i++){
  const [t,x,y,acc,v,h,late]=g[i],ll=[x,y],r=routes.filter(q=>q[0]<=t).at(-1)?.[1]||null;if(r!==cur){cur=r;along=0;away.reset()}
  if(!ok({ll,accuracy:acc,t:t-late})){rejected++;continue}
  const n=r&&near(r,ll,along-80,along+400),s=n?away.sample({d:n.d,course:h<0?n.bearing:h,line:n.bearing,v:Math.max(0,v),acc,t}):{on:false};if(s.leave){leaves.push([(t/1000).toFixed(0)+' s',Math.round(n.d)+' m']);away.asked(t)}
  glide.fix({ll:s.on?n.point:ll,v:Math.max(0,v),heading:s.on?n.bearing:Math.max(0,h),t:t-late,now:t,...(s.on?{line:r,along:n.at,near:q=>near(r,q,n.at-150,n.at+150)}:{})});
  const steps=Math.min(120,Math.round(((g[i+1]?.[0]??t+1000)-t)/16.7));for(let k=0;k<steps;k++){const q=glide.step(1/60);if(!q)break;if(prev){const d=hav(prev,q.at);worst=Math.max(worst,d);if(d>1.2+Math.max(0,v)/60*2.2)jumps.push([(t/1000).toFixed(0)+' s',d.toFixed(1)+' m'])}prev=q.at}
  if(glide.along!==null)along=glide.along;
}
const gaps=g.slice(1).map((q,i)=>q[0]-g[i][0]),f=ride.f;
console.log(JSON.stringify({wersja:ride.w,odczyty:g.length,odrzucone:rejected,km:+ride.km.toFixed(1),przerwyPonad3s:gaps.filter(x=>x>3000).length,najdluzszaPrzerwa_s:Math.max(0,...gaps)/1000,dokladnosc_m:{typowa:[...g].map(q=>q[3]).sort((a,b)=>a-b)[g.length>>1],najgorsza:Math.max(...g.map(q=>q[3]))},opoznienie_ms:[...g].map(q=>q[6]).sort((a,b)=>a-b)[g.length>>1],najwiekszySkokWKlatce_m:+worst.toFixed(2),skoki:jumps.slice(0,20),zjazdy:leaves,zdarzenia:ride.e.filter(e=>e[1]!=='trasa').map(e=>[(e[0]/1000).toFixed(0)+' s',e[1],e[2]]).slice(0,80),przeliczenia:routes.length,klatki:{srednio_ms:Math.round(f.reduce((s,q)=>s+q[1],0)/(f.length||1)),najgorsza_ms:Math.max(0,...f.map(q=>q[2])),zaciecia:f.reduce((s,q)=>s+q[3],0),najwolniej:[...f].sort((a,b)=>b[1]-a[1]).slice(0,5)}},null,1));
