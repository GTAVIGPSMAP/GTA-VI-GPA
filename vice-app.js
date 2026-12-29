// Spina rdzeń (core/ → vice/) z mapą: licznik z limitem i pinezki marek.
import {createSpeedometer,limitAt} from './vice/drive/speed.js';
import {speedLimitsFromLegs} from './vice/adapters/mapbox.js';
import {limitFromOsm,poisFromOsm,poiQuery} from './vice/adapters/osm.js';
import {pinStyle,pinSvg,poiCard,cluster} from './vice/poi/pins.js';
import {poiSheetHtml} from './vice/ui/poiSheet.js';
import {isOpen} from './vice/poi/openingHours.js';
import {cumulative,distance,project} from './vice/geo.js';
import {offRoadLngLat} from './roadside.js?v=27';

export {speedLimitsFromLegs};
const $=id=>document.getElementById(id);
const stored=(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

/** get() → {car, speed, pos, heading, along (m trasy lub null), limits, elements (OSM)} */
export function initLimit(get){
  const read=createSpeedometer();
  let sound=stored('viceBeep','1')==='1',audio=null,held=null,heldAt=0;
  const label=()=>$('beep').textContent=sound?'🔔 Limit':'🔕 Limit';
  label();
  $('beep').onclick=()=>{sound=!sound;store('viceBeep',sound?'1':'0');label()};
  // iOS pozwala grać dopiero po dotknięciu ekranu
  addEventListener('pointerdown',()=>{try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}},{capture:true});
  function beep(){
    if(!audio||audio.state!=='running')return;
    for(const t of [0,.18]){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(audio.destination);o.start(audio.currentTime+t);o.stop(audio.currentTime+t+.11)}
  }
  setInterval(()=>{
    const s=get(),now=Date.now();
    let limit=null;
    if(s.car){
      limit=s.along!==null?limitAt(s.limits,s.along):null;
      limit??=limitFromOsm(s.elements,s.pos,s.heading);
      // na skrzyżowaniu limit nie znika od razu
      if(limit!==null){held=limit;heldAt=now}else if(held!==null&&now-heldAt<4000&&s.along===null)limit=held;
    }
    const r=read(s.speed,limit,now);
    $('kmh').textContent=r.kmh;
    $('limit').hidden=limit===null;$('limit').textContent=limit??'';
    document.body.classList.toggle('hasLimit',limit!==null);
    $('speed').dataset.level=r.level;$('limit').classList.toggle('over',r.level==='over');
    if(r.beep&&sound)beep();
  },500);
}

/** Pinezki marek wokół Ciebie i karta z przyciskiem „Dodaj przystanek”. */
export function initPoi({map,getPos,getRoute,addStop,getElements=()=>[]}){
  let pois=[],at=null,busy=false,retry=0,selected=null,markers=new Map(),on=stored('viceBrands','1')==='1';
  const label=()=>$('brands').textContent=on?'📍 Marki: wł.':'📍 Marki: wył.';
  label();
  $('brands').onclick=()=>{on=!on;store('viceBrands',on?'1':'0');label();if(!on)close();draw()};
  const theme=()=>document.body.dataset.theme||'night';
  const close=()=>{selected=null;$('poi').hidden=true};
  async function load(){
    const here=getPos();
    if(!on||busy||!here||Date.now()<retry||(at&&distance(at,here)<900))return;
    busy=true;
    try{
      const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(poiQuery(here))});
      if(!r.ok)throw Error('Overpass '+r.status);
      pois=poisFromOsm((await r.json()).elements||[]);at=here.slice();draw();
    }catch(e){console.warn('[marki]',e);retry=Date.now()+30000}
    busy=false;
  }
  function show(poi){
    selected=poi.id;
    const here=getPos(),card=poiCard(poi,{distanceM:distance(here,poi.position),now:new Date(),theme:theme()});
    $('poiBody').innerHTML=poiSheetHtml(card);$('poi').hidden=false;
    $('poiBody').querySelector('[data-add-stop]').onclick=()=>{close();addStop(poi.position.slice(),poi.name);draw()};
    draw();
  }
  function draw(){
    const zoom=map.getZoom(),here=getPos(),route=getRoute(),cum=route&&cumulative(route);
    const near=on&&zoom>=12?pois.filter(p=>distance(here,p.position)<(zoom>=17?700:2500)):[];
    const groups=cluster(near,zoom).sort((a,b)=>distance(here,a.position)-distance(here,b.position)).slice(0,50);
    const next=new Map();
    for(const g of groups){
      const p=g.items[0];
      const state=g.count>1?'default':p.id===selected?'highlighted':isOpen(p,new Date())===false?'closed':route&&project(route,cum,p.position).off<80?'along_route':'default';
      const key=g.count>1?`c:${p.id}:${g.count}:${theme()}`:`${p.id}:${state}:${theme()}`;
      let m=markers.get(key);
      if(!m){
        const el=document.createElement('button');el.className=g.count>1?'brandPin many':'brandPin';
        if(g.count>1){el.textContent=g.count;el.setAttribute('aria-label',g.count+' miejsc');el.onclick=()=>map.easeTo({center:g.position,zoom:map.getZoom()+2})}
        else{el.innerHTML=pinSvg(pinStyle(p,state,theme()));el.setAttribute('aria-label',p.name);el.onclick=e=>{e.stopPropagation();show(p)}}
        m=new mapboxgl.Marker({element:el,anchor:g.count>1?'center':'bottom'}).setLngLat(g.count>1?g.position:offRoadLngLat(g.position,getElements())).addTo(map); // pinezka nigdy na jezdni
      }else markers.delete(key);
      next.set(key,m);
    }
    for(const m of markers.values())m.remove();
    markers=next;
  }
  $('poiClose').onclick=()=>{close();draw()};
  setInterval(()=>{load();draw()},2000);
  /** Najbliższe marki dla radaru: [{p, style}] */
  const nearby=(n=8,r=900)=>{
    if(!on)return [];
    const here=getPos(),t=theme();
    return pois.map(p=>({p,d:distance(here,p.position)})).filter(x=>x.d<r).sort((a,b)=>a.d-b.d).slice(0,n).map(({p})=>({p:p.position,style:pinStyle(p,isOpen(p,new Date())===false?'closed':'default',t)}));
  };
  return {close,nearby};
}
