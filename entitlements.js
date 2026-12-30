// Uprawnienia: kto ma PRO. Aplikacja nie ufa sobie ani telefonowi, tylko podpisanemu dokumentowi z serwera (worker/billing.js).
// Brak sieci nie odbiera PRO: dokument jest ważny 7 dni. Zły podpis, inna instalacja albo zwrot pieniędzy oznaczają FREE, nigdy awarię.
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export async function verifyPass(pass,publicKey,{install,now=Date.now(),subtle=globalThis.crypto?.subtle}={}){
  try{
    if(typeof pass!=='string'||!publicKey||!subtle)return null;
    const [body,sig,extra]=pass.split('.');if(!body||!sig||extra)return null;
    const key=await subtle.importKey('jwk',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    if(!await subtle.verify({name:'ECDSA',hash:'SHA-256'},key,b64(sig),new TextEncoder().encode(body)))return null;
    const p=JSON.parse(new TextDecoder().decode(b64(body)));
    return p.v===1&&p.tier==='pro'&&p.install===install&&p.exp>now&&p.iat<now+864e5?p:null; // zegar cofnięty o ponad dobę nie przedłuża PRO
  }catch(e){return null}
}
/**
 * store: {get(k),set(k,v),del(k)}; billing: {purchases():Promise<[{token,product}]>} albo null poza aplikacją; exchange(purchase,install): Promise<pass>
 * release=false: wersja testowa, w której poziom wybiera się przełącznikiem.
 */
export function createEntitlements({store,billing=null,exchange,publicKey,install,release,now=Date.now,subtle}){
  let state={tier:'free',reason:'start',until:0};const listeners=new Set();
  const set=(tier,reason,until=0)=>{const changed=state.tier!==tier;state={tier,reason,until};if(changed)for(const f of listeners)try{f(state)}catch(e){console.error('[pro]',e)}return state};
  async function cached(){return verifyPass(store.get('pass'),publicKey,{install,now:now(),subtle})}
  return {
    get state(){return state},onChange(f){listeners.add(f);return ()=>listeners.delete(f)},
    preview(tier){if(release)return state;store.set('preview',tier);return set(tier,'podgląd')},
    async load(){
      if(!release)return set(store.get('preview')==='free'?'free':'pro','podgląd');
      const p=await cached();return p?set('pro','aktywne',p.exp):set('free',store.get('pass')?'wygasło':'brak zakupu');
    },
    /** Przy starcie, po zakupie i po powrocie do aplikacji. */
    async refresh(){
      if(!release)return state;
      let list;try{list=billing?await billing.purchases():null}catch(e){list=null}
      if(list&&!list.length){store.del('pass');return set('free','brak zakupu')} // sklep odpowiedział, że nic nie kupiono
      if(list)for(const x of list){
        try{const pass=await exchange(x,install),p=await verifyPass(pass,publicKey,{install,now:now(),subtle});if(p){store.set('pass',pass);return set('pro','aktywne',p.exp)}}
        catch(e){if(e?.revoked){store.del('pass');return set('free',e.message||'zakup nieaktywny')}} // błąd sieci: zostajemy przy tym, co mamy
      }
      const p=await cached();return p?set('pro','bez połączenia ze sklepem',p.exp):set('free',list?'nie udało się potwierdzić zakupu':'brak połączenia ze sklepem');
    }
  };
}
