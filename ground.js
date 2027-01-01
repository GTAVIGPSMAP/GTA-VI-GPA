// Zdjęcia terenu z serwerów, które w miejscach bez danych oddają białe kafle. Taki kafel zakryłby dobre zdjęcie pod spodem,
// więc pusty pomijamy, a w częściowo pustym białe miejsca robimy przezroczyste.
const R=6378137;
export const tileBox=(z,x,y)=>{const w=2*Math.PI*R/2**z,a=x*w-Math.PI*R,b=Math.PI*R-y*w;return [a,b-w,a+w,b].join(',')};
export const tileUrl=(t,z,x,y)=>t.replace('{bbox-epsg-3857}',tileBox(z,x,y)).replace('{z}',z).replace('{x}',x).replace('{y}',y);
/** px: RGBA małej próbki. 'pusty' = biały albo jednolity, 'czesc' = są białe miejsca, '' = zwykłe zdjęcie. */
export function blankness(px){
  let white=0,lo=255,hi=0;const n=px.length/4;
  for(let i=0;i<px.length;i+=4){const a=Math.min(px[i],px[i+1],px[i+2]),b=Math.max(px[i],px[i+1],px[i+2]);if(a>=250)white++;lo=Math.min(lo,a);hi=Math.max(hi,b)}
  return white>=n*.97||hi-lo<4?'pusty':white>n*.03?'czesc':'';
}
const canvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
export async function cleanTile(blob){
  const img=await createImageBitmap(blob),s=canvas(24,24).getContext('2d',{willReadFrequently:true});s.drawImage(img,0,0,24,24);
  const kind=blankness(s.getImageData(0,0,24,24).data);if(!kind)return img;if(kind==='pusty'){img.close?.();return null}
  const c=canvas(img.width,img.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4)if(p[i]>=251&&p[i+1]>=251&&p[i+2]>=251)p[i+3]=0;
  x.putImageData(d,0,0);img.close?.();return createImageBitmap(c);
}
/** Kolejka pobierania: serwer GUGiK odrzuca zbyt wiele próśb naraz (429), więc idzie najwyżej `max`, a odrzucone ponawiamy po chwili. */
export function createQueue({max=6,tries=4,get=(...a)=>fetch(...a),wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  let busy=0;const line=[];
  const next=()=>{while(busy<max&&line.length){const j=line.pop();if(j.signal?.aborted){j.no(new DOMException('przerwane','AbortError'));continue}busy++;run(j).then(j.ok,j.no).finally(()=>{busy--;next()})}}; // ostatnio poproszone najpierw: to kafle najbliżej auta
  const run=async j=>{for(let i=0;;i++){const r=await get(j.url,{signal:j.signal});if(!(r.status===429||r.status>=500)||i>=tries-1)return r;await wait(400*2**i+Math.random()*300);if(j.signal?.aborted)throw new DOMException('przerwane','AbortError')}};
  return (url,signal)=>new Promise((ok,no)=>{line.push({url,signal,ok,no});next()});
}
const slow=createQueue(),quick=createQueue({max:12});
/** Źródło dla Mapboxa z kontrolą kafli; o: zwykły opis źródła rastrowego. */
export const checkedSource=(id,o)=>({id,type:'custom',dataType:'raster',tileSize:o.tileSize||512,minzoom:o.minzoom||0,maxzoom:o.maxzoom||22,...(o.bounds&&{bounds:o.bounds}),...(o.attribution&&{attribution:o.attribution}),
  async loadTile({z,x,y},{signal}){const r=await (o.tileSize===256?quick:slow)(tileUrl(o.tiles[0],z,x,y),signal);if(r.status===404||r.status===204)return null;if(!r.ok)throw Error('kafel '+r.status);return cleanTile(await r.blob())}});
