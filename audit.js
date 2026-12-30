// Czego brakuje w danych o obiekcie: do podglądu w ?debug. Czysta logika.
export const WANTED={
  budynek:['height','building:levels','roof:shape','roof:height','building:material','building:colour','roof:colour'],
  droga:['lanes','width','surface','sidewalk','maxspeed','lit','turn:lanes'],
  most:['layer','bridge:structure','lanes','width','sidewalk','maxspeed'],
  parking:['surface','capacity','parking','access'],
  sklep:['name','brand','opening_hours','shop']
};
export function missing(kind,tags={}){
  return (WANTED[kind]||[]).filter(k=>{
    if(tags[k])return false;
    if(k==='height'&&tags['building:levels']||k==='building:levels'&&tags.height)return false;
    if(k==='turn:lanes'&&(tags['turn:lanes:forward']||tags['turn:lanes:backward']||!(parseInt(tags.lanes,10)>2)))return false;
    if(k==='sidewalk'&&['sidewalk:left','sidewalk:right','sidewalk:both'].some(q=>tags[q]))return false;
    if(k==='shop'&&tags.amenity)return false;
    return true;
  });
}
export const osmLink=ref=>/^(node|way|relation)\/\d+$/.test(ref||'')?'https://www.openstreetmap.org/'+ref:null;
export const report=o=>({rodzaj:o.kind,obiekt:o.ref||o.id||'bez numeru',zrodlo:o.src,...(o.info||{}),tagi:o.tags||{},brakuje:missing(o.kind,o.tags)});
export const describe=a=>a?[
  `wysokość budynków: OSM ${a.heights.osm}, Overture ${a.heights.overture}, BDOT/Geoportal ${a.heights.geoportal}, lidar (NMPT) ${a.heights.lidar}, Mapbox ${a.heights.mapbox}; tryby: verified_high ${a.modes.verified_high}, verified_low ${a.modes.verified_low}, unverified_flat ${a.modes.unverified_flat} (w tym przycięte limitem ${a.capped})`,
  `parkingi z danych ${a.parkings}, wrysowane miejsca ${a.spaces}, wygląd ze zdjęcia; latarnie z danych ${a.lamps.data}, uzupełnione ${a.lamps.guess}; ulice z tagiem lanes ${a.lanesTagged}, z domyślną liczbą pasów ${a.lanesDefault}`,
  `kolory: dachy ze zdjęcia ${a.colours.photo}, z tagów ${a.colours.roofTag}; ściany z tagów ${a.colours.wallTag}, w barwach sieci ${a.colours.brand}; szyldy ${a.colours.signs}`,
  `mosty i wiadukty: wykryte ${a.bridges.found}, narysowane ${a.bridges.drawn}, kolejowe ${a.bridges.rail}; usunięte spod mostów: budynki ${a.under.buildings}, latarnie ${a.under.lamps}, drzewa ${a.under.trees}`,
  `usunięte z jezdni: budynki ${a.onRoad.buildings}, słupy i ogrodzenia ${a.onRoad.other}`
].join('\n'):'audyt: miasto jeszcze niegotowe';
