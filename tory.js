// Tory tramwajowe i kolejowe, sieć trakcyjna i perony: kafle gałęzi polska-tory (scripts/tory.py).
// Przebieg toru, peron i zaznaczone słupy są z mapy. Podsypka, podkłady i pozostałe słupy są typowe dla rodzaju toru.
export const trackPoints=o=>{const P=o[2],out=[];for(let i=0;i<P.length;i++){out.push(P[i]);if(i)for(const t of [.25,.5,.75])out.push([P[i-1][0]+(P[i][0]-P[i-1][0])*t,P[i-1][1]+(P[i][1]-P[i-1][1])*t])}return out};
const key=p=>Math.round(p[0]*5)+','+Math.round(p[1]*5),len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
/** Łamana zagęszczona do step metrów: [[x,z,droga]...]. */
export function dense(P,step,before=null,after=null){ // before, after: sąsiednie punkty na torze, z którym ten się łączy
  const Q=P.filter((p,i)=>!i||len(p,P[i-1])>.05);if(Q.length<2)return Q.map(p=>[...p,0]);
  // łuk przez punkty mapy (Hermite): szyny nie mają załamań
  const T=Q.map((p,i)=>{const a=Q[i-1]||before||p,b=Q[i+1]||after||p,l=len(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}),out=[[...Q[0],0]];let s=0;
  for(let i=1;i<Q.length;i++){
    const a=Q[i-1],b=Q[i],l=len(a,b),d=[(b[0]-a[0])/l,(b[1]-a[1])/l],u=T[i-1],v=T[i],turn=Math.min(u[0]*d[0]+u[1]*d[1],v[0]*d[0]+v[1]*d[1]),n=Math.max(1,Math.ceil(l/(turn>.9998?step*2:turn>.9985?step*.8:step*.4)));
    for(let k=1;k<=n;k++){const t=k/n,m=turn>.8?l:0,A=t*t*(3-2*t),B=t*(1-t)*(1-t)*m,C=t*t*(t-1)*m,q=k===n?b:[a[0]+(b[0]-a[0])*A+u[0]*B+v[0]*C,a[1]+(b[1]-a[1])*A+u[1]*B+v[1]*C],w=out.at(-1);s+=len(w,q);out.push([q[0],q[1],s])}
  }
  return out;
}
/** Wysokość torów przy wiaduktach: nasyp opada od przyczółka (spadek up), a przy przejeździe przez ulicę tor jest na ziemi.
    tracks: [{D: punkty}], ends: [[punkt, wysokość]], low(p): czy tu jest ulica na ziemi. Dopisuje D[i][3]. */
export function trackHeights(tracks,ends,low,up=.022,down=.05){
  const N=new Map(),id=p=>{const k=key(p);if(!N.has(k))N.set(k,{k,to:[],h:0,c:1e9});return N.get(k)};
  for(const t of tracks){let was=null;for(const p of t.D){const n=id(p);p.n=n;if(was&&was!==n){const l=len(p,was.p);was.to.push([n,l]);n.to.push([was,l])}n.p=p;was=n}}
  const spread=(seeds,better,step)=>{let Q=seeds;while(Q.length){const next=new Set();for(const n of Q)for(const [m,l] of n.to)if(better(n,m,l)){step(n,m,l);next.add(m)}Q=[...next]}};
  const start=[];for(const [p,h] of ends){let best=null,d=3;for(const n of N.values()){const q=len(n.p,p);if(q<d){d=q;best=n}}if(best&&h>best.h){best.h=h;start.push(best)}}
  if(!start.length){for(const t of tracks)for(const p of t.D)p[3]=0;return}
  spread(start,(n,m,l)=>n.h-l*up>m.h+.01,(n,m,l)=>{m.h=n.h-l*up});
  const cross=[...N.values()].filter(n=>n.h>0&&low(n.p));for(const n of cross)n.c=0;
  spread(cross,(n,m,l)=>n.c+l*down<m.c-.01&&m.h>0,(n,m,l)=>{m.c=n.c+l*down});
  for(const t of tracks)for(const p of t.D)p[3]=Math.max(0,Math.min(p.n.h,p.n.c));
}
const BED={k:[1.75,.1,'#77716a'],w:[1.3,.08,'#7a746b'],t:[1.45,.07,'#827c73']},GAUGE={k:.72,w:.45,t:.72};
/** big: duża siatka (widać z daleka), small(x,z): siatka szczegółów z bliska; street(p): jezdnia na ziemi; house(p): budynek; deck: końce wiaduktów. */
export function drawTracks(list,{XZ,big,small,street,house,ends=[],reach=560}){
  const tips=new Map(),tip=(p,n)=>{const k=key(p);tips.has(k)?tips.get(k).push([p,n]):tips.set(k,[[p,n]])};
  const beyond=(p,n)=>{let best=null,c=-.9;for(const [q,m] of tips.get(key(p))||[]){if(m===n)continue;const k=((m[0]-p[0])*(n[0]-p[0])+(m[1]-p[1])*(n[1]-p[1]))/(len(m,p)*len(n,p)||1);if(k<c){c=k;best=m}}return best}; // tylko tor, który biegnie dalej prosto
  const stats={tory:0,slupy:0,podklady:0,perony:0},T=[],masts=[];
  const L=list.map(([kind,f,P])=>{const Q=P.map(q=>XZ(q[0],q[1]));if(/[tkw]/.test(kind)&&Q.length>1){tip(Q[0],Q[1]);tip(Q.at(-1),Q.at(-2))}return [kind,f,Q]});
  for(const [kind,f,Q] of L){
    if(kind==='m'){masts.push(Q[0]);continue}if(kind==='p'){platform(Q,f);continue}
    if(f.u||f.b||Q.length<2)continue; // tunel; tor na wiadukcie rysuje city.js razem z płytą
    T.push({kind,f,D:dense(Q,5,beyond(Q[0],Q[1]),beyond(Q.at(-1),Q.at(-2))).filter((p,i,a)=>Math.hypot(p[0],p[1])<reach+40||i&&Math.hypot(a[i-1][0],a[i-1][1])<reach)});
  }
  function platform(Q,f){
    const c=Q.reduce((s,p)=>[s[0]+p[0]/Q.length,s[1]+p[1]/Q.length],[0,0]);if(Math.hypot(...c)>420)return;
    if(f.a&&Q.length>3){const r=Q.slice(0,-1);if(house(c))return;big.prism(r,0,.34,'#8d8981','#aaa69d');stats.perony++;return}
    for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],l=len(a,b);if(l<1||street(a)&&street(b))continue;big.box((a[0]+b[0])/2,(a[1]+b[1])/2,[(b[0]-a[0])/l,(b[1]-a[1])/l],l,2,0,.3,'#a29e95');stats.perony++}
  }
  const tracks=T.filter(t=>t.D.length>1);trackHeights(tracks,ends,street);
  // siatka punktów: gdzie jest inny tor (słup nie może stać między szynami)
  const G=new Map(),g=p=>Math.floor(p[0]/6)+','+Math.floor(p[1]/6);for(const t of tracks)for(const p of t.D){const k=g(p);G.has(k)?G.get(k).push([p,t]):G.set(k,[[p,t]])}
  const clear=(p,r)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const [q] of G.get(g([p[0]+i*6,p[1]+j*6]))||[])if(len(p,q)<r)return false;return true};
  const side=(a,b)=>{const l=len(a,b)||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]};
  const wire='#3b3f44',steel='#a9adb0';let sleepers=0;
  const mast=(p,n,h,kind)=>{ // słup z wysięgnikiem nad tor; n w stronę toru
    const u=[n[0],n[1]],d=p.d,y=h+(kind==='k'?5.6:5.5),m=small(p[0],p[1]),c=kind==='k'?'#7b8288':'#4f565c';m.dy=h;
    m.box(p[0],p[1],u,.24,.24,0,kind==='k'?7.6:7,c);m.dy=0;m.box(p[0]+u[0]*d/2,p[1]+u[1]*d/2,u,d+.3,.07,y+.5,y+.57,c);m.box(p[0]+u[0]*d*.55,p[1]+u[1]*d*.55,u,d*.9,.04,y+.02,y+.06,c);stats.slupy++;
  };
  for(const t of tracks){
    const {D,kind,f}=t,[half,top,bed]=BED[kind],w=GAUGE[kind],S=D.map((p,i)=>side(D[Math.max(0,i-1)],D[Math.min(D.length-1,i+1)])),on=D.map(p=>p[3]<.3&&street(p));stats.tory++;
    const at=(i,o,y)=>[D[i][0]+S[i][0]*o,y+D[i][3],D[i][1]+S[i][1]*o],power=kind==='t'||f.e;
    for(let i=1;i<D.length;i++){
      const a=i-1,b=i;if(Math.hypot(D[i][0],D[i][1])>reach)continue;const inStreet=on[a]||on[b],high=Math.max(D[a][3],D[b][3]);
      if(inStreet||f.g)for(const s of [-1,1]){const y=.1; // szyna rowkowa równo z jezdnią albo trawą
        big.quad(at(a,s*w-.035,y),at(a,s*w+.035,y),at(b,s*w+.035,y),at(b,s*w-.035,y),steel);big.quad(at(a,s*w-s*.04,y-.004),at(a,s*w-s*.1,y-.004),at(b,s*w-s*.1,y-.004),at(b,s*w-s*.04,y-.004),'#1b1c1e')}
      else{
        big.quad(at(a,-half+.3,top),at(a,half-.3,top),at(b,half-.3,top),at(b,-half+.3,top),bed);
        for(const s of [-1,1]){
          if(high>.25)big.quad(at(a,s*(half-.3),top),[...foot(a,s)],[...foot(b,s)],at(b,s*(half-.3),top),'#55603f'); // skarpa nasypu
          else big.quad(at(a,s*(half-.3),top),at(a,s*half,.03),at(b,s*half,.03),at(b,s*(half-.3),top),'#6a645d');
          big.quad(at(a,s*w-.036,top+.1),at(a,s*w+.036,top+.1),at(b,s*w+.036,top+.1),at(b,s*w-.036,top+.1),steel);
          for(const e of [-.036,.036])big.quad(at(a,s*w+e,top),at(a,s*w+e,top+.1),at(b,s*w+e,top+.1),at(b,s*w+e,top),'#6b4f3f');
        }
      }
      if(power){const y=kind==='k'?5.6:5.5;big.quad(at(a,-.011,y),at(a,.011,y),at(b,.011,y),at(b,-.011,y),wire);big.quad(at(a,0,y-.011),at(a,0,y+.011),at(b,0,y+.011),at(b,0,y-.011),wire);if(kind==='k')big.quad(at(a,0,y+1.1),at(a,0,y+1.13),at(b,0,y+1.13),at(b,0,y+1.1),wire)}
    }
    function foot(i,s){const o=half+D[i][3]*1.4,p=at(i,s*o,0);p[1]=.02;return p}
    // podkłady tylko blisko środka, sam wierzch
    if(!f.g)for(let i=1,s=.3;i<D.length&&sleepers<7000;i++){const a=D[i-1],b=D[i],l=b[2]-a[2];if(Math.hypot(b[0],b[1])>230||on[i]||on[i-1]){s=b[2]+.3;continue}
      const u=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=S[i];for(;s<b[2];s+=.65){const q=(s-a[2])/l;if(q<0)continue;const x=a[0]+(b[0]-a[0])*q,z=a[1]+(b[1]-a[1])*q,y=a[3]+(b[3]-a[3])*q+top+.012,e=kind==='w'?.75:1.25,v=(k,o)=>[x+u[0]*k+n[0]*o,y,z+u[1]*k+n[1]*o];small(x,z).quad(v(-.12,-e),v(.12,-e),v(.12,e),v(-.12,e),'#8f8a82');sleepers++}}
    if(!power)continue;
    // słupy: najpierw te z mapy, a gdzie ich nie zaznaczono, typowy odstęp
    const gap=kind==='k'?55:32;let next=gap*.4;
    for(let i=1;i<D.length-1;i++){if(D[i][2]<next||Math.hypot(D[i][0],D[i][1])>420)continue;if(masts.some(m=>len(m,D[i])<85)){next=D[i][2]+20;continue}
      let ok=false;for(const [s,d] of [[1,2.7],[-1,2.7],[1,3.6],[-1,3.6],[1,5],[-1,5]]){const p=[D[i][0]+S[i][0]*s*d,D[i][1]+S[i][1]*s*d];if(!clear(p,1.9)||street(p)||house(p))continue;p.d=d;mast(p,[-S[i][0]*s,-S[i][1]*s],D[i][3],kind);ok=true;break}
      next=D[i][2]+(ok?gap:6)}
  }
  for(const p of masts){if(Math.hypot(...p)>420)continue;let best=null,d=8;for(let i=-2;i<3;i++)for(let j=-2;j<3;j++)for(const [q,t] of G.get(g([p[0]+i*6,p[1]+j*6]))||[]){const l=len(p,q);if(l<d){d=l;best=[q,t]}}if(!best||d<.8)continue;const m=[...p];m.d=d;mast(m,[(best[0][0]-p[0])/d,(best[0][1]-p[1])/d],best[0][3],best[1].kind)}
  stats.podklady=sleepers;stats.near=p=>{let b=null;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const [q] of G.get(g([p[0]+i*6,p[1]+j*6]))||[]){const l=len(p,q);if(!b||l<b.d)b={d:l,h:q[3]}}return b};
  return stats;
}
