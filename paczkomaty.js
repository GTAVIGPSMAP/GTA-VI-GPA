// Automaty paczkowe z OpenStreetMap (scripts/paczkomaty.py): sieci, szukanie po numerze i miejscu. Czysta logika, sieć wstrzykiwana.
import {normalize} from './lib/brands/registry.js';
import {distance} from './lib/geo.js';
// bg, fg: znaczek na mapie; body, door, top: obudowa, drzwiczki i górny pas modelu; len, high: typowy rozmiar w metrach; screen: czy ma ekran
const S=(name,short,bg,fg,body,door,top,topFg,len,high,screen=true)=>({name,short,bg,fg,body,door,top,topFg,len,high,screen});
export const SIECI={
  inpost:S('Paczkomat InPost','In','#ffcd00','#111111','#3a3b3d','#eceded','#ffcd00','#111111',5.2,2.25),
  allegro:S('Allegro One Box','One','#00703c','#ffffff','#0b5c38','#1a7d4e','#0b5c38','#ffffff',4.3,2.2),
  dhl:S('DHL BOX 24/7','DHL','#ffcc00','#d40511','#e8b400','#f1f0ec','#ffcc00','#d40511',4.1,2.2),
  dpd:S('DPD Pickup','DPD','#dc0032','#ffffff','#85898d','#b9bdc0','#dc0032','#ffffff',1.4,2,false),
  orlen:S('ORLEN Paczka','Or','#e30613','#ffffff','#8d9195','#c9cccf','#e30613','#ffffff',4.4,2.15),
  pocztex:S('Pocztex','Px','#c93426','#ffffff','#b32d21','#e6e6e4','#c93426','#ffffff',4.1,2.15),
  gls:S('GLS','GLS','#061ab1','#ffd100','#1b2b8f','#d9dbe2','#061ab1','#ffd100',2.5,2.1),
  ups:S('UPS Access Point','UPS','#351c15','#ffb500','#351c15','#d8d2c8','#351c15','#ffb500',2.5,2.1),
  fedex:S('FedEx','Fx','#4d148c','#ffffff','#4d148c','#dddbe2','#4d148c','#ffffff',2.5,2.1),
  aliexpress:S('AliExpress','Ali','#e62e04','#ffffff','#c7c9cb','#e6e6e4','#e62e04','#ffffff',2.5,2.1),
  inna:S('Automat paczkowy','P','#4a5560','#ffffff','#6b7075','#d9dcde','#4a5560','#ffffff',2.8,2.1)
};
export const lockerOf=id=>id?.startsWith('paczka:')?SIECI[id.slice(7)]||SIECI.inna:null;
/** Wiersz pliku → miejsce w układzie places.js. */
export function toPoi([,lon,lat,o]){
  const s=SIECI[o.s]||SIECI.inna,name=(o.s==='inna'&&o.f||s.name)+(o.n?' '+o.n:'');
  return {id:`paczka/${lon}/${lat}/${o.s}`,name,category:'parcel_locker',brandId:'paczka:'+(SIECI[o.s]?o.s:'inna'),position:[lon,lat],openingHours:o.g||'',ref:o.n||'',where:[o.a,o.m].filter(Boolean).join(', '),by:o.p||'',indoor:!!o.w};
}
const WORD=/^(paczkomat\w*|automat\w*|paczkow\w*|paczk\w*|parcel|locker|box|boxy|boxa|one|onebox\w*|pickup|24|7|247|pop|punkt\w*|odbior\w*)$/;
const NET=[['inpost',/^(inpost\w*|impost|appkomat\w*)$/],['allegro',/^(allegro|onebox\w*)$/],['dhl',/^dhl$/],['dpd',/^dpd$/],['orlen',/^orlen$/],['pocztex',/^pocztex$/],['gls',/^gls$/],['ups',/^ups$/],['fedex',/^fedex$/],['aliexpress',/^aliexpress$/]];
/** Co wpisano: {net, ref, rest, sure} albo null, gdy to nie jest pytanie o automat. sure: nie mieszamy z innymi wynikami. */
export function lockerQuery(q){
  const w=normalize(q).split(' ').filter(Boolean);if(!w.length)return null;
  const code=w.filter(x=>/^([a-z]{3,4}\d{2,6}|[a-z]{2}\d{4,6}|[a-z]{2}\d{3}(?=[a-z]))[a-z]{0,5}$/.test(x)||/^\d{5,8}$/.test(x)),net=NET.find(([,r])=>w.some(x=>r.test(x)))?.[0]||null,key=w.some(x=>/^(paczkomat|automat|paczkow|paczk|onebox|parcel|locker)/.test(x))||/one box|dhl box|dpd pickup/.test(w.join(' '));
  // „Orlen” i „Poczta” to przede wszystkim stacja i poczta, więc sieć bez słowa „paczka” liczy się tylko, gdy znaczy automat
  const alone=net&&/^(inpost|pocztex|dhl|dpd|allegro)$/.test(net);if(!key&&!alone&&!(code.length&&w.length===1))return null;
  const rest=w.filter(x=>!code.includes(x)&&!NET.some(([,r])=>r.test(x))&&!WORD.test(x)&&!/^(w|we|na|przy|ul|ulica|kolo|obok|najblizszy)$/.test(x));
  return {net,ref:code[0]?.toUpperCase()||'',rest:rest.join(' '),sure:key||!!code.length,word:key||!!alone};
}
export function createLockers({base,getJson,cache=null,key='paczki'}){ // key: osobna pamięć; tego samego kodu używają ładowarki (ladowarki.js)
  let list=null,asking=null,fail=0;const memory=new Map();
  const spis=async()=>{if(list||!base||Date.now()<fail)return list;try{const load=()=>getJson(base+'/spis.json',{timeout:9000});list=await(asking||=cache?cache.get(key+'/spis',load,216e5).then(r=>r.data):load())}catch(e){asking=null;fail=Date.now()+6e4}return list};
  const file=p=>{if(!memory.has(p)){if(memory.size>80)memory.delete(memory.keys().next().value);const load=()=>getJson(`${base}/${p}.json`,{timeout:12000});memory.set(p,(cache?cache.get(key+'/'+p+'@'+(list?.dzien||''),load,5*864e5).then(r=>r.data):load()).catch(()=>{memory.delete(p);return []}))}return memory.get(p)};
  /** Wszystkie automaty w prostokącie [zachód, południe, wschód, północ]. */
  async function box([w,s,e,n],most=40){
    const L=await spis();if(!L)return [];const k=2**L.z,X=l=>Math.floor((l+180)/360*k),Y=l=>Math.floor((1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)/2*k),want=[];
    for(let x=X(w);x<=X(e);x++)for(let y=Y(n);y<=Y(s);y++)if(L.k[x]?.includes(y))want.push(`${L.z}/${x}/${y}`);
    if(want.length>most)return null; // za szeroki widok
    return (await Promise.all(want.map(file))).flat().filter(r=>r[1]>=w&&r[1]<=e&&r[2]>=s&&r[2]<=n);
  }
  async function near([lon,lat],r=2500,most=40){const a=r/(Math.cos(lat*Math.PI/180)*111320),b=r/110574;return ((await box([lon-a,lat-b,lon+a,lat+b],most))||[]).map(x=>({x,d:distance([lon,lat],[x[1],x[2]])})).filter(q=>q.d<=r).sort((p,q)=>p.d-q.d).map(q=>q.x)}
  async function byRef(ref){const L=await spis(),c=ref.replace(/[^A-Z0-9]/gi,'').toUpperCase(),k=c.slice(0,3);if(!L?.n.includes(k))return [];const all=(await file('n/'+k)).map(r=>({r,n:r[3].n.replace(/[^A-Z0-9]/g,'')})).filter(x=>x.n.startsWith(c));return all.sort((a,b)=>a.n.length-b.n.length||(a.n<b.n?-1:1)).map(x=>x.r)}
  /** Wyniki dla wyszukiwarki. geocode(tekst, skąd) → [{ll,type}...] */
  async function find(want,pos,geocode,limit=10){
    const L=await spis(),whole=want.net&&L?.s?.includes(want.net)?await file('s/'+want.net):null; // cała sieć w jednym pliku
    const from=(p,max=3e5)=>whole.map(r=>({r,d:distance(p,[r[1],r[2]])})).filter(q=>q.d<max&&(!want.test||want.test(q.r))).sort((a,b)=>a.d-b.d).map(q=>q.r).slice(0,limit);
    const ok=r=>(!want.net||r[3].s===want.net)&&(!want.test||want.test(r));
    if(want.ref){const hit=(await byRef(want.ref)).filter(ok);if(hit.length||!want.word)return hit.slice(0,limit)}
    if(!want.rest){if(whole)return from(pos,1e6);for(const r of [1500,5000,15000]){const got=(await near(pos,r)).filter(ok);if(got.length>=4||r===15000)return got.slice(0,limit)}}
    const words=want.rest.split(' '),text=r=>normalize([r[3].a,r[3].m,r[3].p].filter(Boolean).join(' ')),all=r=>{const t=text(r).split(' ');return words.every(w=>t.some(x=>x.startsWith(w)||w.length>5&&x.length>4&&x.startsWith(w.slice(0,-3))))};
    const here=(await near(pos,9000)).filter(r=>ok(r)&&all(r));if(here.length>2)return here.slice(0,limit); // „paczkomat lidl”, „paczkomat dworcowa”
    const spot=(await geocode(want.rest,pos).catch(()=>[]))[0];
    if(spot&&whole)return from(spot.ll,7e4);
    if(spot){const street=/^(street|address|secondary_address|block|poi)$/.test(spot.type||'');for(const r of street?[700,2500]:[2500,8000,18000]){const got=(await near(spot.ll,r)).filter(ok);if(got.length>=3||got.length&&r>=2500){const exact=got.filter(all);return [...exact,...got.filter(x=>!exact.includes(x))].slice(0,limit)}}}
    return here.slice(0,limit);
  }
  /** Wzdłuż trasy: punkty co ok. 1 km. */
  const along=async(line,r=900)=>{const seen=new Map();let last=null;for(const p of line){if(last&&distance(last,p)<1000)continue;last=p;for(const x of await near(p,r))seen.set(x[1]+','+x[2],x)}return [...seen.values()]};
  return {box,near,byRef,find,along,ready:async()=>!!(await spis()),count:async()=>(await spis())?.ile||{}};
}
export const resultOf=r=>{const p=toPoi(r);return {name:p.name,ll:p.position,where:[p.by&&'przy: '+p.by,p.where].filter(Boolean).join(', '),kind:p.indoor?'w budynku':'',category:'parcel_locker',brandId:p.brandId,poi:true,full:true,locker:true}};
/** Ustawienie modelu: {c,u,len} (u = dokąd patrzą drzwiczki) albo null, gdy automat jest w środku. walls: obrysy domów [[x,z]...]. */
export function placeLocker(c,o,{walls=[],street=[0,1],len}){
  const L=Math.min(12,Math.max(.8,o.l||len)),deep=.65;if(o.w)return null;
  const inRing=(p,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
  if(o.o!==undefined){const a=o.o*Math.PI/180,v=[Math.sin(a),-Math.cos(a)];let u=[-v[1],v[0]];if(u[0]*street[0]+u[1]*street[1]<0)u=[-u[0],-u[1]];if(walls.some(r=>inRing([c[0]+u[0]*1.6,c[1]+u[1]*1.6],r)))u=[-u[0],-u[1]];if(walls.some(r=>inRing(c,r)&&inRing([c[0]+u[0]*1.2,c[1]+u[1]*1.2],r)))return null;return {c,u,len:L}}
  let best=null;for(const r of walls)for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],d=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...d);if(l<1)continue;const t=Math.max(0,Math.min(1,((c[0]-a[0])*d[0]+(c[1]-a[1])*d[1])/(l*l))),q=[a[0]+d[0]*t,a[1]+d[1]*t],g=Math.hypot(c[0]-q[0],c[1]-q[1]);if(!best||g<best.g)best={g,q,a,l,d:[d[0]/l,d[1]/l],r,t}}
  const inside=best&&walls.some(r=>inRing(c,r));
  if(inside&&best.g>4)return null;
  if(best&&best.g<(inside?4:2.6)){ // tyłem do najbliższej ściany
    let n=[-best.d[1],best.d[0]];if(inRing([best.q[0]+n[0]*.3,best.q[1]+n[1]*.3],best.r))n=[-n[0],-n[1]];
    const half=Math.min(L,best.l)/2,at=Math.max(half,Math.min(best.l-half,best.t*best.l));return {c:[best.a[0]+best.d[0]*at+n[0]*(deep/2+.08),best.a[1]+best.d[1]*at+n[1]*(deep/2+.08)],u:n,len:Math.min(L,Math.max(1.2,best.l))};
  }
  if(o.z!==undefined){const a=o.z*Math.PI/180;return {c,u:[Math.sin(a),-Math.cos(a)],len:L}}
  return {c,u:street,len:L};
}
/** Model: obudowa, drzwiczki w kolumnach, ekran i górny pas z nazwą. box(c,u,głębokość,szerokość,y0,y1,kolor) */
export function drawLocker({c,u,len},s,box,sign){
  const v=[-u[1],u[0]],H=s.high,P=(f,a)=>[c[0]+u[0]*f+v[0]*a,c[1]+u[1]*f+v[1]*a],line='#54585c';
  box(c,u,.72,len+.1,0,.1,'#77797a');box(c,u,.62,len,.1,H,s.body);
  box(P(.3,0),u,.05,len-.12,.16,H-.34,s.door);
  const n=Math.max(2,Math.round(len/.46)),w=(len-.12)/n,y0=.16,y1=H-.34,mid=s.screen?Math.floor(n/2):-1;
  for(let i=1;i<n;i++)box(P(.33,-len/2+.06+i*w),u,.012,.022,y0,y1,line);
  for(const f of [.22,.38,.52,.66,.82])box(P(.33,0),u,.012,len-.12,y0+(y1-y0)*f-.011,y0+(y1-y0)*f+.011,line);
  if(mid>=0){const a=-len/2+.06+(mid+.5)*w;box(P(.335,a),u,.02,w-.03,y0,y1,s.body);box(P(.35,a),u,.02,w*.7,1.25,1.55,'#0e1418');box(P(.35,a),u,.02,w*.45,.98,1.1,'#26292c')}
  box(P(.02,0),u,.7,len+.06,H-.34,H,s.top);if(s.screen)box(P(.22,0),u,1.1,len+.14,H,H+.07,s.body); // daszek
  sign?.(P(.02+.36,0),H-.17,u,Math.min(len*.92,2.1),.27,s);
}
/* warstwa na mapie 2D: kolorowe punkty w barwach sieci, od przybliżenia LOOK_ZOOM */
export const LAYER='nav-paczki',LOOK_ZOOM=11.5;
export const asFeatures=(rows,look=r=>SIECI[r[3].s]||SIECI.inna)=>({type:'FeatureCollection',features:rows.map(r=>{const s=look(r);return {type:'Feature',properties:{row:JSON.stringify(r),bg:s.bg,fg:s.fg,t:s.short},geometry:{type:'Point',coordinates:[r[1],r[2]]}}})});
export function addLockerLayer(map,LAYER_=LAYER,from=LOOK_ZOOM){
  if(map.getSource(LAYER_))return;map.addSource(LAYER_,{type:'geojson',data:asFeatures([])});
  map.addLayer({id:LAYER_,type:'circle',source:LAYER_,slot:'top',minzoom:from,paint:{'circle-color':['get','bg'],'circle-radius':['interpolate',['linear'],['zoom'],8,2.2,11.5,3.2,14,6.5,16,11,18,14],'circle-stroke-color':'#ffffff','circle-stroke-width':['interpolate',['linear'],['zoom'],11.5,.6,15,1.6],'circle-emissive-strength':1}});
  map.addLayer({id:LAYER_+'-t',type:'symbol',source:LAYER_,slot:'top',minzoom:15,layout:{'text-field':['get','t'],'text-font':['DIN Pro Bold','Arial Unicode MS Bold'],'text-size':['interpolate',['linear'],['zoom'],15,7.5,17,11],'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':['get','fg'],'text-emissive-strength':1}});
}
