// Wybór źródła budynków. Wołane raz na nową okolicę, nigdy z pętli rysowania ani z odczytu GPS.
import {geoportalProvider} from './providers/geoportal.js';
import {osmProvider} from './providers/osm.js';
import {mapboxProvider} from './providers/mapbox.js';
import {mergeBuildings} from './merge.js';
export const SOURCES=['geoportal','osm','mapbox'];
export const sourceFromUrl=search=>{const v=new URLSearchParams(search).get('bsrc');return SOURCES.includes(v)?v:'auto'};
const late=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error('za długo')),ms)})]).finally(()=>clearTimeout(t))};
/** mode: auto = Geoportal + opisy OSM → OSM → Mapbox; nazwa źródła = tylko ono, do porównań. */
export function createBuildings({mode='auto',base,cache,budget=9000,providers}){
  const P=providers||{geoportal:geoportalProvider({base,cache}),osm:osmProvider(),mapbox:mapboxProvider()};
  const state={mode,used:'—',count:0,measured:0,ms:0,note:''};
  async function load(origin,ctx){
    const start=Date.now(),errors=[];
    const ask=async id=>{try{return await late(P[id].load(origin,ctx),budget)}catch(e){errors.push(id+': '+e.message);return {buildings:[],covered:false,partial:false,note:''}}};
    let used=mode,r;
    if(mode!=='auto')r=await ask(mode);
    else{
      const [gp,osm]=await Promise.all([ask('geoportal'),ask('osm')]);
      if(gp.partial&&(gp.covered||osm.partial)){r={...gp,buildings:mergeBuildings(gp.buildings,osm.buildings),covered:true};used=osm.partial?'geoportal+osm':'geoportal'}
      else if(osm.partial){r=osm;used='osm'}
      else{r=await ask('mapbox');used='mapbox'}
    }
    Object.assign(state,{used,count:r.buildings.length,measured:r.buildings.filter(b=>b.measured).length,ms:Date.now()-start,note:[r.note,...errors].filter(Boolean).join('; ')});
    return {buildings:r.buildings,complete:used!=='mapbox'&&(r.covered||r.partial),used};
  }
  return {load,state,describe:()=>`budynki ${state.mode}→${state.used}: ${state.count} (z pomiaru ${state.measured}), ${state.ms} ms ${state.note}`};
}
