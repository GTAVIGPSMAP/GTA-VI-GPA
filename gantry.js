// Tablice nad autostradą: treść, kolory i podział na pasy z OpenStreetMap (destination:lanes i pokrewne). Czysta logika i rysunek na płótnie.
const list=(v,n,sep)=>{const a=(v||'').split(sep).map(s=>s.trim());return a.length===n?a:null};
const FIX={'Łodź':'Łódź','Ostrawa':'Ostrava'}; // literówki i dwie pisownie tej samej nazwy w danych
const clean=s=>s&&s!=='none'&&s!=='nono'?s:'';
/** Kolor tła: z danych, a bez nich z przepisów: autostrada niebieski, pozostałe drogi zielony. */
const ground=(c,ref)=>{c=clean(c);if(/blue|green|white/.test(c))return c.match(/blue|green|white/)[0];return !ref||/^A\s?\d/.test(ref)?'blue':'green'};
/** Wiersze jednej tablicy: kolejne cele o tym samym numerze drogi i kolorze stoją w jednym wierszu. */
export function rows(dest,ref,colour,symbol){
  const D=dest.split(';').map(s=>clean(s.trim())).filter(Boolean),n=D.length;if(!n)return [];
  const refs=(ref||'').split(';').map(s=>clean(s.trim()).replace(/^([A-Z])\s+/,'$1')),R=refs.length===n?refs:null,C=list(colour,n,';'),S=list(symbol,n,';'),out=[];
  D.forEach((name,i)=>{name=FIX[name]||name;const r=R?R[i]:'',bg=ground(C?C[i]:(colour||'').includes(';')?'':colour,r||(R?'':refs[0])),air=/airport/.test(S?S[i]:'')||name==='Pyrzowice',last=out.at(-1);
    if(last&&last.ref===r&&last.bg===bg){if(!last.names.includes(name))last.names.push(name);last.air||=air}else out.push({ref:r,bg,names:[name],air})});
  if(!R&&refs.some(Boolean))out[0].refs=[...new Set(refs.filter(Boolean))].slice(0,3);
  // długi wiersz dzielimy, żeby napis był czytelny z daleka
  const split=[];for(const r of out)for(let i=0;i<r.names.length;i+=2)split.push({...r,...i?{ref:'',refs:undefined}:{},names:r.names.slice(i,i+2),air:r.air&&(r.names.slice(i,i+2).includes('Pyrzowice')||r.names.length<3)});
  return (split.length<=4?split:out.length>3?out:split).slice(0,4);
}
/** Tablice nad jezdnią: [{from,to,rows,arrow}] (pasy od lewej) albo null, gdy opis nie zgadza się z liczbą pasów. */
export function gantryOf(t,lanes){
  const D=list(t['destination:lanes'],lanes,'|');if(!D||lanes<2)return null;
  const R=list(t['destination:ref:lanes'],lanes,'|'),one=(t['destination:ref']||'').split('|'),C=list(t['destination:colour:back:lanes'],lanes,'|')||list(t['destination:colour:lanes'],lanes,'|'),S=list(t['destination:symbol:lanes'],lanes,'|'),T=list(t['turn:lanes'],lanes,'|'),out=[];
  for(let i=0;i<lanes;i++){const turn=T?T[i]:'',side=/right/.test(turn)?'right':/left/.test(turn)&&!/merge/.test(turn)?'left':'through',key=[D[i],side].join('#'),last=out.at(-1);
    if(last&&last.key===key){last.to=i;continue}out.push({key,from:i,to:i,arrow:side,rows:rows(D[i],R?R[i]:one.length===lanes?one[i]:'',C?C[i]:t['destination:colour']||'',S?S[i]:'')})}
  const shown=out.filter(g=>g.rows.length);return shown.length>1?shown.map(({key,...g})=>g):null;
}
/** Tablica przy początku łącznicy. */
export const exitBoard=t=>{const r=t.destination?rows(t.destination,t['destination:ref'],t['destination:colour']||t['destination:colour:back'],t['destination:symbol']):[];return r.length?r:null};
const BG={blue:'#0b4ea2',green:'#00713d',white:'#f4f4f1'},INK={blue:'#fff',green:'#fff',white:'#16181b'};
export const shield=ref=>/^\d{3}$/.test(ref)?['#f6c500','#16181b']:['#c8102e','#fff']; // droga wojewódzka żółta, krajowa i autostrada czerwona
/** Rysuje tablicę na płótnie w×h pikseli. arrow: through = strzałki w dół nad pasami, right/left = ukośna. */
export function paintBoard(x,w,h,rows,{arrow=null,lanes=1}={}){
  const main=rows[0].bg,pad=h*.05,foot=arrow?h*.20:0,rr=(a,b,c,d,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+c,b,a+c,b+d,r);x.arcTo(a+c,b+d,a,b+d,r);x.arcTo(a,b+d,a,b,r);x.arcTo(a,b,a+c,b,r);x.closePath()};
  x.fillStyle='#5f666c';x.fillRect(0,0,w,h);x.fillStyle=BG[main];x.fillRect(3,3,w-6,h-6);x.strokeStyle=INK[main];x.lineWidth=Math.max(3,h*.014);rr(9,9,w-18,h-18,h*.06);x.stroke();
  const H=(h-foot-pad*2.4)/rows.length;x.textBaseline='middle';x.textAlign='left';
  rows.forEach((r,i)=>{
    const y=pad*1.2+H*i,cy=y+H/2;let a=pad*2.2;if(r.bg!==main){x.fillStyle=BG[r.bg];rr(pad*1.5,y+H*.05,w-pad*3,H*.9,h*.035);x.fill()}
    const tall=Math.min(H*.66,h*.24),face=s=>`700 ${s}px "Fira Sans",Arial,sans-serif`;
    for(const ref of r.refs||(r.ref?[r.ref]:[])){const [bg,ink]=shield(ref);x.font=face(tall*.72);const tw=x.measureText(ref).width+tall*.44;x.fillStyle=bg;rr(a,cy-tall*.46,tw,tall*.92,tall*.12);x.fill();x.strokeStyle='#fff';x.lineWidth=Math.max(2,tall*.05);x.stroke();x.fillStyle=ink;x.fillText(ref,a+tall*.22,cy+tall*.03);a+=tw+tall*.28}
    const text=r.names.join('  ');let s=tall*.86;x.font=face(s);const room=w-a-pad*2.2-(r.air?s*1.1:0),tw=x.measureText(text).width;if(tw>room){s*=Math.max(.34,room/tw);x.font=face(s)}
    x.fillStyle=INK[r.bg];x.fillText(text,a,cy+s*.03);
    if(r.air){const X=a+Math.min(tw,room)+s*.65,k=s*.42;x.save();x.translate(X,cy);x.rotate(.6);x.beginPath();for(const [p,q] of [[0,-1],[.13,-.7],[.13,-.25],[1,.25],[1,.45],[.13,.2],[.1,.7],[.35,.9],[.35,1.02],[0,.92],[-.35,1.02],[-.35,.9],[-.1,.7],[-.13,.2],[-1,.45],[-1,.25],[-.13,-.25],[-.13,-.7]])x.lineTo(p*k,q*k);x.closePath();x.fill();x.restore()}
  });
  if(arrow){x.strokeStyle=x.fillStyle=INK[main];const cy=h-foot*.58,k=foot*.36,n=arrow==='through'?lanes:1;x.lineWidth=k*.42;
    for(let i=0;i<n;i++){const X=arrow==='through'?w*(i+.5)/n:arrow==='right'?w*.82:w*.18,ang=arrow==='through'?Math.PI:arrow==='right'?.8:-.8;x.save();x.translate(X,cy);x.rotate(ang);x.beginPath();x.moveTo(0,k);x.lineTo(0,-k*.3);x.stroke();x.beginPath();x.moveTo(0,-k*1.15);x.lineTo(k*.8,-k*.05);x.lineTo(-k*.8,-k*.05);x.closePath();x.fill();x.restore()}}
}
