// Przekrój drogi: gdzie względem linii z mapy leżą pasy i pobocza. Czysta logika.
// W OpenStreetMap linia drogi nie zawsze biegnie środkiem jezdni: mówi o tym tag placement, a pasy zjazdowe dochodzą z prawej.
const AUX=/^(slight_right|right|sharp_right|merge_to_left)$/;
/** Pasy zjazdowe i wjazdowe licząc od prawej: ile skrajnych pasów służy tylko do zjazdu albo włączania. */
export function auxLanes(t,lanes){
  const v=(t['turn:lanes']||'').split('|');if(v.length!==lanes)return 0;let n=0;for(let i=lanes-1;i>0&&AUX.test(v[i]);i--)n++;return n;
}
/** O ile w prawo od linii z mapy leży środek pasów [m]; null = przejście między sąsiednimi odcinkami. */
export function placementShift(t,lanes,lw){
  if(!/^(yes|1|true)$/.test(t.oneway||'')&&!/^motorway/.test(t.highway||''))return 0;const p=t.placement;if(p==='transition')return null;
  const m=/^(right_of|left_of|middle_of):(\d)$/.exec(p||''),half=lanes*lw/2;
  if(m&&+m[2]<=lanes)return half-lw*(m[1]==='right_of'?+m[2]:m[1]==='left_of'?+m[2]-1:+m[2]-.5);
  return t.highway==='motorway'?auxLanes(t,lanes)*lw/2:0; // bez opisu: linia środkiem pasów na wprost
}
/** Autostrada ma z przepisów pas awaryjny po prawej i opaskę po lewej; tag shoulder ma pierwszeństwo. */
export function shoulders(t){
  if(t.highway!=='motorway')return {left:0,right:0};const s=t.shoulder,none=s==='no'||t['shoulder:both']==='no',w=parseFloat(t['shoulder:right:width']||t['shoulder:width']);
  return {left:.5,right:none||s==='left'||t['shoulder:right']==='no'?.5:w>=1&&w<=4?w:2.5};
}
/** Przekrój: mid0 i mid1 to przesunięcie środka pasów na początku i końcu odcinka, L i R sięgają od linii z mapy do krawędzi asfaltu. */
export function section(t,spec,before=null,after=null){
  const lw=spec.w/spec.lanes,hl=spec.w/2,sh=shoulders(t),own=placementShift(t,spec.lanes,lw),mid0=own??before??0,mid1=own??after??own??before??0;
  if(t.highway==='motorway'&&sh.right===2.5&&!/^(right|both|yes)$/.test(t.shoulder||'')&&!t['shoulder:right']&&auxLanes(t,spec.lanes))sh.right=1; // obok pasa zjazdowego i włączania zamiast pasa awaryjnego jest wąska opaska
  return {lw,hl,sl:sh.left,sr:sh.right,mid0,mid1,half:hl+(sh.left+sh.right)/2,lane:(sh.left-sh.right)/2,aux:t.highway==='motorway'?auxLanes(t,spec.lanes):0,kit:t.highway==='motorway'};
}
/** Przesuwa łamaną w prawo; punkty pamiętają klucz węzła z mapy, więc sieć dróg pozostaje połączona. */
export function shifted(pts,d0,d1,keyOf){
  if(Math.abs(d0)<.01&&Math.abs(d1)<.01)return pts;const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=cum.at(-1)||1;
  return pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,d=d0+(d1-d0)*cum[i]/L,q=[p[0]-(b[1]-a[1])/l*d,p[1]+(b[0]-a[0])/l*d];q.key=p.key??keyOf(p);return q});
}
/** Szerokość w lewo i prawo w każdym punkcie, ze zwężeniem do sąsiedniego odcinka. ends: [[l,r] na początku, [l,r] na końcu], null = bez zmian. */
export function widths(cum,l,r,ends,length){
  const T=cum.at(-1),len=Math.min(length,T*.9),e=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},at=(full,i,s)=>{let v=full;const [a,b]=ends;if(a&&a[i]<full)v=Math.min(v,a[i]+(full-a[i])*e(s/len));if(b&&b[i]<full)v=Math.min(v,b[i]+(full-b[i])*e((T-s)/len));return v};
  return {l:cum.map(s=>at(l,0,s)),r:cum.map(s=>at(r,1,s))};
}
