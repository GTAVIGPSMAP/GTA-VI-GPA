// Prawdziwe drzewa: położenie, wysokość i szerokość korony z modeli 3D GUGiK (nalot laserowy), kafle dane/drzewa (scripts/drzewa.py). Czysta logika.
const K=15;
/** Kafel → [{lon,lat,h,r}] */
export function unpackTrees({d},x,y,z=K){
  const s=atob(d),n=Math.floor(s.length/6),o=[],k=2**z,b=i=>s.charCodeAt(i);
  for(let i=0;i<n;i++){const p=i*6,u=x+(b(p)|b(p+1)<<8)/65535,v=y+(b(p+2)|b(p+3)<<8)/65535;o.push({lon:u/k*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*v/k)))*180/Math.PI,h:b(p+4)/5,r:b(p+5)/10})}
  return o;
}
/** Zwraca listę drzew wokół miejsca albo null, gdy dla tej okolicy nie ma danych (wtedy lasy sadzimy umownie). */
export function createRealTrees({base,fetchJson,cache=null,version=''}){
  let list=null,asking=null,fail=0;
  return async(origin,radius=430)=>{
    if(!base||Date.now()<fail)return null;
    try{list=await(asking||=fetchJson(`${base}/spis.json?v=${version}`,{timeout:9000}))}catch(e){asking=null;fail=Date.now()+12e4;return null}
    const kx=Math.cos(origin[1]*Math.PI/180)*111320,ky=110574,a=radius/kx,b=radius/ky;
    if(!list.pola.some(p=>origin[0]-a>=p[0]&&origin[0]+a<=p[2]&&origin[1]-b>=p[1]&&origin[1]+b<=p[3]))return null;
    const k=2**list.z,X=l=>Math.floor((l+180)/360*k),Y=l=>Math.floor((1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*k),want=[];
    for(let x=X(origin[0]-a);x<=X(origin[0]+a);x++)for(let y=Y(origin[1]+b);y<=Y(origin[1]-b);y++)if(list.k[x]?.includes(y))want.push([x,y]);
    const get=([x,y])=>{const p=`${list.z}/${x}/${y}`,load=()=>fetchJson(`${base}/${p}.json?v=${version}`,{timeout:12000});return (cache?cache.get(`drzewa/${version}/${p}`,load,90*864e5).then(q=>q.data):load()).then(j=>unpackTrees(j,x,y,list.z))};
    const got=await Promise.all(want.map(get)).catch(()=>null);
    return got&&got.flat().filter(t=>Math.hypot((t.lon-origin[0])*kx,(t.lat-origin[1])*ky)<radius);
  };
}
const spread=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
/** Gęsty las: blisko wszystkie drzewa, dalej tylko część (zawsze te same), za to z szerszą koroną. t: {x,z,k,wide} */
export function thin(list,max=1250,near=95){
  if(list.length<=max)return list;const d=t=>Math.hypot(t.x,t.z),close=list.filter(t=>d(t)<near);if(close.length>=max)return close;
  const keep=(max-close.length)/(list.length-close.length),grow=Math.min(1.45,1/Math.sqrt(keep));
  return list.filter(t=>d(t)<near||spread(t.k[0],t.k[1])<keep).map(t=>d(t)<near?t:{...t,wide:t.wide*grow});
}
/** Kształt korony, gdy gatunku nie znamy: smukłe drzewa dostają smukłą koronę. */
export const guessShape=(h,r,a)=>{const q=r/h;return !r?undefined:q<.13?a<.5?'cone':'column':q<.19?a<.35?'cone':a<.7?'tall':'airy':q<.3?a<.5?'tall':'round':a<.45?'round':'broad'};
