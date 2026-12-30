// Skrzyżowania: który pas zająć, kiedy zacząć, co będzie zaraz potem i jak trudny jest manewr. Czysta logika.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),RING=/^(roundabout|rotary)$/,PASS=/^(depart|arrive|notification)$/;
const side=s=>/left|uturn/.test(s?.maneuver.modifier||'')?'left':/right/.test(s?.maneuver.modifier||'')?'right':'';
/** Od ilu metrów przed manewrem jedziemy już właściwym pasem: w mieście ok. 130, na szybkiej drodze do 400. */
export const laneReach=limit=>clamp((limit||50)/3.6*(limit>=90?14:9.4),120,400);
/** Pasy przy manewrze → {count, right}: ile ich jest i który od prawej zająć; null, gdy brak danych. */
export function laneChoice(step,after=null,gap=Infinity){
  const l=step?.intersections?.[0]?.lanes;if(!Array.isArray(l)||l.length<2||PASS.test(step.maneuver.type))return null;
  let ok=l.map((x,i)=>x.active?i:-1).filter(i=>i>=0);if(!ok.length)ok=l.map((x,i)=>x.valid?i:-1).filter(i=>i>=0);
  if(!ok.length||ok.length===l.length&&!side(after))return null; // każdy pas dobry: zostajemy na prawym
  // kilka dobrych pasów: wybieramy ten, z którego łatwiej zrobić następny manewr
  const next=gap<280?side(after):'',i=next==='left'||!next&&side(step)==='left'&&!RING.test(step.maneuver.type)?ok[0]:ok.at(-1);
  return {count:l.length,right:l.length-1-i};
}
/** Następny manewr, jeśli jest tuż za bieżącym. */
export function thenStep(steps,next,speed){
  const i=steps.indexOf(next),b=steps[i+1];if(!b||PASS.test(b.maneuver.type)||PASS.test(next.maneuver.type))return null;
  const gap=b.at-next.at;return gap<clamp(speed*11,110,300)?{step:b,gap}:null;
}
/** 0..1: jak bardzo warto pokazać skrzyżowanie szerzej i z góry. */
export function difficulty(step,then=null){
  if(!step||PASS.test(step.maneuver.type))return 0;
  const lanes=step.intersections?.[0]?.lanes?.length||0,roads=step.intersections?.[0]?.entry?.length||step.intersections?.[0]?.bearings?.length||0;
  return clamp((RING.test(step.maneuver.type)?.8:0)+(lanes>=3?.5:lanes===2?.2:0)+(roads>=5?.4:roads===4?.15:0)+(then?.35:0)+(/fork|ramp|merge/.test(step.maneuver.type)?.3:0),0,1);
}
/** Ile z tego widoku pokazać teraz: rośnie przed manewrem, trzyma się w jego trakcie. */
export function junctionView({hard,toTurn,speed,since=Infinity,lastHard=0}){
  const from=clamp(speed*10,80,260),e=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  return Math.max(hard*e((from-toTurn)/(from*.55)),lastHard*(1-e((since-35)/45)));
}
