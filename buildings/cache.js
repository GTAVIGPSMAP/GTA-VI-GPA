// Pamięć podręczna: najpierw RAM (LRU), potem IndexedDB z limitem rozmiaru i terminem ważności.
// Gdy IndexedDB jest niedostępne (tryb prywatny), wszystko działa dalej na samej pamięci RAM.
// Dwa magazyny: data (duże treści) i meta (rozmiar, daty), żeby sprzątanie nie czytało megabajtów.
//   data: {key, data}                      klucze: gp/manifest, gp/<wersja>/<x>/<y>, osm/<lon>/<lat>
//   meta: {key, size, used, expires}       indeks: used
const DB='viceBuildings',VERSION=1;
const wrap=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const limit=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('IndexedDB nie odpowiada')),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);no(e)})});
/** Które wpisy usunąć: przeterminowane, potem najdawniej używane, aż zmieścimy się w limicie. */
export function toEvict(rows,now,maxBytes){
  const out=[],alive=[];
  for(const r of rows)(r.expires+30*864e5<now?out:alive).push(r); // przeterminowane trzymamy 30 dni na wypadek braku sieci
  let sum=alive.reduce((s,r)=>s+r.size,0);
  for(const r of alive.sort((a,b)=>a.used-b.used)){if(sum<=maxBytes)break;sum-=r.size;out.push(r)}
  return out.map(r=>r.key);
}
export function createCache({maxBytes=60e6,ram=24,idb=globalThis.indexedDB,now=Date.now}={}){
  const memory=new Map(),pending=new Map();
  let opening=null,timer=0;
  const open=()=>opening||=limit(new Promise((ok,no)=>{
    if(!idb)return no(Error('brak IndexedDB'));
    const q=idb.open(DB,VERSION);
    q.onupgradeneeded=()=>{q.result.createObjectStore('data',{keyPath:'key'});q.result.createObjectStore('meta',{keyPath:'key'}).createIndex('used','used')};
    q.onsuccess=()=>{q.result.onversionchange=()=>{q.result.close();opening=null};ok(q.result)};q.onerror=()=>no(q.error);
  }),3000);
  const done=tx=>new Promise((ok,no)=>{tx.oncomplete=()=>ok();tx.onerror=tx.onabort=()=>no(tx.error)});
  const remember=(key,row)=>{memory.delete(key);memory.set(key,row);while(memory.size>ram)memory.delete(memory.keys().next().value)};
  async function read(key){
    if(memory.has(key)){const r=memory.get(key);remember(key,r);return r}
    try{
      const db=await open(),tx=db.transaction(['data','meta']);
      const [d,m]=await limit(Promise.all([wrap(tx.objectStore('data').get(key)),wrap(tx.objectStore('meta').get(key))]),2000);
      if(!d||!m)return null;
      const row={data:d.data,expires:m.expires};remember(key,row);
      const t=db.transaction('meta','readwrite');done(t).catch(()=>{});t.objectStore('meta').put({...m,used:now()});
      return row;
    }catch(e){return null}
  }
  async function write(key,data,ttl){
    const expires=now()+ttl,size=typeof data==='string'?data.length:JSON.stringify(data).length;
    remember(key,{data,expires});
    try{
      const tx=(await open()).transaction(['data','meta'],'readwrite'),end=done(tx);
      tx.objectStore('data').put({key,data});tx.objectStore('meta').put({key,size,used:now(),expires});
      await end;clearTimeout(timer);timer=setTimeout(prune,10000);timer.unref?.();
    }catch(e){/* zostaje w pamięci RAM */}
  }
  async function prune(){
    try{
      const db=await open(),gone=toEvict(await wrap(db.transaction('meta').objectStore('meta').getAll()),now(),maxBytes);
      if(!gone.length)return;
      const tx=db.transaction(['data','meta'],'readwrite');done(tx).catch(()=>{});
      for(const k of gone){tx.objectStore('data').delete(k);tx.objectStore('meta').delete(k)}
    }catch(e){}
  }
  /**
   * Świeży wpis z cache albo load(). Równoległe prośby o ten sam klucz dają jedno pobranie.
   * Gdy sieć zawiedzie, oddaje przeterminowany wpis, jeśli go ma.
   */
  function get(key,load,ttl){
    if(pending.has(key))return pending.get(key);
    const job=(async()=>{
      const row=await read(key);
      if(row&&row.expires>now())return {data:row.data,from:'cache'};
      try{const data=await load();write(key,data,ttl);return {data,from:'sieć'}}
      catch(e){if(row)return {data:row.data,from:'cache (stary)'};throw e}
    })().finally(()=>pending.delete(key));
    pending.set(key,job);return job;
  }
  return {get,prune};
}
