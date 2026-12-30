// OpenStreetMap: budynki z odpowiedzi Overpass, którą aplikacja i tak pobiera dla ulic i sklepów.
const same=(a,b)=>Math.abs(a.lat-b.lat)<1e-7&&Math.abs(a.lon-b.lon)<1e-7;
export function joinRings(members){
  const parts=(members||[]).filter(m=>m.role!=='inner'&&m.geometry?.length>1).map(m=>m.geometry.slice()),out=[];
  while(parts.length){
    const ring=parts.shift();
    for(let joined=true;joined&&!same(ring[0],ring.at(-1));){
      joined=false;
      for(let i=0;i<parts.length;i++){
        const p=parts[i];if(same(p.at(-1),ring.at(-1)))p.reverse();
        if(same(p[0],ring.at(-1))){ring.push(...p.slice(1));parts.splice(i,1);joined=true;break}
      }
    }
    out.push(ring);
  }
  return out;
}
export function osmBuildings(elements){
  const out=[];
  for(const e of elements||[]){
    const t=e.tags;if(!t?.building||t.building==='no'||t.building==='roof')continue;
    for(const g of e.type==='relation'?joinRings(e.members):e.type==='way'&&e.geometry?[e.geometry]:[]){
      if(g.length<4)continue;
      out.push({id:'osm'+e.type[0]+e.id+(out.length),ring:g.map(p=>[p.lon,p.lat]),h:parseFloat(t.height)||0,levels:parseFloat(t['building:levels'])||0,kind:t.building==='yes'?'':t.building,measured:false,tags:t,src:'osm',ref:e.type+'/'+e.id});
    }
  }
  return out;
}
export const osmProvider=()=>({id:'osm',async load(origin,{elements}={}){
  const buildings=osmBuildings(elements);
  return {buildings,covered:buildings.length>0,partial:buildings.length>0,note:''};
}});
