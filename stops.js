// Przystanki po drodze: lista [{ll,name}], kolejność i jej układanie. Czysta logika.
export const MAX=10; // Mapbox układa najwyżej 12 punktów: start, cel i 10 pośrednich
const ok=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
/** Lista z zapisu; rozumie też dawny pojedynczy punkt. */
export const cleanStops=v=>ok(v)?[{ll:v,name:'Przystanek'}]:(Array.isArray(v)?v:[]).filter(s=>ok(s?.ll)).slice(0,MAX).map(s=>({ll:s.ll,name:String(s.name||'Przystanek').slice(0,60)}));
export const move=(list,i,d)=>{const j=i+d;if(j<0||j>=list.length)return list;const l=[...list];[l[i],l[j]]=[l[j],l[i]];return l};
export const without=(list,i)=>list.filter((_,k)=>k!==i);
export const optimizeUrl=(pos,list,dest,profile)=>`https://api.mapbox.com/optimized-trips/v1/mapbox/${profile}/${[pos,...list.map(s=>s.ll),dest].map(c=>c.join(',')).join(';')}?source=first&destination=last&roundtrip=false&overview=false`;
/** Nowa kolejność z odpowiedzi: waypoints są w kolejności pytania, waypoint_index mówi, który z kolei. */
export function reorder(list,j){
  const w=j?.waypoints;if(j?.code!=='Ok'||!Array.isArray(w)||w.length!==list.length+2)return null;
  const mid=w.slice(1,-1).map((x,i)=>({at:x.waypoint_index,s:list[i]}));if(mid.some(x=>!Number.isInteger(x.at)))return null;
  return mid.sort((a,b)=>a.at-b.at).map(x=>x.s);
}
export const sameOrder=(a,b)=>a.length===b.length&&a.every((s,i)=>s.ll===b[i].ll);
export const countText=n=>n===1?'1 przystanek':n>1&&n<5?n+' przystanki':n+' przystanków';
