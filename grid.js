// Podział na kwadraty: same liczby, bez three.
export const CELL=260;
/** Kolejność trójkątów pogrupowana w kwadraty: [{index, min, max}] (czyste liczby, bez three). */
export function groupTriangles(pos,cell=CELL){
  const n=pos.length/9|0,key=new Int32Array(n),count=new Map();
  for(let t=0,o=0;t<n;t++,o+=9){
    const x=Math.floor((pos[o]+pos[o+3]+pos[o+6])/3/cell)+512,z=Math.floor((pos[o+2]+pos[o+5]+pos[o+8])/3/cell)+512,k=x*1024+z;key[t]=k;
    let c=count.get(k);if(!c)count.set(k,c={n:0,at:0,index:null,min:[1e9,1e9,1e9],max:[-1e9,-1e9,-1e9]});c.n++;
    for(let i=0;i<9;i++){const v=pos[o+i],a=i%3;if(v<c.min[a])c.min[a]=v;if(v>c.max[a])c.max[a]=v}
  }
  for(const c of count.values())c.index=new Uint32Array(c.n*3);
  for(let t=0;t<n;t++){const c=count.get(key[t]);for(let i=0;i<3;i++)c.index[c.at++]=t*3+i}
  return [...count.values()];
}
/** Elementy {x,z} pogrupowane w kwadraty, dla powtarzanych modeli (drzewa). */
export function groupItems(items,cell=CELL){const m=new Map();for(const t of items){const k=Math.floor(t.x/cell)+'/'+Math.floor(t.z/cell);m.has(k)?m.get(k).push(t):m.set(k,[t])}return [...m.values()]}
