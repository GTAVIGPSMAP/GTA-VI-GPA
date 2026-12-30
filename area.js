// Dane jednej okolicy: ulice i miejsca z OSM + gotowa lista budynków, przycięte do tego, co miasto naprawdę rysuje.
// Czyste funkcje: działają w wątku roboczym (area-worker.js), a gdy go nie ma, na głównym wątku.
import {createCache} from './buildings/cache.js?v=35';
import {createBuildings,sourceFromUrl} from './buildings/index.js?v=35';
import {getJson} from './buildings/net.js?v=35';
import {CONFIG} from './config.js?v=35';
const SERVERS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
export const NEAR=620,FAR=1000,TALL=14;
/** Blisko wszystko, dalej tylko wysokie sylwetki. Jeden kafel Overture ma kilka tysięcy budynków, a rysujemy kilkaset. */
export function crop(buildings,[lon,lat]){
  const kx=Math.cos(lat*Math.PI/180)*111320,near=[],far=[];
  for(const b of buildings){
    let x=0,y=0;const n=b.ring.length;for(const p of b.ring){x+=p[0];y+=p[1]}
    const d=Math.hypot((x/n-lon)*kx,(y/n-lat)*110574);
    if(d<NEAR)near.push(b);else if(d<FAR&&(b.h||b.levels*3)>=TALL)far.push(b);
  }
  return {near,far};
}
/** Zwykłe budynki są już na liście; z OSM zostaje to, co ma własną rolę (sklep, kościół, szkoła...). */
const PLAIN=/^(building|addr|roof|source|height|ref|name|note|start_date|wall)(:|_|$)/;
export const slimElements=els=>els.filter(e=>!e.tags?.building||/^(church|chapel|hospital|roof)$/.test(e.tags.building)||Object.keys(e.tags).some(k=>!PLAIN.test(k)));
export function createAreaLoader({search='',cache=createCache({maxBytes:CONFIG.buildings.cacheMB*1e6}),fetchText=getJson,providers}={}){
  const buildings=createBuildings({mode:sourceFromUrl(search),base:CONFIG.buildings.base,overture:CONFIG.buildings.overture,cache,providers});
  return async({origin,query,server=0,only=false})=>{
    const {data,from}=await cache.get(`osm5/${origin[0].toFixed(3)}/${origin[1].toFixed(3)}`,async()=>{
      const text=await fetchText(SERVERS[server%2],{method:'POST',timeout:30000,text:true,headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query)});
      const j=JSON.parse(text);
      if(j.remark&&!j.elements?.length)throw Error(j.remark); // Overpass zgłasza przeciążenie z kodem 200
      return text;
    },CONFIG.buildings.osmDays*864e5);
    if(only){await buildings.load(origin,{elements:[],radius:600});return {fresh:from==='sieć'}} // samo zapełnienie cache
    const elements=JSON.parse(data).elements||[],r=await buildings.load(origin,{elements,radius:600}),{near,far}=crop(r.buildings,origin);
    return {elements:near.length?slimElements(elements):elements,prepared:{buildings:near,far,complete:r.complete,used:r.used},state:{...buildings.state,count:near.length,osmFrom:from,tall:near.filter(b=>b.h>0||b.levels>0).length,measured:near.filter(b=>b.measured).length}};
  };
}
