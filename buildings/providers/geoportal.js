// Budynki przygotowane wcześniej z danych GUGiK (scripts/budynki.py). Przeglądarka nigdy nie pyta Geoportalu.
import {decodeTile,tilesAround} from '../tiles.js?v=25';
import {getJson} from '../net.js?v=25';
const DAY=864e5;
export function geoportalProvider({base,cache,fetchJson=getJson}){
  // spis kafli: {v:1, wersja:'2026-12', kafle:{'17950':[10980,10981]}}; brak kafla = brak danych, bez zapytania
  const manifest=()=>cache.get('gp/manifest',async()=>{
    try{return await fetchJson(base+'/manifest.json',{timeout:6000})}
    catch(e){if(e.status===404)return {v:1,wersja:'brak',kafle:{}};throw e}
  },DAY).then(r=>r.data);
  return {id:'geoportal',async load(origin,{radius=600}={}){
    const m=await manifest(),want=tilesAround(origin,radius),have=want.filter(([x,y])=>m.kafle[x]?.includes(y));
    const got=await Promise.allSettled(have.map(([x,y])=>cache.get(`gp/${m.wersja}/${x}/${y}`,()=>fetchJson(`${base}/${m.wersja}/${x}/${y}.json`,{timeout:8000}),90*DAY)));
    const ok=got.filter(r=>r.status==='fulfilled').map(r=>r.value),seen=new Set(),buildings=[];
    for(const r of ok)for(const b of decodeTile(r.data))if(!seen.has(b.id)){seen.add(b.id);buildings.push(b)}
    // dziura w danych byłaby widoczna jako puste pole, więc pokrycie liczymy tylko z pobranych kafli
    return {buildings,covered:want.length>0&&ok.length===want.length,partial:ok.length>0,note:`kafle ${ok.length}/${want.length}, z cache ${ok.filter(r=>r.from!=='sieć').length}`};
  }};
}
