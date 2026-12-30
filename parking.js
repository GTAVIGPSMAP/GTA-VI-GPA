// Parkingi przy celu z OpenStreetMap: które są dostępne, gdzie jest wjazd i ile stąd do celu. Czysta logika.
import {distance} from './lib/geo.js';
export const parkingQuery=([lon,lat],r=500)=>{const a=`(around:${r},${lat.toFixed(5)},${lon.toFixed(5)})`;return `[out:json][timeout:15];(nwr${a}[amenity=parking];node${a}[amenity=parking_entrance];);out geom 200;`};
const KIND={'multi-storey':'Piętrowy',underground:'Podziemny',rooftop:'Na dachu',street_side:'Przy ulicy',lane:'Przy ulicy',layby:'Zatoka'};
const inside=([x,y],ring)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[d,e]=ring[j];if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const metres=v=>{const n=parseFloat(String(v??'').replace(',','.'));return n>0?n:null};
/** → [{id,name,position,dist,free,fee,capacity,customers,note}], najlepszy pierwszy. height: wysokość pojazdu w metrach. */
export function parkingsFrom(elements,dest,{height=1.6,heavy=false,now=null}={}){
  const doors=(elements||[]).filter(e=>e.type==='node'&&e.tags?.amenity==='parking_entrance'&&!/^(no|private)$/.test(e.tags.access||'')).map(e=>[e.lon,e.lat]),out=[];
  for(const e of elements||[]){
    const t=e.tags||{};if(t.amenity!=='parking'||/^(no|private|permit|residents|employees|delivery)$/.test(t.access||''))continue;
    if(heavy&&!/^(yes|designated)$/.test(t.hgv||'')&&!metres(t['capacity:hgv']))continue; // dużą ciężarówką tylko tam, gdzie wprost wolno
    const max=metres(t.maxheight);if(max!==null&&max<height)continue;
    const geo=e.geometry||(e.members||[]).filter(m=>m.role==='outer'&&m.geometry).flatMap(m=>m.geometry),ring=geo.map(q=>[q.lon,q.lat]);
    let p=e.lon!==undefined?[e.lon,e.lat]:null;
    if(!p&&ring.length>2){
      const door=doors.filter(d=>inside(d,ring)||ring.some(q=>distance(q,d)<25)).sort((a,b)=>distance(a,dest)-distance(b,dest))[0];
      // bez wjazdu w danych: punkt parkingu najbliższy celu, żeby nie prowadzić na drugi koniec
      p=door||ring.reduce((a,b)=>distance(b,dest)<distance(a,dest)?b:a);
    }
    if(!p)continue;
    const dist=distance(p,dest),customers=t.access==='customers',free=t.fee==='no'?true:t.fee&&t.fee!=='no'?false:null,capacity=parseInt(t.capacity,10)||null;
    out.push({id:e.type+'/'+e.id,name:t.name||KIND[t.parking]&&KIND[t.parking]+(/ulicy|Zatoka/.test(KIND[t.parking])?'':' parking')||'Parking',position:p,dist,free,customers,capacity,
      score:dist+(customers?180:0)+(free===false?60:0)+(capacity&&capacity<8?80:0)+(/street|lane/.test(t.parking||'')?40:0)});
  }
  return out.sort((a,b)=>a.score-b.score).filter((p,i,l)=>!l.slice(0,i).some(q=>distance(q.position,p.position)<25)).slice(0,8);
}
export const parkingNote=p=>[p.free===true?'bezpłatny':p.free===false?'płatny':'',p.customers?'dla klientów':'',p.capacity?p.capacity+' miejsc':'',Math.max(1,Math.round(p.dist*1.3/75))+' min pieszo'].filter(Boolean).join(', ');
