// Zapisane miejsca i stałe trasy: co podpowiedzieć po otwarciu aplikacji i jak opisać korek. Tylko w tym telefonie.
const MIN=6e4;
/** Stała trasa: {id,name,ll,via,mode,time:'07:30'|null,work:true = tylko dni robocze}. */
export const cleanRoutes=l=>(Array.isArray(l)?l:[]).filter(r=>r&&Array.isArray(r.ll)&&r.ll.every(Number.isFinite)&&r.name).slice(0,20);
/** Minuty od podanej godziny (−720…720). */
export function offset(time,now){const m=/^(\d{1,2}):(\d{2})$/.exec(time||'');if(!m)return null;const d=new Date(now),x=d.getHours()*60+d.getMinutes()-(+m[1]*60+ +m[2]);return ((x+720)%1440+1440)%1440-720}
/** Najlepsza podpowiedź na teraz: stała trasa w okolicy swojej godziny, a potem dom–praca w dni robocze. dist(a,b) w metrach. */
export function suggest({now,pos,slots={},routes=[],dist}){
  const day=new Date(now).getDay(),weekday=day>0&&day<6,h=new Date(now).getHours();
  const due=routes.map(r=>({r,o:offset(r.time,now)})).filter(x=>x.o!==null&&x.o>-90&&x.o<45&&(weekday||!x.r.work)&&dist(pos,x.r.ll)>800).sort((a,b)=>Math.abs(a.o)-Math.abs(b.o))[0];
  if(due)return {name:due.r.name,ll:due.r.ll,via:due.r.via||[],route:due.r};
  const H=slots.home,W=slots.work;if(!weekday||!H?.ll||!W?.ll)return null;
  if(dist(pos,H.ll)<1200&&h>=4&&h<12)return {name:'Praca',ll:W.ll,via:[]};
  if(dist(pos,W.ll)<1200&&h>=11&&h<23)return {name:'Dom',ll:H.ll,via:[]};
  return null;
}
/** route: odpowiedź Mapboxa z duration i duration_typical oraz legs[].incidents */
export function describe(name,r){
  const min=Math.max(1,Math.round(r.duration/60)),late=Math.round((r.duration-(r.duration_typical||r.duration))/60),inc=(r.legs||[]).flatMap(l=>l.incidents||[]),bad=inc.some(i=>i.closed||i.type==='road_closure')?'zamknięta droga':inc.some(i=>i.type==='accident')?'wypadek':'';
  const by=(r.legs||[]).map(l=>l.summary).filter(Boolean)[0]?.split(',')[0]||'';
  return {title:`${name}: ${min<60?min+' min':Math.floor(min/60)+' h '+min%60+' min'}`,note:[late>=4?`${late} min dłużej niż zwykle`:late<=-4?`${-late} min szybciej niż zwykle`:'ruch jak zwykle',bad,by&&'przez '+by].filter(Boolean).join(', '),level:late>=10||bad?'bad':late>=4?'slow':'ok'};
}
export const nextLeave=(time,now)=>{const o=offset(time,now);return o===null?null:now-o*MIN};
