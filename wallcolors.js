// Kolory elewacji odczytane ze zdjęć ulicznych Mapillary (CC BY-SA 4.0), scripts/kolory. Tylko główny kolor ściany, zgodny na co najmniej trzech zdjęciach.
// Opis z mapy (building:colour) i miejsca opisane ręcznie (landmarks.js) są ważniejsze.
let map=null;
export const setWallColours=j=>{map=j?.k||null};
/** ref: identyfikator budynku z danych → '#rrggbb' albo null. */
export const wallColourOf=ref=>{const c=map&&ref?map[ref]:null;return c?'#'+c:null};
export async function loadWallColours(url,get=fetch){try{const r=await get(url);if(r.ok)setWallColours(await r.json())}catch(e){console.warn('[kolory]',e.message)}}
