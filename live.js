// Przejazd na żywo: bliska osoba widzi pozycję i godzinę przyjazdu pod tajnym linkiem. Serwer trzyma tylko ostatnie położenie i kasuje je na końcu trasy.
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
export const LIVE_MAX=12*36e5,EVERY=15000;
export const linkOf=(base,id)=>new URL('jazda.html#'+id,base).href;
export function createLive({url='',getJson,load=()=>null,save=()=>{},now=Date.now,secret=()=>hex(16)}){
  let s=load(),at=0,busy=false,registered=!!s;if(!s||!s.id||!(now()-s.t<LIVE_MAX))s=null;
  const send=body=>getJson(url+'/j',{method:'POST',timeout:9000,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:s.id,key:s.key,...body})});
  return {
    enabled:!!url,get active(){return !!s},get id(){return s?.id||null},get failed(){return s?.bad||0},
    /** Klucze powstają w telefonie, żeby link był gotowy od razu (iPhone pozwala udostępniać tylko w chwili dotknięcia). */
    begin(name){s={id:secret(),key:secret(),t:now(),name:String(name||'').slice(0,60),bad:0};at=0;registered=false;save(s);return s.id},
    /** state: {ll, heading, eta (ms), left (m)}; zwraca true, gdy wysłano. */
    async tick(state,force=false){
      if(!s||busy||!state?.ll||!force&&now()-at<EVERY)return false;
      if(now()-s.t>LIVE_MAX){await this.end(false);return false}
      busy=true;at=now();
      try{await send({action:registered?'pos':'start',name:s.name,lon:+state.ll[0].toFixed(5),lat:+state.ll[1].toFixed(5),heading:Math.round(((state.heading||0)%360+360)%360),eta:state.eta?Math.round(state.eta):null,left:Math.max(0,Math.round(state.left||0))});if(s){registered=true;s.bad=0}return true}
      catch(e){if(s){s.bad=(s.bad||0)+1;if(e.status===404&&registered)registered=false}return false}finally{busy=false}
    },
    async end(arrived){if(!s)return;const last=s;s=null;save(null);try{await getJson(url+'/j',{method:'POST',timeout:9000,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:last.id,key:last.key,action:'end',arrived:!!arrived})})}catch(e){}}
  };
}
