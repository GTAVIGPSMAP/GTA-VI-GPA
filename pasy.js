// Linie pasów na styku odcinków: co z czym się łączy i gdzie linia zmienia położenie. Czyste funkcje, bez three.js.
// opis odcinka: {n: pasy, lw: szerokość pasa, half: połowa jezdni, back: pasy pod prąd, oneway, turnF, turnB}; linia i leży na -half+i·lw (od lewej)
const has=(a,x)=>!!a?.some(v=>x.test(v)),LEFT=/left|reverse/,RIGHT=/right/;
export const lineAt=(q,i)=>-q.half+i*q.lw;
/** Ten sam odcinek widziany z drugiej strony. */
export const flip=q=>({...q,back:q.oneway?0:q.n-q.back,turnF:q.turnB,turnB:q.turnF});
/** Na drodze dwukierunkowej oś jest znana tylko, gdy liczby pasów w obie strony dają całość. */
export const axisKnown=q=>!q.oneway&&q.back>0&&q.back<q.n;
/** Z której strony jezdni jednokierunkowej dochodzi dodatkowy pas: z opisu skrętów, a bez niego z prawej. */
export function addedLeft(wide){const t=wide.turnF;if(!t||t.length!==wide.n)return false;const l=has(t[0],LEFT)&&!has(t[0],/through/),r=has(t.at(-1),RIGHT)&&!has(t.at(-1),/through/);return l&&!r}
/** Numer linii sąsiada, w którą przechodzi linia i; null, gdy linia się kończy. */
export function matchLine(q,o,i){
  let j;
  if(q.oneway)j=q.n===o.n?i:addedLeft(q.n>o.n?q:o)?i-q.n+o.n:i;
  else{if(!axisKnown(q)||!axisKnown(o))return q.n===o.n?i:null;j=i-q.back+o.back}
  return j>0&&j<o.n?j:null;
}
/** Plan jednej linii. next: [sąsiad na początku, sąsiad na końcu] w układzie tego odcinka albo null. Węższy odcinek dochodzi do szerszego, równe spotykają się w połowie. */
export function linePlan(q,next,total,i){
  const own=lineAt(q,i),goal=[null,null],ends=[false,false],len=[0,0];
  next.forEach((o,e)=>{
    if(!o)return;const j=matchLine(q,o,i);if(j===null){ends[e]=true;return}
    if(o.n<q.n)return;const v=lineAt(o,j),g=o.n===q.n?(v+own)/2:v;if(Math.abs(g-own)<.2)return;
    goal[e]=g;len[e]=Math.min(o.n===q.n?12:22,total*.42);
  });
  // krótki, węższy kawałek między dwoma szerszymi (środek skrzyżowania): linia idzie prosto, nie wraca na oś
  const through=next[0]&&next[1]&&next[0].n>q.n&&next[1].n>q.n&&total<60&&goal.some(g=>g!==null);
  if(through){const a=goal[0]??own,b=goal[1]??own;return {own,ends,len:[0,0],moves:true,at:v=>a+(b-a)*Math.max(0,Math.min(1,v/total))}}
  const moves=goal.some(g=>g!==null);
  return {own,ends,len,moves,at:v=>{let x=own;for(const e of [0,1])if(goal[e]!==null){const d=e?total-v:v;if(d<len[e])x+=(goal[e]-own)*(1-Math.max(0,d)/len[e])}return x}};
}
/** Miejsce na strzałki: poza odcinkami, na których linie się przesuwają. */
export const arrowRoom=(a,b,total,plans)=>[Math.max(a,...plans.map(p=>p.len[0]?p.len[0]+1:0)),Math.min(b,...plans.map(p=>p.len[1]?total-p.len[1]-1:total))];
