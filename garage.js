// Garaż: jakim autem jedziemy na ekranie. Zmienia tylko wygląd; trasa i zakazy zależą od rodzaju pojazdu i wymiarów z ustawień.
// Marki i modele są wymyślone na potrzeby aplikacji. Czysta logika wyboru jest na górze, panel niżej.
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
  return {car:ok(CARS,s.car),cab:ok(CABS,s.cab),trailer:ok(TRAILERS,s.trailer),paint:pro?hex(s.paint):null,cabPaint:pro?hex(s.cabPaint):null};
}
export const carSpec=r=>({body:r.car.id,name:r.car.brand||'',badge:r.car.badge||'',paint:r.paint||r.car.paint});
export const lorrySpec=(r,truck)=>({truck,cab:r.cab.id,trailer:r.trailer.id,paint:r.cabPaint||r.cab.paint,tarp:r.trailer.tarp,name:r.cab.brand||''});
export const rideName=r=>[r.car.brand,r.car.name].filter(Boolean).join(' ');

/** Panel wyboru. get/set: zapisany wybór, pro(): czy jest PRO, lorry(): czy jedziemy ciężarówką, icon(nazwa) → svg. */
export function initGarage({get,set,pro,lorry,offer,icon}){
  const el=document.createElement('div');el.id='garage';el.className='box';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Garaż');document.body.append(el);
  const make=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};let tab='car';
  const cards=(list,key,cur,prefix)=>{const g=make('div','rides');for(const x of list){const locked=!pro()&&!x.free,b=make('button',x.id===cur?'on':''),i=make('img');i.src=`./assets/garaz/${prefix}${x.id}.webp`;i.alt='';i.loading='lazy';i.width=240;i.height=140;
    const t=make('span');t.append(make('b','',[x.brand,x.name].filter(Boolean).join(' ')));if(x.kind)t.append(make('small','',x.kind));b.append(i,t);if(locked){const p=make('em','','PRO');b.append(p)}b.setAttribute('aria-pressed',x.id===cur);
    b.onclick=()=>{if(locked){close();offer();return}set({...get(),[key]:x.id,...(key==='car'?{paint:null}:key==='cab'?{cabPaint:null}:{})});draw()};g.append(b)}return g};
  const paints=(key,cur)=>{const g=make('div','paints');for(const [name,c] of PAINTS){const b=make('button',c===cur?'on':'');b.style.background=c;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',c===cur);b.onclick=()=>{if(!pro()){close();offer();return}set({...get(),[key]:c});draw()};g.append(b)}return g};
  function draw(){
    const r=pickRide(get(),pro()),y=el.scrollTop;el.textContent='';const h=make('header'),x=make('button');x.innerHTML=icon('close');x.setAttribute('aria-label','Zamknij');x.onclick=close;h.append(make('b','','Garaż'),x);
    const tabs=make('div','presets');for(const [id,n] of [['car','Auta'],['truck','Ciężarówki']]){const b=make('button',tab===id?'on':'',n);b.onclick=()=>{tab=id;el.scrollTop=0;draw()};tabs.append(b)}el.append(h,tabs);
    if(tab==='car')el.append(cards(CARS,'car',r.car.id,''),make('h3','','Kolor'),paints('paint',r.paint||r.car.paint));
    else el.append(cards(CABS,'cab',r.cab.id,'kabina-'),make('h3','','Kolor kabiny'),paints('cabPaint',r.cabPaint||r.cab.paint),make('h3','','Naczepa'),cards(TRAILERS,'trailer',r.trailer.id,'naczepa-'));
    el.append(make('p','',tab==='car'?'Zmienia tylko wygląd auta na ekranie. Marki są wymyślone.':'Zmienia tylko wygląd. Wymiary i zakazy ustawiasz w „Wymiary ciężarówki”. Małe ciężarówki mają zawsze kabinę podstawową.'));el.scrollTop=y;
  }
  const close=()=>{el.hidden=true};
  return {open(){tab=lorry()?'truck':'car';draw();el.hidden=false;el.scrollTop=0},close,redraw(){if(!el.hidden)draw()}};
}
