// Kościół z obrysu i wysokości: nawa, prezbiterium, wieża tam, gdzie widać ją w obrysie, sygnaturka gdzie indziej. Czysta geometria, metry.
// Obrys i wysokość są z danych. Podział bryły, wysokość wieży i kształt hełmu są szacowane, dopóki nie ma modeli dachów.
/** To, co wiemy o konkretnych kościołach z opisów; klucz: numer obrysu w OpenStreetMap. */
export const KNOWN={
  'way/166371252':{built:1937,tower:true}, // Knurów, św. Cyryla i Metodego: budowa od 1937, wieża z 1952 (dioblina.eu)
  'way/169565322':{modern:true}            // Knurów, MB Częstochowskiej: projekt A. Lisika, współczesna bryła
};
const isChurchName=n=>/ko[śs]ci[óo]|bazylik|katedr|cerkiew|sanktuar|kaplic|kolegiat/i.test(n||'');
/** Zbór w zwykłym budynku zostaje zwykłym budynkiem. */
export function isChurch(t,area=0){
  if(/^(church|cathedral|basilica|monastery_church)$/.test(t.building))return true;
  if(t.building==='chapel')return area<600;
  if(t.amenity!=='place_of_worship'||t.religion&&t.religion!=='christian')return false;
  if(/jehovah|pentecostal|adventist|evangelical|baptist|mormon/.test(t.denomination||''))return false;
  return isChurchName(t.name)&&(!t.building||/^(yes|religious)$/.test(t.building));
}
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return Math.abs(s/2)};
/** Najszersze przecięcie obrysu w poprzek osi, w miejscu s. */
function slice(L,s){
  const x=[];for(let i=0;i<L.length;i++){const a=L[i],b=L[(i+1)%L.length];if((a[0]>s)!==(b[0]>s))x.push(a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0]))}
  x.sort((a,b)=>a-b);let best=null;for(let i=0;i+1<x.length;i+=2)if(!best||x[i+1]-x[i]>best[1]-best[0])best=[x[i],x[i+1]];return best;
}
function nave(L){
  const S=L.map(p=>p[0]),s0=Math.min(...S),s1=Math.max(...S),n=Math.max(8,Math.min(90,Math.round((s1-s0)/.6))),d=(s1-s0)/n,cut=[];
  for(let i=0;i<n;i++)cut.push(slice(L,s0+(i+.5)*d)||[0,0]);
  let best=null;
  for(let i=0;i<n;i++){let lo=-1e9,hi=1e9;for(let j=i;j<n;j++){lo=Math.max(lo,cut[j][0]);hi=Math.min(hi,cut[j][1]);if(hi-lo<2)break;const a=(hi-lo)*(j-i+1)*d,score=a*((j-i+1)*d>=(hi-lo)*.95?1:.8);if(!best||score>best.score)best={score,a,s0:s0+i*d,s1:s0+(j+1)*d,t0:lo,t1:hi}}}
  return best&&{...best,min:s0,max:s1,cut,d};
}
const year=t=>{const m=/(1[0-9]|20)\d\d/.exec(t.start_date||t['building:start_date']||'');return m?+m[0]:/C1[0-9]|1[0-9]\. ?w|C20/.test(t.start_date||'')?1850:null};
/** ring: [[x,z]...], u: oś dłuższa, h: zmierzona wysokość albo null, toRoad(p): metry od ulicy. */
export function churchPlan(ring,u,{tags={},h=null,ref='',toRoad=()=>0}={}){
  const info=KNOWN[ref]||{},all=area(ring),view=w=>{const v=[-w[1],w[0]],L=ring.map(p=>[p[0]*w[0]+p[1]*w[1],p[0]*v[0]+p[1]*v[1]]);return {u:w,v,L,R:nave(L)}};
  let A=view(u);const B=view([-u[1],u[0]]);if(!A.R||B.R&&B.R.score>A.R.score*1.15)A=B;if(!A.R)return null;
  const {L,R}=A,W=R.t1-R.t0,mid=(R.t0+R.t1)/2,at=(s,t)=>[A.u[0]*s+A.v[0]*t,A.u[1]*s+A.v[1]*t],built=info.built||year(tags);
  const wood=/wood|timber/.test(tags.material||tags['building:material']||''),brick=/brick/.test(tags.material||tags['building:material']||'')||!wood&&built!==null&&built>=1840&&built<1930,small=all<90;
  const modern=!!info.modern||!small&&!(built!==null&&built<1955)&&(R.a<all*.5||built!==null&&built>=1955||ring.length>70&&R.a<all*.62),H=h||(small?Math.max(4.5,Math.min(8,W*1.1)):Math.max(9,Math.min(17,W*.95)));
  // co wystaje poza nawę na obu końcach
  const ends=[-1,1].map(k=>{
    const edge=k<0?R.s0:R.s1,tip=k<0?R.min:R.max,deep=Math.abs(tip-edge),cuts=R.cut.filter((_,i)=>{const s=R.min+(i+.5)*R.d;return k<0?s<edge:s>edge}).map(c=>c[1]-c[0]);
    if(k>0)cuts.reverse(); // od końca w stronę nawy
    const mean=cuts.length?cuts.reduce((a,b)=>a+b,0)/cuts.length:0,first=cuts[Math.min(cuts.length-1,Math.floor(cuts.length*.12))]||0,pts=L.filter(p=>k<0?p[0]<edge-.3:p[0]>edge+.3),c=slice(L,k<0?edge-deep*.5:edge+deep*.5)||[mid,mid];
    const square=deep>=2.2&&deep<=13&&mean>=2.6&&mean<=11&&mean<W*.8&&first>=mean*.78&&pts.length<=12&&deep<mean*1.9;
    return {k,edge,tip,deep,mean,mid:(c[0]+c[1])/2,pts,square,round:deep>=1.5&&!square};
  });
  const road=e=>toRoad(at(e.tip,mid)),towers=ends.filter(e=>e.square);
  let front=towers.length?towers.sort((a,b)=>ends.some(o=>o!==a&&o.round)-ends.some(o=>o!==b&&o.round)||road(a)-road(b))[0]:ends.find(e=>!e.round&&ends.some(o=>o!==e&&o.round))||[...ends].sort((a,b)=>road(a)-road(b))[0];
  const rise=modern?Math.min(W*.18,H*.25):Math.min(W/2*1.05,H*.5,12),eave=Math.max(3,H-rise),rest=1-R.a/all,low=rest<.07?eave:eave*(rest<.3?.9:.64);
  let tower=null;
  if(!small&&!wood&&(front.square||info.tower)){
    const side=front.square?[Math.min(front.deep,front.mean*1.3),front.mean]:[Math.min(7,W*.4),Math.min(7,W*.4)],s=front.square?(front.k<0?front.edge-side[0]/2:front.edge+side[0]/2):front.k<0?R.s0+side[0]/2:R.s1-side[0]/2,tall=parseFloat(tags.height);
    tower={c:at(s,front.square?front.mid:mid),along:side[0]+.1,across:side[1]+.1,h:tall>H*1.3?tall*.8:Math.max(H+5,Math.min(H+22,H*1.5)),seen:!!front.square};
  }
  const apse=ends.find(e=>e!==front&&e.round&&e.pts.length>=2)||null;
  return {u:A.u,v:A.v,at,R,W,H,eave,low,rise,rest,modern,small,wood,brick,built,tower,front:{p:at(front.k<0?R.s0:R.s1,mid),door:at(front.tip,front.deep>.6?front.mid:mid),out:[A.u[0]*front.k,A.u[1]*front.k],k:front.k},apse:apse&&{points:apse.pts.sort((a,b)=>a[1]-b[1]).map(p=>at(...p)),base:[at(apse.edge,R.t0),at(apse.edge,R.t1)],top:at(apse.edge,mid)},ridge:[at(R.s0,mid),at(R.s1,mid)],corners:[at(R.s0,R.t0),at(R.s1,R.t0),at(R.s1,R.t1),at(R.s0,R.t1)]};
}
/** Największy prostokąt w obrysie o osi u; dla długich domów z krzywym końcem. */
export function inscribed(ring,u){const v=[-u[1],u[0]],R=nave(ring.map(p=>[p[0]*u[0]+p[1]*u[1],p[0]*v[0]+p[1]*v[1]]));return R&&{a:R.a,wide:R.t1-R.t0,ring:[[R.s0,R.t0],[R.s1,R.t0],[R.s1,R.t1],[R.s0,R.t1]].map(([s,t])=>[u[0]*s+v[0]*t,u[1]*s+v[1]*t])}}
