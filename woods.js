// Lasy i zarośla. Obrys, polany i dziury pochodzą z mapy; miejsca pojedynczych drzew są umowne, bo mapa ich nie zna.
// Układ zależy tylko od położenia w świecie, więc przebudowa miasta niczego nie przesuwa.
const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
const smooth=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),l=(a,b,t)=>a+(b-a)*t;return l(l(hash(i,j),hash(i+1,j),u),l(hash(i,j+1),hash(i+1,j+1),u),v)};
export const WOOD=8,SCRUB=5.5,REACH=300,LOW=170; // odstępy drzew i krzewów oraz zasięg sadzenia w metrach; krzewy tylko bliżej, z daleka i tak ich nie widać
/** Odległość od brzegu lasu. Proste cięcia na granicy kafla mapy to nie brzeg. */
export function edgeDistance(x,z,rings){
  let best=1e9;
  for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[j],b=r[i];if(a[0]===b[0]||a[1]===b[1])continue;
    if(Math.min(a[0],b[0])-best>x||Math.max(a[0],b[0])+best<x||Math.min(a[1],b[1])-best>z||Math.max(a[1],b[1])+best<z)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
  }
  return best;
}
/** Przecięcia obrysu z linią z=const. Zagłębienia (polany) wycinają się same, bo liczy się parzystość. */
const cuts=(rings,z)=>{const o=[];for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z))o.push((r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0]);return o.sort((a,b)=>a-b)};
const within=(c,x)=>{let n=0;for(const v of c)if(v<x)n++;return n%2===1};
/** land: obiekty z warstwy landuse → [{x,z,k,wood,shape,needle,tall}], posortowane od najbliższych. */
export function* plant(land,XZ,anchor,reach=REACH){
  const out=[];let step=0;
  for(const f of land){
    const cls=f.properties.class,g=f.geometry;if(cls!=='wood'&&cls!=='scrub')continue;
    for(const poly of g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]){
      const rings=poly.map(r=>r.map(q=>XZ(q[0],q[1]))),gap=cls==='wood'?WOOD:SCRUB,far=cls==='wood'?reach:Math.min(reach,LOW);
      const span=k=>{let a=1e9,b=-1e9;for(const q of rings[0]){a=Math.min(a,q[k]);b=Math.max(b,q[k])}return [Math.ceil((Math.max(-far,a)-anchor[k])/gap),Math.floor((Math.min(far,b)-anchor[k])/gap)]},[i0,i1]=span(0),[j0,j1]=span(1);
      for(let j=j0;j<=j1;j++){
        yield;
        for(let i=i0;i<=i1;i++){
          const x=anchor[0]+(i+(hash(i,j)-.5)*.8)*gap,z=anchor[1]+(j+(hash(j,i)-.5)*.8)*gap;
          if(Math.hypot(x,z)>far)continue;
          const c=cuts(rings,z);if(!within(c,x))continue;
          const a=hash(i+5,j+11),b=hash(j+3,i+17),wx=x-anchor[0],wz=z-anchor[1];
          if(cls==='scrub'){ // zarośla: kępy krzewów, między nimi trawa, czasem młode drzewo
            const thick=smooth(wx/23,wz/23);if(a>.35+thick*.75)continue;
            out.push({x,z,k:[i,j],wood:true,...(b<.12?{shape:'airy',tall:4+a*3}:{shape:'bush',tall:1.2+b*1.7})});continue;
          }
          const e=edgeDistance(x,z,rings),stand=smooth(wx/70+9,wz/70),needle=a<(stand-.5)*2.6+.5; // drzewostan: iglaste i liściaste rosną płatami
          out.push({x,z,k:[i,j],wood:true,needle,shape:needle?(b<.75?'pine':'cone'):undefined,tall:(e<9?8:11.5)+b*5});
          if(e<14&&Math.hypot(x,z)<LOW){ // podszyt na skraju zasłania pnie
            const X=x+gap*.45,Z=z+gap*(b-.5)*.9;if(within(cuts(rings,Z),X))out.push({x:X,z:Z,k:[i+.5,j],wood:true,shape:'bush',tall:1.6+a*2.2});
          }
        }
        if(++step%40===0)yield;
      }
    }
  }
  return out;
}
