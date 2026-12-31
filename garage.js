// Garaż: jakim autem jedziemy na ekranie. Zmienia tylko wygląd; trasa i zakazy zależą od rodzaju pojazdu i wymiarów z ustawień.
// Marki i modele są wymyślone na potrzeby aplikacji. Czysta logika wyboru jest na górze, panel niżej.
import {cleanOwn,ownSpec,ownStore,KINDS} from './mojeauto.js?v=88';
export const CARS=[
  {id:'sedan',name:'Sedan',kind:'Limuzyna',paint:'#8f979f',free:true},
  {id:'suv',brand:'Halnik',name:'Turnia',badge:'X4',kind:'SUV',paint:'#4b5a66'},
  {id:'kombi',brand:'Halnik',name:'Dukt',badge:'2.0',kind:'Kombi',paint:'#2c3e57'},
  {id:'hatch',brand:'Orwid',name:'Skwer',badge:'1.2',kind:'Miejski',paint:'#a8262b'},
  {id:'volt',brand:'Orwid',name:'Iskra',badge:'E',kind:'Elektryczny',paint:'#c9ced2'},
  {id:'gt',brand:'Orwid',name:'Szpon',badge:'V8',kind:'Sportowy',paint:'#d8a516'},
  {id:'pickup',brand:'Halnik',name:'Bukowiec',badge:'4x4',kind:'Pickup',paint:'#5a6350'},
  {id:'van',brand:'Orwid',name:'Tobół',badge:'L2',kind:'Dostawczy',paint:'#e4e6e7'}
];
export const CABS=[{id:'std',name:'Standard',kind:'Kabina podstawowa',paint:'#4d6076',free:true},{id:'high',brand:'Borun',name:'Szlak',kind:'Wysoka z sypialnią',paint:'#a11f28'},{id:'nose',brand:'Kolbar',name:'Długi',kind:'Klasyk z długim nosem',paint:'#1f3a5c'}];
export const TRAILERS=[{id:'box',name:'Furgon',free:true},{id:'curtain',name:'Firanka',tarp:'#24508c'},{id:'reefer',name:'Chłodnia',tarp:'#1c7a4a'},{id:'container',name:'Kontener',tarp:'#8a3a22'},{id:'tank',name:'Cysterna',tarp:'#24508c'},{id:'tipper',name:'Wywrotka',tarp:'#6a6f74'}];
export const PAINTS=[['Srebrny','#8f979f'],['Biały','#e4e6e7'],['Czarny','#15171a'],['Grafit','#4b5a66'],['Granat','#24395c'],['Błękit','#3c7fb5'],['Zieleń','#2f5a44'],['Oliwka','#5a6350'],['Czerwień','#a8262b'],['Pomarańcz','#cf6a14'],['Żółty','#d8a516'],['Piasek','#b5a58a']];
const one=(list,id)=>list.find(x=>x.id===id)||list[0],hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:null;
/** Zapisany wybór po sprawdzeniu; bez PRO wracają modele podstawowe, ale wybór zostaje zapamiętany. */
export function pickRide(saved,pro){
  const s=saved&&typeof saved==='object'?saved:{},ok=(list,id)=>{const x=one(list,id);return pro||x.free?x:list[0]};
  const own=pro&&s.car==='own'?cleanOwn(s.own):null;
  return {own,car:own?{id:'own',name:own.name,kind:'Moje auto',paint:own.paint}:ok(CARS,s.car),cab:ok(CABS,s.cab),trailer:ok(TRAILERS,s.trailer),paint:pro&&!own?hex(s.paint):null,cabPaint:pro?hex(s.cabPaint):null};
}
export const carSpec=r=>r.own?ownSpec(r.own):({body:r.car.id,name:r.car.brand||'',badge:r.car.badge||'',paint:r.paint||r.car.paint});
export const lorrySpec=(r,truck)=>({truck,cab:r.cab.id,trailer:r.trailer.id,paint:r.cabPaint||r.cab.paint,tarp:r.trailer.tarp,name:r.cab.brand||''});
export const rideName=r=>[r.car.brand,r.car.name].filter(Boolean).join(' ');

/** Panel wyboru. get/set: zapisany wybór, pro(): czy jest PRO, lorry(): czy jedziemy ciężarówką, icon(nazwa) → svg. */
export function initGarage({get,set,pro,lorry,offer,icon}){
  const el=document.createElement('div');el.id='garage';el.className='box';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Garaż');document.body.append(el);
  const make=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};let tab='car',wizard=null,mini=null,word='';
  const cards=(list,key,cur,prefix)=>{const g=make('div','rides');for(const x of list){const locked=!pro()&&!x.free,b=make('button',x.id===cur?'on':''),i=make('img');i.src=`./assets/garaz/${prefix}${x.id}.webp`;i.alt='';i.loading='lazy';i.width=240;i.height=140;
    const t=make('span');t.append(make('b','',[x.brand,x.name].filter(Boolean).join(' ')));if(x.kind)t.append(make('small','',x.kind));b.append(i,t);if(locked){const p=make('em','','PRO');b.append(p)}b.setAttribute('aria-pressed',x.id===cur);
    b.onclick=()=>{if(locked){close();offer();return}set({...get(),[key]:x.id,...(key==='car'?{paint:null}:key==='cab'?{cabPaint:null}:{})});draw()};g.append(b)}return g};
  const paints=(key,cur)=>{const g=make('div','paints');for(const [name,c] of PAINTS){const b=make('button',c===cur?'on':'');b.style.background=c;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',c===cur);b.onclick=()=>{if(!pro()){close();offer();return}const s=get();set(key==='paint'&&s.car==='own'&&s.own?{...s,own:{...s.own,paint:c}}:{...s,[key]:c});draw()};g.append(b)}return g};
  /* własne auto: pierwsza karta na liście i kreator wczytywany dopiero na żądanie */
  const stop=()=>{wizard?.dispose?.();wizard=null};
  async function create(){
    if(!pro()){close();offer();return}const mine=wizard={};
    try{const m=await import('./mojeauto-ui.js?v=88');if(wizard!==mine)return;
      wizard=m.openOwn({root:el,own:get().own,paints:PAINTS,icon,back(){stop();el.scrollTop=0;draw()},close,save(own,note){stop();mini=null;word=note;el.scrollTop=0;set({...get(),car:'own',own,paint:null});draw()},remove(){stop();mini=null;el.scrollTop=0;const {own,...rest}=get();set({...rest,car:rest.car==='own'?'sedan':rest.car});draw()}});
    }catch(e){console.error('[moje auto]',e);if(wizard===mine){wizard=null;word='Nie udało się otworzyć. Sprawdź internet i spróbuj jeszcze raz.';draw()}}
  }
  function ownCard(cur){
    const own=cleanOwn(get().own),b=make('button',cur==='own'?'on own':'own'),pic=make('span','pic'),t=make('span');pic.innerHTML=icon('car');t.append(make('b','',own?own.name:'Dodaj swoje auto'),make('small','',own?'Moje auto, '+KINDS.find(k=>k[0]===own.body)[1].toLowerCase():'Prawdziwe wymiary, kolor i zdjęcie'));b.append(pic,t);if(!pro())b.append(make('em','','PRO'));b.setAttribute('aria-pressed',cur==='own');
    if(own){const show=u=>{const i=make('img');i.src=u;i.alt='';pic.replaceChildren(i)};if(mini)show(mini);else ownStore().get('mini').then(f=>{if(f){mini=URL.createObjectURL(new Blob([f.buf],{type:f.type}));show(mini)}})}
    b.onclick=()=>{if(!pro()){close();offer();return}if(!own)return create();set({...get(),car:'own',paint:null});draw()};return b;
  }
  function draw(){
    stop();
    const r=pickRide(get(),pro()),y=el.scrollTop;el.textContent='';const h=make('header'),x=make('button');x.innerHTML=icon('close');x.setAttribute('aria-label','Zamknij');x.onclick=close;h.append(make('b','','Garaż'),x);
    const tabs=make('div','presets');for(const [id,n] of [['car','Auta'],['truck','Ciężarówki']]){const b=make('button',tab===id?'on':'',n);b.onclick=()=>{tab=id;el.scrollTop=0;draw()};tabs.append(b)}el.append(h,tabs);
    if(tab==='car'){const g=cards(CARS,'car',r.car.id,'');g.prepend(ownCard(r.car.id));el.append(g);if(r.own){const b=make('button','mine','Zmień moje auto');b.onclick=create;el.append(b)}if(word){el.append(make('p','',word));word=''}el.append(make('h3','','Kolor'),paints('paint',r.paint||r.car.paint))}
    else el.append(cards(CABS,'cab',r.cab.id,'kabina-'),make('h3','','Kolor kabiny'),paints('cabPaint',r.cabPaint||r.cab.paint),make('h3','','Naczepa'),cards(TRAILERS,'trailer',r.trailer.id,'naczepa-'));
    el.append(make('p','',tab==='car'?'Zmienia tylko wygląd auta na ekranie.'+(r.own?'':' Marki są wymyślone.'):'Zmienia tylko wygląd. Wymiary i zakazy ustawiasz w „Wymiary ciężarówki”. Małe ciężarówki mają zawsze kabinę podstawową.'));el.scrollTop=y;
  }
  const close=()=>{stop();el.hidden=true};
  return {open(){tab=lorry()?'truck':'car';draw();el.hidden=false;el.scrollTop=0},close,redraw(){if(!el.hidden&&!(wizard&&pro()))draw()}};
}
