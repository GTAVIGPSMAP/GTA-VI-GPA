// Powłoka aplikacji bez internetu. Strona zawsze najpierw z sieci (nigdy nie utknie na starej wersji), pliki z ?v= i vendor z pamięci.
// Map, tras i danych nie zapisujemy: Mapbox tego zabrania, a resztą zarządza IndexedDB z terminem ważności.
const NAME='powloka-58';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('powloka-')&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  // sama biblioteka mapy (kod, nie dane); bez niej aplikacja nie wstanie bez zasięgu
  if(e.request.method==='GET'&&u.host==='api.mapbox.com'&&/^\/mapbox-gl-js\/v[\d.]+\/[\w.-]+$/.test(u.pathname)){e.respondWith(caches.match(u.href,{ignoreVary:true}).then(r=>r||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();e.waitUntil(caches.open('biblioteka').then(async x=>{for(const k of await x.keys())if(k.url.split('/').pop()===u.pathname.split('/').pop()&&k.url!==u.href)await x.delete(k);await x.put(u.href,c)}))}return r})));return}
  if(e.request.method!=='GET'||u.origin!==location.origin||/\/data\//.test(u.pathname))return;
  const save=r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(NAME).then(x=>x.put(key,c)))}return r},page=e.request.mode==='navigate',key=page?u.origin+u.pathname:e.request;
  if(!page&&(u.searchParams.has('v')||/\/vendor\//.test(u.pathname)))e.respondWith(caches.match(key).then(r=>r||fetch(e.request).then(save)));
  else e.respondWith(fetch(e.request,{cache:'no-cache'}).then(save).catch(()=>caches.match(key).then(r=>r||Response.error())));
});
