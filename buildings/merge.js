// Łączenie: obrys i wysokość z Geoportalu, opisy (sklep, kolor, materiał, rodzaj) z OpenStreetMap.
const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
const box=r=>{let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const [x,y] of r){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return [a,b,c,d]};
const centre=r=>{let x=0,y=0,n=r.length-1;for(let i=0;i<n;i++){x+=r[i][0];y+=r[i][1]}return [x/n,y/n]};
const CELL=.001;
export function mergeBuildings(main,osm){
  const grid=new Map(),keys=b=>{const out=[];for(let i=Math.floor(b[0]/CELL);i<=Math.floor(b[2]/CELL);i++)for(let j=Math.floor(b[1]/CELL);j<=Math.floor(b[3]/CELL);j++)out.push(i+':'+j);return out};
  const list=main.map(b=>({...b,tags:{...b.tags}}));
  for(const b of list)for(const k of keys(box(b.ring)))grid.has(k)?grid.get(k).push(b):grid.set(k,[b]);
  const added=[];
  for(const o of osm){
    const c=centre(o.ring),near=new Set(keys(box(o.ring)).flatMap(k=>grid.get(k)||[]));
    let hit=false;
    for(const b of near){
      const m=centre(b.ring);
      if(!inside(c[0],c[1],b.ring)&&!inside(m[0],m[1],o.ring))continue;
      hit=true;
      b.tags={...o.tags,...b.tags};
      if(!b.kind||o.kind&&/church|chapel|hospital|retail|supermarket|commercial|terrace|detached/.test(o.kind))b.kind=o.kind||b.kind;
      if(!b.h&&!b.levels&&(o.h||o.levels))b.hsrc=o.src; // skąd naprawdę pochodzi wysokość
      b.levels||=o.levels;if(!b.h)b.h=o.h;b.ref||=o.ref;
    }
    if(!hit)added.push(o); // nowy budynek, którego nie ma jeszcze w danych państwowych
  }
  return [...list,...added];
}
