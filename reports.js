// Zgłoszenia kierowców. Bez serwera (CONFIG.services.reports pusty) działają tylko w tym telefonie i mówimy o tym wprost.
import {distance,project,angleDiff,bearing} from './lib/geo.js';
const H=36e5;
export const TYPES={police:{name:'Kontrola',ttl:H},accident:{name:'Wypadek',ttl:1.5*H},jam:{name:'Korek',ttl:.75*H},hazard:{name:'Zagrożenie',ttl:H},shoulder:{name:'Auto na poboczu',ttl:.5*H},works:{name:'Roboty',ttl:72*H,first:24*H},pothole:{name:'Dziura',ttl:14*24*H,first:72*H},closure:{name:'Zamknięta droga',ttl:6*H,first:2*H}};
export const alive=(r,now)=>!!TYPES[r.type]&&r.until>now&&!(r.no>=2&&r.no>r.yes);
/** To samo w promieniu 120 m to potwierdzenie, nie drugi wpis. */
export function addReport(list,{type,ll,heading=null},now,id){
  const same=list.find(r=>r.type===type&&alive(r,now)&&distance(r.ll,ll)<120);
  if(same)return {list:list.map(r=>r===same?{...r,yes:r.yes+1,until:Math.max(r.until,now+TYPES[type].ttl)}:r),report:same,fresh:false};
  const report={id,type,ll:ll.map(v=>+v.toFixed(5)),heading:heading===null?null:Math.round(heading),t:now,until:now+(TYPES[type].first||TYPES[type].ttl),yes:1,no:0,mine:true};
  return {list:[...list.filter(r=>alive(r,now)),report].slice(-200),report,fresh:true};
}
export function voteOn(list,id,still,now){return list.map(r=>r.id!==id?r:still?{...r,yes:r.yes+1,until:Math.max(r.until,now+TYPES[r.type].ttl/2)}:{...r,no:r.no+1,until:r.mine?now:r.until-TYPES[r.type].ttl/4})}
/** Zgłoszenia leżące na trasie i dotyczące naszego kierunku. */
export function reportEvents(list,coords,cum,now){
  const out=[];
  for(const r of list){
    if(!alive(r,now))continue;const p=project(coords,cum,r.ll);if(p.off>30)continue;
    if(r.heading!==null){let i=1;while(i<cum.length-1&&cum[i]<p.along)i++;if(angleDiff(r.heading,bearing(coords[i-1],coords[i]))>70)continue}
    out.push({id:'z'+r.id,report:r.id,kind:r.type,at:p.along,end:p.along,position:r.ll,source:'zgłoszenie',votes:r.yes,unsure:r.yes<2&&!r.mine,mine:!!r.mine,t:r.t});
  }
  return out;
}
const cellOf=([lon,lat])=>[Math.floor(lon/.1),Math.floor(lat/.1)];
export function createReports({url='',getJson,load,save,id=()=>crypto.randomUUID(),now=Date.now}){
  let own=(load()||[]).filter(r=>alive(r,now())),remote=[],at=0,cell='',busy=false;
  const all=()=>{const seen=new Set(own.map(r=>r.id));return [...own,...remote.filter(r=>!seen.has(r.id))]},keep=()=>save(own);
  const send=(path,body)=>getJson(url+path,{method:'POST',timeout:8000,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {
    shared:!!url,all,
    async add(type,ll,heading,device){
      const r=addReport(all(),{type,ll,heading},now(),id());
      let sent=r.fresh?r.report.id:null;if(r.fresh)own=[...own,r.report];else own=own.map(o=>r.list.find(x=>x.id===o.id)||o);keep();
      if(url)try{const s=await send('/r',{type,lon:ll[0],lat:ll[1],heading:heading===null?null:Math.round(heading),device});if(s?.id&&r.fresh){own=own.map(o=>o.id===r.report.id?{...o,id:s.id}:o);sent=s.merged?null:s.id;keep()}return {ok:true,shared:true,id:sent}}catch(e){return {ok:true,shared:false,error:e.message,id:sent}}
      return {ok:true,shared:false,id:sent};
    },
    vote(idr,still,device){own=voteOn(own,idr,still,now()).filter(r=>alive(r,now()));remote=voteOn(remote,idr,still,now());keep();if(url)send('/v',{id:idr,still,device}).catch(()=>{})},
    /** Wycofanie własnego, omyłkowego zgłoszenia. */
    async withdraw(idr,device){own=own.filter(r=>r.id!==idr);remote=remote.filter(r=>r.id!==idr);keep();if(url)try{await send('/v',{id:idr,still:false,device})}catch(e){return false}return true},
    /** Co 45 s albo po wjeździe w nowy kwadrat 0,1°. Serwer dostaje tylko numer kwadratu, nie pozycję. */
    async refresh(pos){
      if(!url||busy)return false;const c=cellOf(pos).join('/');if(c===cell&&now()-at<45000)return false;busy=true;
      try{const j=await getJson(url+'/r/'+c,{timeout:8000});remote=(j.reports||[]).filter(r=>alive(r,now()));cell=c;at=now();return true}catch(e){at=now()-15000;cell=c;return false}finally{busy=false}
    }
  };
}
