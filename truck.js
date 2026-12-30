// Tryb ciężarówki: wymiary, co wolno a czego nie według znaków z OSM, szukanie trasy z ominięciem zakazów, limity prędkości. Czysta logika.
import {project,distance} from './lib/geo.js';
/** m, t. mass = masa rzeczywista (znak B-18), rating = dopuszczalna masa całkowita z dowodu (znak B-5 i limity prędkości), axle = nacisk na oś (B-19). */
export const PRESETS={
  van:  {name:'Dostawczy 3,5 t',height:2.8,width:2.2,length:7,mass:3.5,rating:3.5,axle:2.2,body:'box'},
  solo12:{name:'Solówka 12 t',height:3.6,width:2.5,length:9,mass:12,rating:12,axle:8,body:'box'},
  solo26:{name:'Solówka 26 t',height:4,width:2.55,length:12,mass:26,rating:26,axle:11.5,body:'box'},
  set:  {name:'Zestaw 40 t',height:4,width:2.55,length:16.5,mass:40,rating:40,axle:11.5,body:'set'}
};
export const FIELDS=[['height','Wysokość','m',1.5,5,.05],['width','Szerokość','m',1.5,4,.05],['length','Długość','m',4,25,.5],['mass','Masa teraz','t',1,60,.5],['rating','Masa dopuszczalna (DMC)','t',1,60,.5],['axle','Nacisk na oś','t',1,20,.5]];
export function cleanTruck(o){
  const base=PRESETS[o?.preset]||PRESETS.set,out={preset:PRESETS[o?.preset]?o.preset:'set',body:base.body};
  for(const [k,,,lo,hi] of FIELDS){const v=parseFloat(String(o?.[k]??base[k]).replace(',','.'));out[k]=Math.round(Math.max(lo,Math.min(hi,v>0?v:base[k]))*100)/100}
  return out;
}
const pl=(v,d=1)=>String(+v.toFixed(d)).replace('.',',');
export const truckLabel=t=>`${pl(t.height,2)} m · ${pl(t.mass)} t · ${pl(t.length)} m`;
export const heavy=t=>t.rating>3.5;
/** Parametry, które rozumie silnik tras; resztę (długość, oś, znaki dla ciężarówek) sprawdzamy sami. */
export const routeParams=t=>`&max_height=${t.height}&max_width=${t.width}&max_weight=${t.mass}`;

/* ---------- ograniczenia z OSM ---------- */
const metres=v=>{const s=String(v??'').trim().replace(',','.'),ft=s.match(/^(\d+)'\s*(\d+)?/);if(ft)return +ft[1]*.3048+(+ft[2]||0)*.0254;const m=s.match(/^(\d+(?:\.\d+)?)\s*(m|cm)?$/);return m?+m[1]*(m[2]==='cm'?.01:1):null};
const tonnes=v=>{const m=String(v??'').trim().replace(',','.').match(/^(\d+(?:\.\d+)?)\s*(t|kg)?$/);return m?+m[1]*(m[2]==='kg'?.001:1):null};
const KEYS='maxheight|maxheight:physical|maxwidth|maxwidth:physical|maxweight|maxweight:hgv|maxweightrating|maxweightrating:hgv|maxlength|maxlength:hgv|maxaxleload|maxaxleload:hgv';
/** Co na tej drodze nie zgadza się z pojazdem: {level:'block'|'local'|'tight', text, short} albo null. local = wjazd tylko do celu. */
export function checkWay(tags,t){
  const lim=(f,...k)=>{for(const q of k){const v=f(tags[q]);if(v!==null)return v}return null},all=[];
  const over=(have,max,unit,name)=>{if(max!==null&&have>max+1e-6)all.push({level:'block',short:`${name} ${pl(max,2)} ${unit}`,text:`${name} do ${pl(max,2)} ${unit}`})};
  const h=lim(metres,'maxheight','maxheight:physical');
  over(t.height,h,'m','wysokość');
  over(t.width,lim(metres,'maxwidth','maxwidth:physical'),'m','szerokość');
  over(t.length,lim(metres,'maxlength:hgv','maxlength'),'m','długość');
  over(t.mass,lim(tonnes,'maxweight:hgv','maxweight'),'t','masa');
  over(t.axle,lim(tonnes,'maxaxleload:hgv','maxaxleload'),'t','nacisk osi');
  if(heavy(t)){
    over(t.rating,lim(tonnes,'maxweightrating:hgv','maxweightrating'),'t','DMC');
    if(/^(no|private)$/.test(tags.hgv||''))all.push({level:'block',short:'zakaz ciężarówek',text:'zakaz ruchu ciężarówek'});
    else if(/^(destination|delivery)$/.test(tags.hgv||''))all.push({level:'local',short:'ciężarówki tylko do celu',text:'ciężarówki tylko do celu'});
    else if(tags['hgv:conditional'])all.push({level:'tight',short:'zakaz w wybranych godzinach',text:'zakaz dla ciężarówek w wybranych godzinach: '+String(tags['hgv:conditional']).slice(0,60)});
  }
  if(h!==null&&h>=t.height&&h-t.height<.2)all.push({level:'tight',short:`niski przejazd ${pl(h,2)} m`,text:`niski przejazd ${pl(h,2)} m, zapas ${Math.round((h-t.height)*100)} cm`});
  const rank={block:0,local:1,tight:2};all.sort((a,b)=>rank[a.level]-rank[b.level]);
  return all.length?{level:all[0].level,short:all[0].short,text:all.filter(x=>x.level===all[0].level).map(x=>x.text).join(', ')}:null;
}
/** Uproszczenie linii z gwarancją odchyłki (Douglas–Peucker), żeby zapytanie nie zgubiło ulicy. */
export function simplify(line,tol=15){
  const k=Math.cos(line[0][1]*Math.PI/180)*111320,P=line.map(p=>[p[0]*k,p[1]*110574]),keep=new Uint8Array(line.length);keep[0]=keep[line.length-1]=1;const stack=[[0,line.length-1]];
  while(stack.length){
    const [a,b]=stack.pop();let m=0,at=-1;const dx=P[b][0]-P[a][0],dy=P[b][1]-P[a][1],l2=dx*dx+dy*dy;
    for(let i=a+1;i<b;i++){const t=l2?Math.max(0,Math.min(1,((P[i][0]-P[a][0])*dx+(P[i][1]-P[a][1])*dy)/l2)):0,d=Math.hypot(P[i][0]-P[a][0]-dx*t,P[i][1]-P[a][1]-dy*t);if(d>m){m=d;at=i}}
    if(m>tol){keep[at]=1;stack.push([a,at],[at,b])}
  }
  return line.filter((_,i)=>keep[i]);
}
/** Zapytania o drogi z ograniczeniami wzdłuż linii, po najwyżej size punktów każde. */
export function restrictionQueries(line,size=160){
  const s=simplify(line),out=[];
  for(let i=0;i<s.length-1;i+=size-1){
    const a=`(around:30,${s.slice(i,i+size).map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(',')})`;
    out.push(`[out:json][timeout:25];(way${a}[highway][~"^(${KEYS})$"~"^[0-9]"];way${a}[highway][hgv~"^(no|private|destination|delivery)$"];way${a}[highway]["hgv:conditional"];);out tags geom 900;`);
  }
  return out;
}
/** Ograniczenia, które naprawdę leżą na trasie (droga pokrywa się z nią, a nie tylko ją przecina). nearEnds: metry od startu i celu, gdzie wolno „tylko do celu”. */
export function violationsOn(elements,coords,cum,t,{nearEnds=1500}={}){
  const total=cum.at(-1),hits=[];
  for(const e of elements||[]){
    const v=e.type==='way'&&e.geometry&&checkWay(e.tags||{},t);if(!v)continue;
    let from=Infinity,to=-Infinity,len=0,on=0,mid=null;const G=e.geometry.map(q=>[q.lon,q.lat]);
    for(let i=1;i<G.length;i++){
      const l=distance(G[i-1],G[i]);if(l<.3)continue;len+=l;const n=Math.max(1,Math.ceil(l/20));
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,h=Math.min(.45,4/l),A=[G[i-1][0]+(G[i][0]-G[i-1][0])*(f-h),G[i-1][1]+(G[i][1]-G[i-1][1])*(f-h)],B=[G[i-1][0]+(G[i][0]-G[i-1][0])*(f+h),G[i-1][1]+(G[i][1]-G[i-1][1])*(f+h)];
        const a=project(coords,cum,A),b=project(coords,cum,B);if(a.off>8||b.off>8)continue;
        const run=b.along-a.along,want=distance(A,B);if(Math.abs(run)<want*.8)continue; // w poprzek trasy
        if(e.tags.oneway==='yes'&&run<0)continue; // jezdnia przeciwnego kierunku
        on+=l/n;from=Math.min(from,a.along,b.along);to=Math.max(to,a.along,b.along);mid||=[(A[0]+B[0])/2,(A[1]+B[1])/2];
      }
    }
    if(!mid||on<Math.min(12,len*.5))continue;
    if(v.level==='local'&&(to<nearEnds||from>total-nearEnds))continue; // tu jest cel albo start, więc wolno
    hits.push({id:'t'+e.id,at:from,end:to,position:mid,...v,name:e.tags.name||e.tags.ref||''});
  }
  hits.sort((a,b)=>a.at-b.at);
  return hits.filter((h,i)=>!hits.some((o,j)=>j<i&&o.short===h.short&&h.at-o.end<60));
}
export const bad=v=>v.level!=='tight';
/**
 * Szuka trasy bez zakazów. ask(punkty do ominięcia) → lista tras; check(trasa) → lista ograniczeń (rzuca, gdy brak danych).
 * Wynik: {routes:[{route,limits}], avoided, clean, tries}; najlepsza trasa pierwsza.
 */
export async function planTruck({ask,check,avoid=[],tries=4,maxPoints=45}){
  const points=[...avoid],seen=new Set(points.map(String));let best=null,n=0;
  const count=x=>x.limits.filter(v=>v.level==='block').length*10+x.limits.filter(v=>v.level==='local').length;
  while(n<tries){
    let routes;try{routes=await ask(points)}catch(e){if(best)break;throw e}
    n++;const list=[];for(const route of routes)list.push({route,limits:await check(route)});
    list.sort((a,b)=>count(a)-count(b)||a.route.duration-b.route.duration);
    if(!best||count(list[0])<count(best[0]))best=list;
    if(!count(list[0]))break;
    let added=0;for(const x of list)for(const v of x.limits)if(bad(v)&&points.length<maxPoints){const k=String(v.position);if(!seen.has(k)){seen.add(k);points.push(v.position);added++}}
    if(!added)break; // zakaz nie do ominięcia, np. przy samym celu
  }
  return {routes:best,avoided:points.length,points,clean:!count(best[0]),tries:n};
}

/* ---------- prędkość i czas ---------- */
/** Limit dla ciężarówki powyżej 3,5 t; z samego ograniczenia nie widać, czy droga ma dwie jezdnie, więc między 70 a 90 przyjmujemy niższe 70. */
export const truckLimit=(kmh,t)=>!heavy(t)?kmh:kmh===null?null:kmh>=100?80:Math.min(kmh,70);
/** Odpowiedź tras z czasem i limitami przeliczonymi na ciężarówkę. */
export function slowDown(route,t){
  if(!heavy(t))return route;
  let total=0;
  const legs=route.legs.map(leg=>{
    const a=leg.annotation||{},D=a.distance||[],T=a.duration||[];
    if(!D.length){total+=leg.duration||0;return leg}
    const limits=D.map((_,i)=>{const m=a.maxspeed?.[i];return truckLimit(m?.speed??null,t)}),time=D.map((d,i)=>Math.max(T[i]||0,d/((limits[i]??80)/3.6)));
    const add=time.map((v,i)=>v-(T[i]||0)),sum=[0];for(const v of add)sum.push(sum.at(-1)+v);const cum=[0];for(const d of D)cum.push(cum.at(-1)+d);
    let at=0,k=0;const steps=(leg.steps||[]).map(s=>{const from=k;at+=s.distance||0;while(k<D.length&&cum[k+1]<=at+1)k++;return {...s,duration:(s.duration||0)+sum[k]-sum[from]}});
    const extra=T.length?sum.at(-1):0;total+=(leg.duration??T.reduce((x,y)=>x+y,0))+extra;
    return {...leg,steps:T.length?steps:leg.steps,duration:(leg.duration||0)+extra,annotation:{...a,maxspeed:D.map((_,i)=>limits[i]===null?a.maxspeed?.[i]||{unknown:true}:{speed:limits[i],unit:'km/h'})}};
  });
  const extra=Math.max(0,total-route.duration);
  return {...route,duration:total||route.duration,...(route.duration_typical?{duration_typical:route.duration_typical+extra}:{}),legs};
}
/** Zgrubne spalanie: ok. 12 l/100 km pustego podwozia i 0,45 l na tonę. */
export const truckLitres=(metresRun,t)=>metresRun/1e5*(t.mass<=3.5?11:12+.45*t.mass);
/** Ograniczenia z sieci, pobierane tylko dla dróg, których jeszcze nie sprawdzaliśmy. load(query) → elementy OSM; own(line) → elementy z własnych kafli albo null. */
export function createRestrictions({load,own=async()=>null,maxQueries=6,reachKm=250}){
  const ways=new Map(),done=new Set(),key=p=>p[0].toFixed(5)+','+p[1].toFixed(5);
  /** → {elements, checkedTo}: do którego metra trasa jest sprawdzona */
  return async coords=>{
    let along=0,stop=coords.length-1;for(let i=1;i<coords.length;i++){along+=distance(coords[i-1],coords[i]);if(along>reachKm*1000){stop=i;break}}
    const runs=[];let run=null;
    for(let i=0;i<=stop;i++){if(!done.has(key(coords[i]))){run||=[Math.max(0,i-1),i];run[1]=Math.min(stop,i+1)}else if(run&&i>run[1]){runs.push(run);run=null}}
    if(run)runs.push(run);
    let left=maxQueries,checked=stop;
    for(const [a,b] of runs){
      const line=coords.slice(a,b+1);if(line.length<2)continue;
      const mine=await own(line);let got=mine;
      if(!mine){const qs=restrictionQueries(line);if(qs.length>left){checked=a;break}left-=qs.length;got=[];for(const q of qs)got.push(...await load(q))}
      for(const e of got)if(e.type==='way'&&e.tags)ways.set(e.id,e);
      for(const p of line)done.add(key(p));
    }
    let to=0;for(let i=1;i<=checked;i++)to+=distance(coords[i-1],coords[i]);
    return {elements:[...ways.values()],checkedTo:checked>=coords.length-1?Infinity:to};
  };
}
