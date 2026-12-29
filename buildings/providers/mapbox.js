// Mapbox: obrysy z kafli już wczytanych do mapy, bez osobnych zapytań.
export const mapboxProvider=()=>({id:'mapbox',async load(origin,{features}={}){
  const buildings=[];
  for(const f of features?.()||[]){
    const g=f.geometry,rings=g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(p=>p[0]):[];
    for(const ring of rings)if(ring.length>3)buildings.push({id:'mb'+buildings.length,ring,h:+f.properties.height||0,levels:0,kind:f.properties.type||'',measured:false,tags:{},src:'mapbox'});
  }
  return {buildings,covered:false,partial:buildings.length>0,note:''}; // kafle bywają niepełne: próbujemy ponownie
}});
