// Pośrednik usług dla wersji komercyjnej (Cloudflare Worker). Klucze i adresy serwerów są tylko tutaj, w zmiennych środowiska.
// Mapboxa celowo nie obsługuje: jego regulamin zabrania rozdawania map przez pośrednika.
// Zmienne: OVERPASS_URL, PHOTON_URL, ROUTING_URL (Valhalla), CONTACT (e-mail dla MET Norway), ORIGINS (po przecinku), sekret ROUTING_KEY.
// Powiązanie LIMIT (rate limiting) jest wymagane: bez niego serwer odmawia, zamiast wystawić usługi bez ograniczeń.
const MAX_BODY=20000;
export const ROUTES={
  '/osm':{method:'POST',up:e=>e.OVERPASS_URL,ttl:86400},
  '/szukaj':{method:'GET',up:e=>e.PHOTON_URL,allow:['q','lat','lon','limit','bbox'],ttl:86400},
  '/trasa':{method:'POST',up:e=>e.ROUTING_URL,key:e=>e.ROUTING_KEY,json:true},
  '/pogoda':{method:'GET',up:()=>'https://api.met.no/weatherapi/locationforecast/2.0/compact',allow:['lat','lon'],ttl:3600,agent:true}
};
const answer=(status,error,cors,extra={})=>new Response(JSON.stringify({error}),{status,headers:{'Content-Type':'application/json; charset=utf-8',...cors,...extra}});
export default {async fetch(req,env,ctx){
  const url=new URL(req.url),route=ROUTES[url.pathname],origin=req.headers.get('Origin')||'',ok=(env.ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean).includes(origin);
  const cors=ok?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type','Access-Control-Expose-Headers':'Retry-After'}:{};
  if(!ok)return answer(403,'niedozwolone źródło',cors);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(!route)return answer(404,'nie ma takiego adresu',cors);
  if(req.method!==route.method)return answer(405,'zła metoda',cors);
  const up=route.up(env);if(!up||!env.LIMIT)return answer(503,'usługa nie jest skonfigurowana',cors);
  const {success}=await env.LIMIT.limit({key:(req.headers.get('CF-Connecting-IP')||'?')+url.pathname});
  if(!success)return answer(429,'za dużo zapytań',cors,{'Retry-After':'60'});
  const to=new URL(up);for(const k of route.allow||[])if(url.searchParams.has(k))to.searchParams.set(k,url.searchParams.get(k).slice(0,200));
  if(route.key?.(env))to.searchParams.set('api_key',route.key(env));
  const body=req.method==='POST'?await req.text():undefined;if(body&&body.length>MAX_BODY)return answer(413,'za duże zapytanie',cors);
  const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url.pathname+to.search+(body||''))))].map(b=>b.toString(16).padStart(2,'0')).join(''),key=new Request('https://cache.local/'+id);
  const hit=route.ttl&&await caches.default.match(key);
  if(hit){const h=new Headers(hit.headers);for(const [k,v] of Object.entries(cors))h.set(k,v);return new Response(hit.body,{status:hit.status,headers:h})}
  try{
    const r=await fetch(to,{method:req.method,body,signal:AbortSignal.timeout(28000),headers:{...(body?{'Content-Type':route.json?'application/json':'application/x-www-form-urlencoded'}:{}),...(route.agent?{'User-Agent':'nawigacja3d/1.0 '+(env.CONTACT||'')}:{})}});
    const data=await r.arrayBuffer(),h={'Content-Type':r.headers.get('Content-Type')||'application/json'};
    if(r.ok&&route.ttl)ctx.waitUntil(caches.default.put(key,new Response(data,{headers:{...h,'Cache-Control':'public, max-age='+route.ttl}})));
    const wait=r.headers.get('Retry-After');return new Response(r.ok?data:JSON.stringify({error:'usługa '+r.status}),{status:r.status,headers:{...h,...cors,...(wait?{'Retry-After':wait}:{})}});
  }catch(e){return answer(504,'usługa nie odpowiada',cors)}
}};
