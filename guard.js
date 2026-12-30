// Ochrona przed limitami i awariami usług: po 429/402/503 dajemy serwerowi spokój, a aplikacja działa na danych z pamięci.
export const hostOf=url=>{try{return new URL(url,'https://x').host}catch(e){return 'x'}};
export function createGuard({now=Date.now,base=30000,max=600000}={}){
  const hosts=new Map();
  return {
    /** Rzuca błędem, gdy usługa ma przerwę; nic nie wysyłamy. */
    before(url){const s=hosts.get(hostOf(url));if(s&&s.until>now()){const e=Error('przerwa');e.code=s.code;e.wait=s.until-now();e.paused=true;throw e}},
    after(url,status,retryAfter){
      const h=hostOf(url),s=hosts.get(h)||{fails:0,until:0,code:0};
      if(status===429||status===402||status===503){
        s.fails++;const asked=Number(retryAfter)>0?Number(retryAfter)*1000:retryAfter&&Date.parse(retryAfter)>now()?Date.parse(retryAfter)-now():0;
        s.until=now()+Math.min(max,Math.max(asked,base*2**(s.fails-1)));s.code=status;hosts.set(h,s);
      }else if(status<400)hosts.delete(h);
    },
    paused(){return [...hosts].filter(([,s])=>s.until>now()).map(([host,s])=>({host,code:s.code,seconds:Math.ceil((s.until-now())/1000)}))}
  };
}
/** Komunikat dla kierowcy zamiast kodu błędu. */
export function friendly(e){
  const c=e?.code||e?.status;
  if(c===429||c===402)return 'Chwilowy limit zapytań. Spróbuję ponownie za moment';
  if(c===401||c===403)return 'Usługa odrzuciła dostęp';
  if(c>=500)return 'Usługa jest chwilowo niedostępna';
  if(/przekroczony czas/.test(e?.message||''))return 'Serwer nie odpowiedział na czas';
  if(e instanceof TypeError||/fetch|network|load failed/i.test(e?.message||''))return 'Brak połączenia z internetem';
  return e?.message||'Nieznany błąd';
}
