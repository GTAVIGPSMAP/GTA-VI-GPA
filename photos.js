// Zdjęcia z ulicy przy celu (Mapillary, CC BY-SA). Klucz zna tylko nasz serwer; pytamy o okolicę celu, nie o pozycję kierowcy.
import {distance} from './lib/geo.js';
/** Najlepsze zdjęcia: blisko, zwrócone w stronę celu, nowsze; jedno z danego miejsca. */
export function pickPhotos(list,at,now=Date.now(),max=8){
  const D=Math.PI/180,out=[];
  const all=(list||[]).filter(p=>Array.isArray(p.ll)&&/^https:/.test(p.full||'')).map(p=>{
    const dist=distance(p.ll,at),b=(Math.atan2((at[0]-p.ll[0])*Math.cos(at[1]*D),at[1]-p.ll[1])/D+360)%360,off=p.angle==null||p.pano?0:Math.abs((p.angle-b+540)%360-180),age=(now-p.t)/3.156e10;
    return {...p,dist,score:dist/25+off/45+age*.35};
  }).filter(p=>p.dist<90).sort((a,b)=>a.score-b.score);
  for(const p of all){if(out.length>=max)break;if(!out.some(o=>distance(o.ll,p.ll)<6))out.push(p)}
  return out;
}
export const photoDate=t=>new Date(t).toLocaleDateString('pl-PL',{month:'long',year:'numeric'});
export function createPhotos({url='',getJson}){
  const seen=new Map();let off=!url;
  return {async near(at){
    if(off)return [];const k=at.map(v=>v.toFixed(4)).join('/');if(seen.has(k))return seen.get(k);
    try{const j=await getJson(url+'/zdjecia/'+k,{timeout:9000}),l=pickPhotos(j.photos,at);seen.set(k,l);if(seen.size>30)seen.delete(seen.keys().next().value);return l}
    catch(e){if(e.status===503||e.status===404)off=true;return []} // serwer bez klucza: nie pytamy więcej w tej sesji
  }};
}
