// Odjazdy z całej Polski. Śląsk i Kraków: dokładny rozkład z opóźnieniami na żywo (scripts/ztm.py), reszta: spis z rozkładów GTFS (scripts/rozklady.py).
// Czysta logika, sieć wstrzykiwana.
const D=Math.PI/180,KY=D*6378137;
const away=(a,b)=>Math.hypot((b[0]-a[0])*KY*Math.cos(a[1]*D),(b[1]-a[1])*KY);
const fold=s=>String(s).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export const ymd=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
/** Kafle 0,02° × 0,01° w promieniu r metrów. */
export function tilesFor([lon,lat],r){
  const dy=r/KY,dx=dy/Math.cos(lat*D),out=[];for(let x=Math.floor((lon-dx)*50+1e-9);x<=Math.floor((lon+dx)*50+1e-9);x++)for(let y=Math.floor((lat-dy)*100+1e-9);y<=Math.floor((lat+dy)*100+1e-9);y++)out.push(x+'_'+y);return out;
}
const unpack=j=>j.s.map(([id,name,lon,lat,kind,groups])=>({id,name,ll:[lon,lat],kind,groups:groups.map(([l,h,mask,m])=>{let t=0;return {line:j.l[l],head:j.h[h],mask,mins:m.map(v=>t+=v)}})}));
/** Najbliższe odjazdy ze spisu; dzień 0 = manifest.od. Kursy po północy należą do poprzedniego dnia rozkładu. */
export function nextFrom(groups,from,now,hours=6,limit=40){
  const day0=new Date(+from.slice(0,4),+from.slice(4,6)-1,+from.slice(6,8)),out=[];
  for(const back of [1,0]){
    const base=new Date(now.getFullYear(),now.getMonth(),now.getDate()-back),i=Math.round((base-day0)/864e5);if(i<0||i>30)continue;
    for(const g of groups){if(!(g.mask>>i&1))continue;for(const min of g.mins){const at=new Date(base.getFullYear(),base.getMonth(),base.getDate(),0,min).getTime();if(at<now-45e3)continue;if(at>+now+hours*3600e3)break;out.push({line:g.line,head:g.head,at,planned:at,delay:null})}}
  }
  return out.sort((a,b)=>a.at-b.at).slice(0,limit);
}
/** Ten sam kurs z dwóch źródeł (np. pociąg) pokazujemy raz; wersja z opóźnieniem na żywo wygrywa. */
export function mergeRuns(list){
  const seen=new Map();for(const d of [...list].sort((a,b)=>(b.delay!==null)-(a.delay!==null))){const k=Math.round(d.planned/6e4)+'|'+fold(d.head).slice(0,6);if(!seen.has(k))seen.set(k,d)}
  return [...seen.values()].sort((a,b)=>a.at-b.at);
}
/** Przystanek, na który patrzy kamera. face: kierunek kamery, acc: dokładność GPS. Zwraca listę od najlepszego. */
export function aim(stops,pos,face,acc=10){
  const out=[];for(const s of stops){
    const d=away(pos,s.ll),far=s.kind===2?260:130;if(d>far)continue;
    const b=Math.atan2((s.ll[0]-pos[0])*Math.cos(pos[1]*D),s.ll[1]-pos[1])/D,a=Math.abs(((b-face)%360+540)%360-180),wide=Math.min(45,14+Math.atan(acc/Math.max(d,5))/D*.5),here=d<=Math.max(9,Math.min(20,acc*.8));
    if(here||a<=wide)out.push({stop:s,d,here,score:(here?.5*a/90:a/wide)+d/150});
  }
  return out.sort((a,b)=>a.score-b.score);
}
export function createTransit({base,getJson,getBytes=null,live=null}){
  const tiles=new Map(),regions=new Map();let man=null,manAt=0;
  const manifest=()=>{if(!man||Date.now()-manAt>36e5){manAt=Date.now();const old=man;man=getJson(base+'/manifest.json').catch(e=>{man=old;if(!old)manAt=0;throw e})}return man};
  const tile=async k=>{const m=await manifest(),key=m.od+k;if(!tiles.has(key)){if(tiles.size>80)tiles.delete(tiles.keys().next().value);tiles.set(key,getJson(`${base}/k/${k}.json`).then(unpack).catch(e=>{if(e.status===404)return [];tiles.delete(key);throw e}))}return tiles.get(key)};
  const national=async(ll,r)=>{if(!base)return [];const l=await Promise.allSettled(tilesFor(ll,r).map(tile));if(l.length&&l.every(x=>x.status==='rejected'))throw l[0].reason;return l.flatMap(x=>x.value||[]).filter(s=>away(ll,s.ll)<=r)};
  const region=k=>{if(!regions.has(k))regions.set(k,Promise.all(['stops','meta','trips'].map(f=>getJson(`${live.data}${k}/${f}.json`))).then(([s,m,t])=>({k,m,t,stops:s.map(([id,name,lat,lon])=>({id,name,ll:[lon,lat],kind:id.startsWith('k_')?2:id.startsWith('t_')?0:3,region:k})),plans:new Map(),upd:new Map(),updAt:0})).catch(e=>{regions.delete(k);throw e}));return regions.get(k)};
  async function near(ll,r=280){
    const k=live?.regionAt(ll),[a,b]=await Promise.allSettled([national(ll,r),k?region(k).then(g=>g.stops.filter(s=>away(ll,s.ll)<=r)):[]]);
    if(a.status==='rejected'&&!b.value?.length)throw a.reason;const own=(b.value||[]).map(s=>({...s})),out=[...own];
    for(const s of a.value||[]){const twin=s.kind===2&&own.find(o=>o.kind===2&&away(o.ll,s.ll)<250&&fold(o.name).split(' ')[0]===fold(s.name).split(' ')[0]);if(twin)twin.twin=s;else out.push(s)}
    return out.map(s=>({...s,d:away(ll,s.ll)})).sort((x,y)=>x.d-y.d);
  }
  async function updates(g){
    if(!live?.parse||!getBytes||Date.now()-g.updAt<2e4)return;g.updAt=Date.now();const fresh=new Map();
    const got=await Promise.allSettled(live.regions[g.k].live.map(async([p,,u])=>live.parse(await getBytes(live.url+u),p,fresh)));if(got.some(x=>x.status==='fulfilled')){g.upd=fresh;g.fresh=Date.now()}
  }
  async function departures(s,now=new Date(),limit=6){
    let list=[],stale=false,liveOk=false;
    if(s.groups||s.twin){const m=await manifest();list=nextFrom((s.twin||s).groups,m.od,now);const last=new Date(+m.od.slice(0,4),+m.od.slice(4,6)-1,+m.od.slice(6,8)+m.dni);stale=now>=last}
    if(s.region){
      const g=await region(s.region);if(!g.plans.has(s.id))g.plans.set(s.id,getJson(`${live.data}${s.region}/d/${encodeURIComponent(s.id.replaceAll('/','-'))}.json`).catch(e=>{g.plans.delete(s.id);throw e}));
      const plan=await g.plans.get(s.id);await updates(g).catch(()=>{});liveOk=Date.now()-(g.fresh||0)<9e4;
      list=mergeRuns([...list,...live.departures(plan,g.m.days,g.upd,[s.id],now).map(d=>{const t=g.t.trips[d.trip];return {line:t?.[0]||'?',head:t?g.t.heads[t[1]]:'',at:d.at,planned:d.planned,delay:d.delay}})]);if(!g.m.days[ymd(now)])stale=true;
    }
    return {list:list.slice(0,limit),stale,live:liveOk};
  }
  /** Spis w układzie, którego używa panel „Autobusy” (bus.js): te same nazwy plików, dane z okolicy ll. */
  async function panel(ll,r=3500){
    const m=await manifest(),stops=await national(ll,r),byId=new Map(stops.map(s=>[s.id,s])),trips={heads:[],trips:{}},heads=new Map(),days={},masks=new Set();
    for(const s of stops)for(const g of s.groups)masks.add(g.mask);
    for(let i=0;i<m.dni;i++)days[ymd(new Date(+m.od.slice(0,4),+m.od.slice(4,6)-1,+m.od.slice(6,8)+i))]=[...masks].filter(k=>k>>i&1);
    const head=h=>{if(!heads.has(h)){heads.set(h,trips.heads.length);trips.heads.push(h)}return heads.get(h)};for(const s of stops)s.groups.forEach((g,i)=>{trips.trips[s.id+'#'+i]=[g.line,head(g.head)]});
    return async p=>p==='stops.json'?stops.map(s=>[s.id,s.name,s.ll[1],s.ll[0]]):p==='meta.json'?{days}:p==='trips.json'?trips:(byId.get(decodeURIComponent(p.slice(2,-5)))?.groups||[]).flatMap((g,i)=>{const id=decodeURIComponent(p.slice(2,-5));return g.mins.map(t=>[t,g.mask,id+'#'+i,0])});
  }
  return {near,departures,panel,manifest};
}
