// Logika HUD-u podczas jazdy: etapy karty, pasy ruchu, korki na trasie, zasięg radaru, ostrzeżenia. Bez DOM i mapy.
import {project} from './lib/geo.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- etapy: cruise (minimum), prepare (rozwinięta karta), now (tuż przed) ---------- */
/** Rozwijamy 18 s przed manewrem, w granicach 300–500 m; zapas przy zwijaniu, żeby karta nie migała. */
export function hudStage({toTurn,speed,alertIn=Infinity,prev='cruise'}){
  const open=clamp(speed*18,300,500),d=Math.min(toTurn,alertIn),slack=prev==='cruise'?0:60;
  return toTurn<clamp(speed*5,40,120)?'now':d<open+slack?'prepare':'cruise';
}

/* ---------- pasy ruchu ---------- */
const TURN={uturn:180,'sharp left':-125,left:-90,'slight left':-40,straight:0,none:0,'slight right':40,right:90,'sharp right':125};
/** Pasy z pierwszego skrzyżowania manewru: [{dirs, use, best}], best = strzałka, którą jedziemy; [] gdy brak danych. */
export function lanesOf(step){
  const lanes=step?.intersections?.[0]?.lanes;
  if(!Array.isArray(lanes)||lanes.length<2)return [];
  const active=lanes.some(l=>l.active);
  return lanes.map(l=>{
    const dirs=(l.indications?.length?l.indications:['straight']).filter(d=>d in TURN);
    return {dirs:dirs.length?dirs:['straight'],use:active?!!l.active:!!l.valid,ok:!!l.valid,best:l.valid_indication||null};
  });
}
export function lanesHtml(lanes){
  if(!lanes.length)return '';
  const arrow=(d,on)=>{
    const a=TURN[d],r=a*Math.PI/180,x=20+Math.sin(r)*13,y=22-Math.cos(r)*13,t=(k,l)=>`${(x-Math.sin(r+k)*l).toFixed(1)} ${(y+Math.cos(r+k)*l).toFixed(1)}`;
    const body=a===180?'M24 38V17a5 5 0 0 0-10 0v10':a?`M20 38V24Q20 22 ${x.toFixed(1)} ${y.toFixed(1)}`:'M20 38V9';
    const head=a===180?'M9 22l5 6 5-6':`M${t(.6,8)}L${x.toFixed(1)} ${y.toFixed(1)}L${t(-.6,8)}`;
    return `<g class="${on?'on':''}"><path d="${body}"/><path d="${head}"/></g>`;
  };
  return lanes.map(l=>{
    const best=l.use&&(l.best&&l.dirs.includes(l.best)?l.best:l.dirs[0]);
    return `<svg viewBox="0 0 40 44" class="lane${l.use?' use':l.ok?' ok':''}">${[...l.dirs].sort((a,b)=>(a===best)-(b===best)).map(d=>arrow(d,d===best)).join('')}</svg>`;
  }).join('');
}

/* ---------- korki ---------- */
const WORD={low:0,moderate:.5,heavy:.7,severe:.95};
/** Odcinki trasy z natężeniem 0 (płynnie) – 1 (stoi): [{from,to,v}] w metrach trasy. */
export function flowOf(legs){
  const out=[];let at=0;
  for(const leg of legs||[]){
    const a=leg.annotation||{},n=a.distance||[];
    n.forEach((d,i)=>{
      const num=a.congestion_numeric?.[i],v=typeof num==='number'?num/100:WORD[a.congestion?.[i]]??0,k=v<.4?0:Math.round(v*20)/20;
      const last=out.at(-1);last&&last.v===k?last.to=at+d:out.push({from:at,to:at+d,v:k});at+=d;
    });
  }
  return out;
}
const BLEND=25; // metry płynnego przejścia koloru
export function flowAt(flow,d){
  if(!flow.length)return 0;
  let i=flow.findIndex(f=>d<f.to);if(i<0)i=flow.length-1;
  const f=flow[i],n=flow[i+1],p=flow[i-1];
  if(n&&f.to-d<BLEND)return f.v+(n.v-f.v)*(.5-(f.to-d)/BLEND/2);
  if(p&&d-f.from<BLEND)return f.v+(p.v-f.v)*(.5-(d-f.from)/BLEND/2);
  return f.v;
}
export const RAMP=[[0,'#ff3d9e'],[.4,'#ff3d9e'],[.55,'#ff9a1f'],[.75,'#f0302b'],[1,'#8e0f1c']];
export function flowColor(v){
  let i=1;while(i<RAMP.length-1&&RAMP[i][0]<v)i++;
  const [a,x]=RAMP[i-1],[b,y]=RAMP[i],t=clamp((v-a)/(b-a),0,1),c=(h,k)=>parseInt(h.slice(k,k+2),16);
  return '#'+[1,3,5].map(k=>Math.round(c(x,k)+(c(y,k)-c(x,k))*t).toString(16).padStart(2,'0')).join('');
}
/** Wyrażenie line-gradient dla mapy albo null, gdy trasa jest cała płynna. */
export function flowGradient(flow,total){
  if(!flow.some(f=>f.v>0))return null;
  const stops=[];let last=-1;
  const put=(d,v)=>{const p=+clamp(d/total,0,1).toFixed(6);if(p>last){last=p;stops.push(p,flowColor(v))}};
  for(const f of flow.length>120?flow.filter((f,i)=>f.v>0||flow[i-1]?.v>0||i===0):flow){const m=Math.min(BLEND,(f.to-f.from)/3);put(f.from+m,f.v);put(f.to-m,f.v)}
  return stops.length>2?['interpolate',['linear'],['line-progress'],...stops]:null;
}
/** Metry na sekundę dla strzałek na trasie: płynnie szybko, w korku prawie stoją. */
export const arrowSpeed=v=>6.5-5.7*clamp(v,0,1);
/** Najbliższy korek przed autem: {in, length, v} albo null. */
export function jamAhead(flow,at,within=3000){
  const i=flow.findIndex(f=>f.to>at&&f.v>=.6);if(i<0||flow[i].from-at>within)return null;
  let j=i,v=flow[i].v;while(flow[j+1]?.v>=.4){j++;v=Math.max(v,flow[j].v)}
  return {in:Math.max(0,flow[i].from-at),length:flow[j].to-Math.max(at,flow[i].from),v};
}

/* ---------- radar ---------- */
/** Ile metrów przed autem ma pokazać radar: im szybciej, tym dalej, i zawsze poza najbliższy zakręt. */
export const radarReach=({speed,toTurn})=>clamp(Math.max(speed*11,toTurn<800?toTurn+70:0),120,900);
export const radarZoom=(reach,px,lat)=>Math.log2(78271.517*Math.cos(lat*Math.PI/180)*px/reach);
/** Pozycja punktu w okienku radaru; poza nim przykleja się do krawędzi. */
export function radarSpot(p,me,bearing,zoom,box,centre,pad=9){
  const m=78271.517*Math.cos(me[1]*Math.PI/180)/2**zoom,e=(p[0]-me[0])*111320*Math.cos(me[1]*Math.PI/180)/m,n=(p[1]-me[1])*110574/m,b=bearing*Math.PI/180;
  const dx=e*Math.cos(b)-n*Math.sin(b),dy=-(e*Math.sin(b)+n*Math.cos(b));
  const kx=dx>0?(box[0]-pad-centre[0])/dx:dx<0?(pad-centre[0])/dx:Infinity,ky=dy>0?(box[1]-pad-centre[1])/dy:dy<0?(pad-centre[1])/dy:Infinity,k=Math.min(1,kx,ky);
  return {x:centre[0]+dx*k,y:centre[1]+dy*k,edge:k<1};
}

/* ---------- stałe ostrzeżenia z OpenStreetMap: fotoradary i przejazdy kolejowe ---------- */
export function thin(line,max=140){
  let tol=.00015,out=line;
  while(out.length>max){
    const keep=[line[0]];for(let i=1;i<line.length-1;i++){const a=keep.at(-1),b=line[i];if(Math.hypot(b[0]-a[0],(b[1]-a[1])*1.6)>tol*3)keep.push(b)}
    keep.push(line.at(-1));out=keep;tol*=1.6;
  }
  return out;
}
export const alertQuery=line=>{const a=`(around:45,${thin(line).map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(',')})`;return `[out:json][timeout:20];(node${a}[highway=speed_camera];node${a}[railway=level_crossing];);out 200;`};
export function alertsOn(elements,coords,cum){
  const out=[];
  for(const e of elements||[]){
    if(!(e.tags?.highway==='speed_camera'||e.tags?.railway==='level_crossing')||e.lon===undefined)continue;
    const camera=e.tags.highway==='speed_camera',at=project(coords,cum,[e.lon,e.lat]);
    if(at.off>(camera?28:9))continue; // przejazd musi leżeć na naszej drodze, radar stoi obok niej
    if(out.some(o=>o.camera===camera&&Math.abs(o.at-at.along)<120))continue;
    out.push({id:e.id,camera,at:at.along,position:[e.lon,e.lat],limit:parseInt(e.tags.maxspeed)||null});
  }
  return out.sort((a,b)=>a.at-b.at);
}

/* ---------- światła auta zgodne z trasą ---------- */
/** Kierunkowskaz: 'left' | 'right' | null. Na rondzie dopiero przy zjeździe, tak jak w przepisach. */
/** Kroki „zjedź z ronda” tylko sterują kierunkowskazem, więc nie trafiają na listę manewrów. */
export function splitRoundabouts(steps){const out=/^exit (roundabout|rotary)$/;return {steps:steps.filter(s=>!out.test(s.maneuver.type)),exits:steps.filter(s=>out.test(s.maneuver.type)).map(s=>s.at)}}
export function signalFor({type='',modifier='',toTurn,speed,exit=0,toExit=Infinity}){
  if(toExit<clamp(speed*3,22,45)&&toExit>-4)return 'right'; // opuszczając rondo, zawsze sygnalizujemy
  if(/^(roundabout|rotary)$/.test(type)&&exit===1)return toTurn<clamp(speed*4,30,70)?'right':null;
  const side=/left|uturn/.test(modifier)?'left':/right/.test(modifier)?'right':null;
  if(/^exit (roundabout|rotary)$/.test(type))return toTurn<35?'right':null;
  if(/^(roundabout|rotary|arrive|depart|new name|notification)$/.test(type)||!side)return null;
  if(type==='continue'&&!/^(left|right|sharp|uturn)/.test(modifier))return null; // droga sama skręca
  return toTurn<clamp(speed*5,40,180)?side:null;
}
/** Cofanie: przy wolnej jeździe kurs z GPS nagle odwraca się o ok. 180°. Trzymamy wneonav przód auta w miejscu. */
export function createReverse(){
  let front=null,back=false,moved=0;
  return ({course,v,d=0})=>{
    const diff=front===null?0:Math.abs(((course-front)%360+540)%360-180);
    if(v>3.4){back=false;moved=0;front=course}
    else if(v>.5){
      if(!back&&front!==null&&diff>140){back=true;moved=0}
      else if(back){moved+=d;if(diff<90||moved>40){back=false;front=course}}
      if(!back)front=course;
    }
    return {reverse:back,heading:back?front:course};
  };
}

/* ---------- pozostały czas ---------- */
/** Sekundy do celu z czasów kolejnych odcinków (z korkami); gdy ich brak, proporcjonalnie do dystansu. */
export function remaining({steps,total,duration},at){
  const left=Math.max(0,total-at),sum=steps.reduce((s,x)=>s+(x.duration||0),0);
  if(!(sum>0))return total?left/total*duration:0;
  let sec=0;
  for(const [i,s] of steps.entries()){
    const end=steps[i+1]?.at??total,len=end-s.at;if(end<=at)continue;
    sec+=(s.duration||0)*(s.at>=at||!len?1:(end-at)/len);
  }
  return sec*duration/sum;
}

/* ---------- krótki opis manewru na kartę nad radarem ---------- */
export function shortTurn({type='',modifier='',exit=0}){
  if(type==='arrive')return 'Cel podróży';
  if(/round|rotary/.test(type))return exit?`Rondo, ${exit}. zjazd`:'Rondo';
  if(modifier==='uturn')return 'Zawróć';
  const side=/left/.test(modifier)?'w lewo':/right/.test(modifier)?'w prawo':'';
  if(!side)return 'Jedź prosto';
  if(type==='merge')return 'Włącz się '+side;
  if(/ramp/.test(type)||type==='fork'||/slight/.test(modifier))return type==='off ramp'?'Zjedź '+side:'Trzymaj się '+(side==='w lewo'?'lewej':'prawej');
  return (/sharp/.test(modifier)?'Ostro ':'Skręć ')+side;
}
