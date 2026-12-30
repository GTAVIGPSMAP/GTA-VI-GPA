// Styl okolicy: z kształtu, wysokości i sąsiedztwa budynków wnioskujemy, czy to wielka płyta, zabudowa kamieniczna, familoki czy nowe osiedle.
// To dopasowanie do okolicy, nie wierny wygląd konkretnego domu. Opis z danych (kolor, materiał, data) zawsze wygrywa. Czysta logika.
const OLD=/^(office|commercial|hotel|retail|public|civic|government|residential|apartments|yes|house|)$/; // w starym centrum także biura i sklepy stoją w kamienicach
const HOME=/^(residential|apartments|yes|house|dormitory|)$/;
const YEAR=t=>{const m=/(1[5-9]|20)\d\d/.exec(t?.start_date||t?.['construction_date']||'');return m?+m[0]:0};
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
export const PALETTES={
  // [ściana, akcent]: ocieplone bloki, barwy wspólne dla całego osiedla
  plyta:[['#e6d8b4','#c98d4e'],['#dfe3dc','#6f9a78'],['#e9e2d2','#b5604c'],['#dbe2e8','#5d86a8'],['#ece6cf','#d2a63c'],['#e4d9d2','#a2705f'],['#d9d8d4','#7d8288']],
  nowe:[['#e9e7e2','#4a4d50'],['#dedbd4','#7a5a41'],['#efece6','#8d9296'],['#d8d4cc','#5b4a3e']],
  kamienica:['#cdb089','#c39b84','#b9ad9a','#a9b0ac','#d6c7a6','#c4a9a0','#b7bcc2','#cfb596']
};
/** Komórka 260 m w stałej siatce kraju: to samo osiedle ma te same barwy, skądkolwiek przyjedziemy. */
export const estateOf=([lon,lat])=>[Math.floor(lon/.00364),Math.floor(lat/.00234)];
/**
 * list: [{p:[[x,z]...], c:[x,z], a, h, type, tags, o:{len,wid,size,u}, ok}] w metrach, toLL: [x,z] → [lon,lat].
 * Zwraca Map(budynek → {style, wall, accent}). ok=false: bez pewnej wysokości, pomijany.
 */
export function districts(list,toLL){const g=districtSteps(list,toLL);let r=g.next();while(!r.done)r=g.next();return r.value}
/** To samo w kawałkach, żeby nie zatrzymać obrazu. */
export function* districtSteps(list,toLL){
  const out=new Map(),CELL=45,grid=new Map(),key=(x,z)=>Math.floor(x/CELL)+':'+Math.floor(z/CELL),big=list.filter(b=>b.a>=55);
  for(const b of big){const k=key(...b.c);grid.has(k)?grid.get(k).push(b):grid.set(k,[b])}
  const around=(c,r)=>{const n=Math.ceil(r/CELL),i=Math.floor(c[0]/CELL),j=Math.floor(c[1]/CELL),o=[];for(let a=-n;a<=n;a++)for(let e=-n;e<=n;e++)for(const b of grid.get(i+a+':'+(j+e))||[])if(Math.hypot(b.c[0]-c[0],b.c[1]-c[1])<=r)o.push(b);return o};
  const touches=(b,q)=>{for(const v of b.p)for(let i=0;i<q.p.length;i++){const s=q.p[i],t=q.p[(i+1)%q.p.length],dx=t[0]-s[0],dz=t[1]-s[1],k=Math.max(0,Math.min(1,((v[0]-s[0])*dx+(v[1]-s[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(v[0]-s[0]-dx*k,v[1]-s[1]-dz*k)<1.1)return true}return false};
  let count=0;for(const b of big){
    if(++count%60===0)yield;const o=b.o,t=b.tags||{};const home=HOME.test(b.type||'')&&!t.shop&&!t.amenity&&!t.office&&!t.tourism;
    if(!b.ok||!o||!home&&!OLD.test(b.type||'')||t.amenity==='place_of_worship'||t['building:material']&&!/brick|plaster|concrete/.test(t['building:material']))continue;
    const year=YEAR(t),long=o.len/o.wid,fill=b.a/o.size,near=around(b.c,95),cover=near.reduce((s,q)=>s+q.a,0)/(Math.PI*95*95);
    const row=near.filter(q=>q!==b&&q.h>5.5&&Math.hypot(q.c[0]-b.c[0],q.c[1]-b.c[1])<(o.len+q.o?.len||60)/2+12&&(touches(b,q)||touches(q,b))).length;
    const old=row>=1&&cover>.27,[lon,lat]=toLL(b.c);let style='';
    if(t['building:material']==='brick'||year&&year<1940&&b.h<13&&near.filter(q=>q.tags?.['building:material']==='brick').length>=3)style='cegla';
    else if(!home)style=old&&b.h>=9&&b.h<=24&&b.a<1600&&!(year>=1950)?'kamienica':'';
    else if(year>=1996&&b.h>=8.5)style='nowe';
    else if(b.h>=10.5&&!(year&&year<1950)){
      if(b.h>=27&&b.a<1100||!old&&o.wid>=8.5&&o.wid<=16.5&&long>=1.7&&fill>=.72&&b.a>=220)style='plyta';
      else if(!old&&b.a>=300&&b.h<=27&&cover<.36)style=b.p.length>=10||o.wid>16.5?'nowe':'plyta';
      else if(old&&b.h<=24)style='kamienica';
    }else if(old&&b.h>=7.5&&b.a>=90&&cover>.3)style='kamienica';
    if(!style)continue;
    const [i,j]=estateOf([lon,lat]),r=hash(i,j),own=hash(Math.round(lon*2e4),Math.round(lat*3e4));
    if(style==='cegla')out.set(b,{style,wall:null});
    else if(style==='kamienica')out.set(b,{style,wall:PALETTES.kamienica[Math.floor(own*PALETTES.kamienica.length)]});
    else{const P=PALETTES[style],[wall,accent]=P[Math.floor(r*P.length)];out.set(b,{style,wall,accent})}
  }
  return out;
}
