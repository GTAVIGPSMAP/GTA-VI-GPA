// Zapis przejazdu do sprawdzenia błędów: odczyty GPS, zdarzenia nawigacji i płynność. Zostaje w telefonie, wysyła go tylko kierowca.
const D=Math.PI/180,hav=(a,b)=>Math.hypot((b[0]-a[0])*D*Math.cos((a[1]+b[1])/2*D),(b[1]-a[1])*D)*6378137,r5=v=>Math.round(v*1e5)/1e5;
export const KEEP=3,MAX=5*3600; // tyle przejazdów i odczytów
export function createRecorder({now=Date.now,save=()=>{},version=''}={}){
  let ride=null,f=null,saved=0;
  const flush=()=>{if(f?.n){ride.f.push([Math.round((f.at-ride.t)/1000),Math.round(f.sum/f.n),Math.round(f.max),f.bad]);f=null}};
  return {
    get on(){return !!ride},
    start(meta={}){ride={v:1,w:version,t:now(),meta,g:[],e:[],f:[],km:0};f=null;saved=now()},
    /** Odczyt z telefonu, przed naszym filtrem: [ms od startu, dł., szer., dokładność, m/s, kierunek, opóźnienie ms]. */
    fix(p){
      if(!ride||ride.g.length>=MAX)return;const c=p.coords,q=[now()-ride.t,Math.round(c.longitude*1e6)/1e6,Math.round(c.latitude*1e6)/1e6,Math.round(c.accuracy),c.speed>=0?Math.round(c.speed*10)/10:-1,c.heading>=0?Math.round(c.heading):-1,Math.round(now()-p.timestamp)],a=ride.g.at(-1);
      if(a){const d=hav([a[1],a[2]],[q[1],q[2]]);if(d>4&&d<2000)ride.km+=d/1000}ride.g.push(q);
      if(now()-saved>15000){saved=now();flush();save(ride)}
    },
    event(kind,data=null){if(ride&&ride.e.length<2000)ride.e.push([now()-ride.t,kind,data])},
    /** Trasa: rzadsza linia wystarczy do odtworzenia. */
    route(coords,why){if(!ride)return;const out=[];for(const p of coords)if(!out.length||hav(out.at(-1),p)>12)out.push([r5(p[0]),r5(p[1])]);const e=coords.at(-1);if(e)out.push([r5(e[0]),r5(e[1])]);this.event('trasa',{why,line:out.slice(0,1500)})},
    frame(ms){if(!ride||ms>1000)return;f||={at:now(),n:0,sum:0,max:0,bad:0};f.n++;f.sum+=ms;f.max=Math.max(f.max,ms);if(ms>60)f.bad++;if(now()-f.at>5000)flush()},
    stop(){if(!ride)return null;flush();const r=ride;ride=null;r.end=now();if(r.g.length>5)save(r);return r}
  };
}
/** Usuwa okolicę startu i mety, także z zapisanych tras, żeby plik nie zdradzał adresów. */
export function trim(ride,metres=300){
  const g=ride.g;if(g.length<2)return {...ride,g:[],e:[]};
  const ends=[[g[0][1],g[0][2]],[g.at(-1)[1],g.at(-1)[2]]];for(const e of ride.e)if(e[1]==='trasa'&&e[2]?.line?.length)ends.push(e[2].line[0],e[2].line.at(-1));
  const ok=p=>ends.every(q=>hav(p,q)>metres);
  // z trasy zostaje najdłuższy ciągły kawałek poza okolicą końców
  const run=line=>{let best=[],cur=[];for(const p of line){if(ok(p))cur.push(p);else{if(cur.length>best.length)best=cur;cur=[]}}return cur.length>best.length?cur:best};
  return {...ride,meta:{...ride.meta,cut:metres},g:g.filter(q=>ok([q[1],q[2]])),e:ride.e.map(e=>e[1]==='trasa'?[e[0],e[1],{...e[2],line:run(e[2].line)}]:e)};
}
export function keepRides(list,ride){return [ride,...(list||[]).filter(r=>r.t!==ride.t)].slice(0,KEEP)}
export const label=r=>({when:new Date(r.t).toLocaleString('pl-PL',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}),info:`${r.km.toFixed(1).replace('.',',')} km, ${Math.max(1,Math.round(((r.end||r.t+(r.g.at(-1)?.[0]||0))-r.t)/60000))} min`});
/** Kawałek przejazdu od ostatniego zapisu: sam przyrost, jako gotowy tekst. mark: ile już zapisano. */
export function slicePart(ride,mark){const {g,e,f,...head}=ride,part=JSON.stringify({...head,g:g.slice(mark.g),e:e.slice(mark.e),f:f.slice(mark.f)});mark.g=g.length;mark.e=e.length;mark.f=f.length;mark.n++;return part}
/** Kawałki (po kolei) → cały przejazd. */
export function joinParts(parts){let r=null;for(const s of parts){const p=typeof s==='string'?JSON.parse(s):s;r=r?{...p,g:r.g.concat(p.g),e:r.e.concat(p.e),f:r.f.concat(p.f)}:p}return r}
/** Mały magazyn w IndexedDB. W czasie jazdy dopisuje tylko nowe odczyty: przepisywanie całych przejazdów zatrzymywało obraz co 16 s. */
export function rideStore(idb=globalThis.indexedDB){
  let db=null,mark={t:null};const open=()=>db||=new Promise((ok,no)=>{const r=idb.open('przejazdy',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),wrap=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const at=async(mode='readonly')=>(await open()).transaction('d',mode).objectStore('d'),key=(t,n)=>'p/'+t+'/'+String(n).padStart(6,'0'),timeOf=k=>+k.split('/')[1];
  const keys=async()=>(await wrap((await at()).getAllKeys())).filter(k=>String(k).startsWith('p/')).sort(),ridesOf=l=>[...new Set(l.map(timeOf))].sort((a,b)=>b-a);
  const all=async()=>{try{
    const l=await keys(),old=await wrap((await at()).get('lista'))||[],out=[];
    for(const t of ridesOf(l)){const s=await at();out.push(joinParts(await Promise.all(l.filter(k=>timeOf(k)===t).map(k=>wrap(s.get(k))))))}
    return [...out,...old.filter(o=>!out.some(r=>r.t===o.t))].sort((a,b)=>b.t-a.t).slice(0,KEEP);
  }catch(e){return []}};
  // porządki dopiero po jeździe: stare przejazdy znikają, a lista z dawnej wersji przechodzi na kawałki
  const tidy=async()=>{const old=await wrap((await at()).get('lista'));if(old){const s=await at('readwrite');for(const r of old)s.put(JSON.stringify(r),key(r.t,0));await wrap(s.delete('lista'))}const l=await keys(),drop=ridesOf(l).slice(KEEP);if(drop.length){const s=await at('readwrite');for(const k of l)if(drop.includes(timeOf(k)))s.delete(k)}};
  let chain=Promise.resolve();
  return {all,
    save(r){if(mark.t!==r.t)mark={t:r.t,g:0,e:0,f:0,n:0};const k=key(r.t,mark.n),part=slicePart(r,mark);return chain=chain.then(async()=>{await wrap((await at('readwrite')).put(part,k));if(r.end)await tidy()}).catch(e=>console.warn('[zapis przejazdu]',e))},
    clear:()=>chain=chain.then(async()=>wrap((await at('readwrite')).clear())).catch(()=>{})};
}
