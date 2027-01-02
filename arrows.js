// Strzałki na pasach z tagów turn:lanes. Kształty w metrach: x w prawo, y w kierunku jazdy; środek podstawy w (0,0), długość 5 m.
const quad=(a,b,w)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/l*w/2,(b[0]-a[0])/l*w/2];return [[a[0]-n[0],a[1]-n[1]],[b[0]-n[0],b[1]-n[1]],[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]]};
const head=(p,a,len=1.35,wide=.95)=>{const u=[Math.sin(a),Math.cos(a)],r=[u[1],-u[0]];return [[p[0]-r[0]*wide/2,p[1]-r[1]*wide/2],[p[0]+r[0]*wide/2,p[1]+r[1]*wide/2],[p[0]+u[0]*len,p[1]+u[1]*len]]};
const TURN={through:0,none:null,'':null,left:-1,right:1,slight_left:-.5,slight_right:.5,sharp_left:-1,sharp_right:1,reverse:-1,merge_to_left:-.5,merge_to_right:.5};
/** dirs: np. ['through','right'] → wielokąty wypukłe; pusty wynik, gdy pas nie ma strzałki. */
export function arrowShape(dirs){
  const ks=[...new Set(dirs.map(d=>TURN[d]).filter(k=>k!==undefined&&k!==null))];if(!ks.length)return [];
  const straight=ks.includes(0),out=[];
  out.push(quad([0,0],[0,straight?3.65:2.3],.17));if(straight)out.push(head([0,3.65],0));
  for(const k of ks){if(!k)continue;const s=Math.sign(k),y=straight?1.7:2.3,end=Math.abs(k)>.7?[s*.62,y+.32]:[s*.5,y+.9];
    out.push(quad([0,y-.06],end,.17),head(end,s*(Math.abs(k)>.7?1.45:.62),.95,.95))}
  // malujemy na środku pasa: strzałka z jednym skrętem nie może grotem wchodzić na linię
  const xs=out.flat().map(p=>p[0]),c=(Math.min(...xs)+Math.max(...xs))/2;return out.map(q=>q.map(([x,y])=>[x-c,y]));
}
/** Gdzie na odcinku stawiamy strzałki: przed końcem i raz wcześniej na długim odcinku. */
export const arrowSpots=(length,gap=9)=>length<8?[]:length<gap+9?[Math.max(1,length-gap-5)]:length<62?[length-gap-5]:[length-gap-5,length-gap-41];
