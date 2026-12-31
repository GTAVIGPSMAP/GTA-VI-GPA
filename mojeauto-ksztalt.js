// Bryła z obrysu: śledzi krawędź auta na zdjęciu i zamienia ją na krzywe nadwozia. Sama matematyka, bez ekranu i bez three.js.
import {spline,sideFromWheels} from './mojeauto.js?v=82';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),soft=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
/** Wartość krzywej [[t,y]] w punkcie t, odcinkami prosto. */
export const lerpAt=(p,t)=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<=p[i][0]){const a=p[i-1],b=p[i],d=b[0]-a[0];return d>0?a[1]+(b[1]-a[1])*(t-a[0])/d:b[1]}return p.at(-1)[1]};
/** Punkty co stałą odległość wzdłuż łamanej. */
export function resample(line,n){
  const L=[0];for(let i=1;i<line.length;i++)L.push(L[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const out=[];let j=1;
  for(let i=0;i<n;i++){const s=L.at(-1)*i/(n-1);while(j<line.length-1&&L[j]<s)j++;const d=L[j]-L[j-1]||1,k=(s-L[j-1])/d;out.push([0,1].map(q=>line[j-1][q]+(line[j][q]-line[j-1][q])*k))}return out;
}
/** Dopasowuje łamaną do krawędzi auta. line: przybliżony obrys w pikselach, wnętrze auta po prawej stronie kierunku (y w dół). reach: jak daleko szukać. fixed(i): stacje, których nie wolno ruszać.
    W każdej stacji ocenia kontrast między środkiem a tłem i zgodność z lakierem, a potem wybiera najgładszą dobrą drogę (programowanie dynamiczne). */
export function traceEdge(data,w,h,line,{reach,paint=null,n=96,hold=[]}={}){
  const P=resample(line,n),step=Math.max(1,reach/22),K=Math.round(reach/step),N=2*K+1,at=(x,y)=>{const i=((clamp(Math.round(y),0,h-1))*w+clamp(Math.round(x),0,w-1))*4;return [data[i],data[i+1],data[i+2]]},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/441,
    hue=c=>{const m=Math.max(...c,1);return c.map(v=>v/m*160)},pc=paint&&hue(paint),nor=P.map((p,i)=>{const a=P[Math.max(0,i-2)],b=P[Math.min(n-1,i+2)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[1]-a[1])/d,-(b[0]-a[0])/d]}); // na zewnątrz
  const cost=P.map((p,i)=>{const row=[];for(let k=-K;k<=K;k++){const x=p[0]+nor[i][0]*k*step,y=p[1]+nor[i][1]*k*step,avg=s=>{const o=[0,0,0];for(const q of [.6,1.5,2.6]){const c=at(x+nor[i][0]*s*q*step,y+nor[i][1]*s*q*step);for(let j=0;j<3;j++)o[j]+=c[j]/3}return o},a=avg(-1),b=avg(1);
      const off=x<1||y<1||x>w-2||y>h-2?1:0,like=pc?Math.max(0,1-dist(hue(a),pc)*3.2)-Math.max(0,1-dist(hue(b),pc)*3.2):0,held=hold.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<reach*.35)?.09*Math.abs(k):0;
      row.push(-Math.min(.45,dist(a,b)*1.6)-.35*like+.18*(k/K)**2+off+held)}return row});
  const best=[cost[0].slice()],from=[];for(let i=1;i<n;i++){const r=[],f=[];for(let k=0;k<N;k++){let m=1e9,q=k;for(let d=-3;d<=3;d++){const j=k+d;if(j<0||j>=N)continue;const c=best[i-1][j]+.05*d*d;if(c<m){m=c;q=j}}r.push(m+cost[i][k]);f.push(q)}best.push(r);from.push(f)}
  let k=best.at(-1).indexOf(Math.min(...best.at(-1)));const off=Array(n);for(let i=n-1;i>=0;i--){off[i]=(k-K)*step;if(i)k=from[i-1][k]}
  const sm=off.map((_,i)=>{const a=off.slice(Math.max(0,i-1),i+2);return a.sort((x,y)=>x-y)[a.length>>1]}).map((_,i,a)=>{let s=0,c=0;for(let j=Math.max(0,i-1);j<=Math.min(n-1,i+1);j++){s+=a[j];c++}return s/c});
  const pts=P.map((p,i)=>[p[0]+nor[i][0]*sm[i],p[1]+nor[i][1]*sm[i]]);
  // na narożnikach sąsiednie punkty potrafią się minąć; takie zawinięcia prostujemy
  for(let pass=0;pass<6;pass++)for(let i=1;i<n-1;i++){const a=pts[i-1],b=pts[i+1],c=P[i-1],d=P[i+1];if((b[0]-a[0])*(d[0]-c[0])+(b[1]-a[1])*(d[1]-c[1])<=0||Math.abs(sm[i]-sm[i-1])>step*2.5){const e=pts[Math.max(0,i-3)],f=pts[Math.min(n-1,i+3)];pts[i]=[(e[0]+f[0]+pts[i][0])/3,(e[1]+f[1]+pts[i][1])/3]}}
  const score=-off.reduce((s,o,i)=>s+cost[i][Math.round(o/step)+K],0)/n;return {pts,score};
}
/** Miejsce załamania krzywej między a i b: najdalej od cięciwy, sign 1 = nad nią, -1 = pod nią. */
function bend(Y,a,b,sign){let best=[0,(a+b)/2];const ya=Y(a),yb=Y(b);for(let i=1;i<60;i++){const t=a+(b-a)*i/60,d=sign*(Y(t)-ya-(yb-ya)*i/60);if(d>best[0])best=[d,t]}return {t:best[1],d:best[0]}}

/** Kształt z boku. S: opis nadwozia (po fitSpec), t: tail z budowniczego, marks: dziesięć punktów w pikselach, own: które ustawił człowiek, r: promień koła w pikselach.
    Zwraca {shape, pairs, line, score}: pairs to pary [punkt modelu w metrach, punkt zdjęcia], line to obrys w pikselach. */
export function sideShape(S,t,data,w,h,marks,{own=new Set(),r=0,paint=null}={}){
  const f=spline(t.side.marks,marks),[B,F]=[marks[4],marks[5]],basePx=Math.hypot(B[0]-F[0],B[1]-F[1]);if(!f||basePx<20)return null;
  const tr=traceEdge(data,w,h,t.side.line.map(p=>f(...p)),{reach:basePx*.12,paint,hold:[...own].filter(i=>![3,4,5,6,7].includes(i)).map(i=>marks[i])});
  const base=S.axle[1]-S.axle[0],H=Math.max(...S.top.map(p=>p[1])),u=[(B[0]-F[0])/basePx,(B[1]-F[1])/basePx],m=base/basePx,loc=p=>[((p[0]-F[0])*u[0]+(p[1]-F[1])*u[1])*m,((p[0]-F[0])*u[1]-(p[1]-F[1])*u[0])*m];
  const L=tr.pts.map(loc),xs=L.map(p=>p[0]),x0=Math.min(...xs),x1=Math.max(...xs),nose=.075,all=S.len+nose+.07,k=all/(x1-x0),ymax=Math.max(...L.map(p=>p[1]));
  // długość i wysokość znamy z danych auta; jeśli obrys odbiega od nich za bardzo, coś poszło nie tak
  if(k<.72||k>1.35||ymax<.5)return null;const R=clamp(((r*m||S.R)+S.R)/2,S.R*.9,S.R*1.1),ky=(H-R)/ymax;if(ky<.7||ky>1.4)return null;
  const tOf=x=>((x-x0)*k-nose)/S.len,yOf=y=>R+y*ky,Q=L.map(p=>[tOf(p[0]),yOf(p[1])]);
  const Y=v=>{let top=-1;for(let i=1;i<Q.length;i++){const [a,b]=[Q[i-1],Q[i]],lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]);if(v<lo||v>hi||hi-lo<1e-6)continue;top=Math.max(top,a[1]+(b[1]-a[1])*(v-a[0])/(b[0]-a[0]))}return top<0?lerpAt([...Q].sort((a,b)=>a[0]-b[0]),v):top};
  const y=Array.from({length:51},(_,i)=>Y(i/50)).map((_,i,a)=>(a[Math.max(0,i-1)]+2*a[i]+a[Math.min(50,i+1)])/4/H),Ys=v=>lerpAt(y.map((q,i)=>[i/50,q*H]),v),mt=i=>tOf(loc(marks[i])[0]);
  let peak=.5;for(let i=20;i<=40;i++)if(y[i]>Ys(peak)/H)peak=i/50;
  const c0=own.has(7)?mt(7):bend(Ys,.05,peak-.04,-1).t,a=own.has(0)?mt(0):bend(Ys,c0,peak+.02,1).t,rear=bend(Ys,peak,.985,1),dip=S.trunk?bend(Ys,rear.t,.985,-1):null,b=own.has(1)?mt(1):rear.t,c1=dip&&dip.d>.015?dip.t:S.cab[1];
  const ax=clamp((loc(F)[0]-(x0+x1)/2)*1,-S.len/2+R+.16,S.len/2-R-.16-base);
  const shape={y,c0:clamp(c0,.1,.45),a:clamp(a,.2,.62),b:clamp(b,.55,.95),c1:clamp(c1,.75,.975),ax,R};if(!(shape.c0+.06<shape.a&&shape.a+.06<shape.b&&shape.b+.02<shape.c1))return null;
  const zOf=v=>-S.len/2+v*S.len,pairs=[];for(let i=0;i<Q.length;i+=6)pairs.push([[zOf(Q[i][0]),Q[i][1]],tr.pts[i]]);pairs.push([[ax,R],F],[[ax+base,R],B]);
  return {shape,pairs,line:tr.pts,score:tr.score};
}
/** Przekrój z tyłu albo z przodu: szerokość na ośmiu wysokościach od dołu zderzaka do lamp i szerokość dachu, wszystko względem najszerszego miejsca. marks: osiem punktów w pikselach. */
export function faceShape(raw,data,w,h,{own=new Set(),paint=null,floor=false}={}){
  let marks=raw;const W0=Math.hypot(raw[3][0]-raw[6][0],raw[3][1]-raw[6][1]);
  // dół zderzaka: szukany sam, dopóki nikt nie ustawił dolnych kropek
  if(floor&&W0>20&&!own.has(4)&&!own.has(5)){const f=traceEdge(data,w,h,[raw[4],raw[5]],{reach:W0*.16,paint,n:40}),mid=f.pts.slice(6,34).map((p,i)=>p[1]-(raw[4][1]+(raw[5][1]-raw[4][1])*(i+6)/39)).sort((x,y)=>x-y)[14];marks=raw.map((p,i)=>i===4||i===5?[p[0],p[1]+mid]:p)}
  const [a,b,,c,d,e,g]=marks,W=Math.hypot(c[0]-g[0],c[1]-g[1]);if(W<20)return null;const opt={reach:W*.07,paint,n:40},hold=l=>({...opt,hold:l.filter(i=>own.has(i)).map(i=>marks[i])});
  const L=traceEdge(data,w,h,[e,g,a],hold([5,6,0])),R=traceEdge(data,w,h,[b,c,d],hold([1,3,4])),u=[(c[0]-g[0])/W,(c[1]-g[1])/W],loc=p=>[((p[0]-g[0])*u[0]+(p[1]-g[1])*u[1])/W,((p[1]-g[1])*u[0]-(p[0]-g[0])*u[1])/W];
  const l=L.pts.map(loc),r=R.pts.map(loc),x=(line,y)=>{let q=line[0],m=1e9;for(const p of line)if(Math.abs(p[1]-y)<m){m=Math.abs(p[1]-y);q=p}return q[0]},low=Math.min(loc(d)[1],loc(e)[1]),high=Math.max(loc(a)[1],loc(b)[1]);if(low<.1||high>-.1)return null;
  const s=Array.from({length:8},(_,i)=>x(r,low*(1-i/7))-x(l,low*(1-i/7))),top=x(r,high*.94)-x(l,high*.94),max=Math.max(...s);if(!(max>.7))return null;
  return {shape:{s:s.map(v=>clamp(v/max,.82,1)),roof:clamp(top/max,.3,1)},line:[...L.pts,...R.pts],marks,score:(L.score+R.score)/2};
}
/** Zapis po sprawdzeniu albo null. */
export function cleanShape(v){
  if(!v||typeof v!=='object')return null;const num=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,o={};
  if(Array.isArray(v.y)&&v.y.length===51&&v.y.every(n=>num(n,0,1.05))&&num(v.c0,.1,.45)&&num(v.a,.2,.62)&&num(v.b,.55,.95)&&num(v.c1,.75,.975)&&num(v.ax,-3,0)&&num(v.R,.22,.5)&&v.c0<v.a&&v.a<v.b&&v.b<v.c1)Object.assign(o,{y:v.y.map(n=>+n.toFixed(4)),c0:v.c0,a:v.a,b:v.b,c1:v.c1,ax:v.ax,R:v.R});
  for(const k of ['rear','nose']){const f=v[k];if(f&&Array.isArray(f.s)&&f.s.length===8&&f.s.every(n=>num(n,.8,1))&&num(f.roof,.3,1))o[k]={s:f.s.map(n=>+n.toFixed(3)),roof:f.roof}}
  return Object.keys(o).length?o:null;
}
/** Nowy opis nadwozia z kształtem ze zdjęć. S: opis po fitSpec. Furgon i pickup zostają bez zmian, bo mają inną budowę. */
export function reshape(S,v){
  if(!v||S.panel||S.bed)return S;const o={...S};
  if(v.y){
    const H=Math.max(...S.top.map(p=>p[1])),Y=t=>lerpAt(v.y.map((q,i)=>[i/50,q*H]),clamp(t,0,1)),[p0,p1]=S.cab,old=[[0,0],[p0,v.c0],[S.roofA,v.a],[S.roofB,v.b],[p1,v.c1],[1,1]],to=t=>lerpAt(old,t),back=t=>lerpAt(old.map(p=>[p[1],p[0]]),t);
    const nose=t=>t<.03?Y(.03)-(.03-t)*3.2:t>.975?Y(.975)-(t-.975)*1.6:Y(t),r0=(nose(v.c0)-.02)/lerpAt(S.deck,p0),r1=(nose(Math.max(v.c1,.965))-.02)/lerpAt(S.deck,Math.max(p1,.965)),ts=[0,.02,.05,.09,.14,.19,.24,.3,.36,.42].filter(t=>t<v.c0-.02);
    const mid=t=>lerpAt(S.deck,back(t))*(r0+(r1-r0)*soft(v.c0,v.c1,t)),tail=[];for(let i=0;i<=4;i++)tail.push(v.c1+(1-v.c1)*i/4);
    o.deck=[...ts.map(t=>[t,nose(t)-.02]),[v.c0,nose(v.c0)-.02],...[.35,.7].map(q=>v.c0+(v.c1-v.c0)*q).map(t=>[t,Math.min(mid(t),Y(t)-.05)]),...tail.map(t=>[t,nose(t)-.02])];
    const ratio=t=>lerpAt(o.deck,t)/lerpAt(S.deck,back(t));o.belt=S.belt.map(([t,q])=>{const n=to(t);return [n,Math.min(q*ratio(n),lerpAt(o.deck,n)-.025)]});
    const tt=[0,.12,.24,.36,.48,.6,.72,.84,.94,1].map(q=>v.c0+(v.c1-v.c0)*q);o.top=tt.map((t,i)=>[t,i===0||i===tt.length-1?lerpAt(o.deck,t)+(i?.0:-.01):Math.max(Y(t),lerpAt(o.belt,t)+.02)]);
    o.cab=[v.c0,v.c1];o.roofA=v.a;o.roofB=v.b;o.tail=to(S.tail);o.pillars=S.pillars.map(to);o.roof=S.roof.map(([t,q])=>[to(t),q]);
    const base=S.axle[1]-S.axle[0];o.axle=[v.ax,v.ax+base];o.R=v.R;
  }
  if(v.rear){ // dach jest dalej od aparatu niż lampy, więc na zdjęciu wychodzi węższy; 0.87 to typowa poprawka przy 4 metrach
    const half=Math.max(...S.half.map(p=>p[1])),is=lerpAt(o.roof,o.roofB),k=clamp(v.rear.roof*half/.87/is,.9,1.12);o.roof=o.roof.map(([t,q])=>[t,Math.min(q*k,half-.12)]);o.rearCut=v.rear.s}
  if(v.nose)o.noseCut=v.nose.s;return o;
}
