// Potwierdzanie zakupów PRO (Cloudflare Worker). Tylko ten serwer rozmawia z Google i tylko on podpisuje uprawnienia.
// Zmienne: PACKAGE, PRODUCTS (po przecinku), ORIGINS. Sekrety: GOOGLE_SA (JSON konta usługi z dostępem do Play Console), SIGN_KEY (prywatny klucz JWK P-256). Powiązanie: LIMIT.
const enc=new TextEncoder(),url64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),text64=s=>url64(enc.encode(s));
export const WEEK=7*864e5;
/** Które stany subskrypcji dają dostęp; CANCELED działa do końca opłaconego okresu. */
export function decide(sub,products,now){
  const s=sub.subscriptionState,items=(sub.lineItems||[]).filter(l=>products.includes(l.productId)),until=Math.max(0,...items.map(l=>Date.parse(l.expiryTime)||0));
  if(!items.length)return {ok:false,why:'inny produkt'};
  return ['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED'].includes(s)&&until>now?{ok:true,until,product:items[0].productId}:{ok:false,why:s==='SUBSCRIPTION_STATE_PENDING'?'płatność oczekuje':'subskrypcja nieaktywna',pending:s==='SUBSCRIPTION_STATE_PENDING'};
}
export async function sign(payload,jwk){const body=text64(JSON.stringify(payload)),key=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);return body+'.'+url64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(body)))}
let access={token:'',until:0};
async function google(sa,now){
  if(access.until>now+6e4)return access.token;
  const t=Math.floor(now/1000),head=text64('{"alg":"RS256","typ":"JWT"}')+'.'+text64(JSON.stringify({iss:sa.client_email,scope:'https://www.googleapis.com/auth/androidpublisher',aud:'https://oauth2.googleapis.com/token',iat:t,exp:t+3600}));
  const der=Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0)),key=await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const jwt=head+'.'+url64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(head)));
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion='+jwt});
  if(!r.ok)throw Error('oauth '+r.status);const j=await r.json();access={token:j.access_token,until:now+j.expires_in*1000};return access.token;
}
export default {async fetch(req,env){
  const origin=req.headers.get('Origin')||'',ok=(env.ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean).includes(origin),cors=ok?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type'}:{};
  const send=(status,o)=>new Response(JSON.stringify(o),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...cors}});
  if(!ok)return send(403,{error:'niedozwolone źródło'});if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST'||new URL(req.url).pathname!=='/pro')return send(404,{error:'nie ma takiego adresu'});
  if(!env.LIMIT||!env.GOOGLE_SA||!env.SIGN_KEY||!env.PACKAGE)return send(503,{error:'serwer nie jest skonfigurowany'});
  if(!(await env.LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'?'})).success)return send(429,{error:'za dużo prób'});
  let b;try{b=JSON.parse((await req.text()).slice(0,4000))}catch(e){return send(400,{error:'złe dane'})}
  if(!/^[\w.\-]{20,2000}$/.test(b?.token||'')||!/^[\w-]{16,64}$/.test(b?.install||''))return send(400,{error:'złe dane'});
  const now=Date.now(),api=`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${env.PACKAGE}/purchases/`;
  try{
    const auth={Authorization:'Bearer '+await google(JSON.parse(env.GOOGLE_SA),now)},r=await fetch(api+'subscriptionsv2/tokens/'+encodeURIComponent(b.token),{headers:auth});
    if(r.status===400||r.status===404||r.status===410)return send(402,{error:'nieznany zakup'});if(!r.ok)throw Error('play '+r.status);
    const sub=await r.json(),d=decide(sub,(env.PRODUCTS||'').split(','),now);if(!d.ok)return send(d.pending?409:402,{error:d.why});
    // bez potwierdzenia w ciągu 3 dni Google zwraca pieniądze i cofa zakup
    if(sub.acknowledgementState==='ACKNOWLEDGEMENT_STATE_PENDING'){const a=await fetch(`${api}subscriptions/${encodeURIComponent(d.product)}/tokens/${encodeURIComponent(b.token)}:acknowledge`,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:'{}'});if(!a.ok)throw Error('ack '+a.status)}
    return send(200,{pass:await sign({v:1,tier:'pro',install:b.install,iat:now,exp:Math.min(d.until,now+WEEK)},JSON.parse(env.SIGN_KEY))});
  }catch(e){console.error(e.message);return send(502,{error:'nie udało się potwierdzić zakupu'})}
}};
