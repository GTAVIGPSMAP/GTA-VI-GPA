// Prawdziwa szerokość i nawierzchnia jezdni z BDOT10k (GUGiK), dobrane do dróg OSM: kafle dane/szerokosci (scripts/szerokosci.py).
const SURFACE=['','asphalt','paving_stones','sett','concrete','concrete:plates','gravel'];
/** Dopisuje width i surface tam, gdzie OpenStreetMap ich nie podaje. Zwraca liczbę uzupełnionych szerokości. */
export function applyWidths(elements,table){
  let n=0;
  for(let i=0;i<elements.length;i++){const e=elements[i],v=e.type==='way'&&e.tags?.highway&&table[e.id];if(!v)continue;
    const w=Math.floor(v/10)/10,s=SURFACE[v%10],t={...e.tags};
    // łącznica autostrady: pomiar obejmuje też pobocze, a pas i linie liczymy osobno, więc zostaje szerokość z przepisów
    if(!/^(motorway|trunk)_link$/.test(t.highway)&&!(parseFloat(t.width)>0)&&w>=2&&w<=30){t.width=String(w);t['width:source']='BDOT10k';n++}
    if(!t.surface&&s)t.surface=s;elements[i]={...e,tags:t}}
  return n;
}
export function createWidths({base,fetchJson,cache=null,version=''}){
  let list=null,fail=0;
  return async(origin,elements,radius=620)=>{
    if(!base||Date.now()<fail)return 0;
    try{list||=await fetchJson(`${base}/spis.json?v=${version}`,{timeout:9000})}catch(e){fail=Date.now()+12e4;return 0}
    const z=2**list.z,X=l=>Math.floor((l+180)/360*z),Y=l=>Math.floor((1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*z),a=radius/(Math.cos(origin[1]*Math.PI/180)*111320),b=radius/110574,want=[];
    for(let x=X(origin[0]-a);x<=X(origin[0]+a);x++)for(let y=Y(origin[1]+b);y<=Y(origin[1]-b);y++)if(list.k[x]?.includes(y))want.push(`${list.z}/${x}/${y}`);
    const get=p=>{const load=()=>fetchJson(`${base}/${p}.json?v=${version}`,{timeout:12000});return cache?cache.get(`szer/${version}/${p}`,load,90*864e5).then(q=>q.data):load()};
    const got=(await Promise.allSettled(want.map(get))).filter(q=>q.status==='fulfilled').map(q=>q.value);
    return got.length?applyWidths(elements,Object.assign({},...got)):0;
  };
}
/** Czy zmierzona szerokość pasuje do drogi: na głównej musi zgadzać się z liczbą pasów, na osiedlowej wolno jej być wąską. */
export const fitsRoad=(real,{main,lanes,tagged})=>main?real>=2.4*lanes&&real<=Math.max(8,lanes*(tagged?5.5:6)):real>=2&&real<=14;
/** Wysokość płotu, muru albo żywopłotu w metrach. Wpis bez jednostki powyżej rozsądnej granicy to centymetry („80” = 0,8 m), a bzdury odpadają (0). */
export function barrierHeight(text,max){
  const v=parseFloat(String(text??'').replace(',','.')),m=/cm\s*$/i.test(text??'')?v/100:v>max&&v>=20?v/100:v;
  return m>0&&m<=max?m:0;
}
