// Filtr odczytów GPS: odrzuca skoki w inne miejsce, ale nie blokuje się, gdy pozycja naprawdę się zmieniła.
const D=Math.PI/180;
const metres=(a,b)=>Math.hypot((b[0]-a[0])*D*Math.cos((a[1]+b[1])/2*D),(b[1]-a[1])*D)*6378137;

/** Odczyt z nadajników zamiast z satelitów (tunel, garaż): na trasie lepiej jechać dalej po linii niż mu wierzyć. */
export const vague=({accuracy,silence,tunnel})=>tunnel?accuracy>35&&silence<240000:accuracy>90&&silence<30000;
/** Jak długo wolno jechać po trasie bez GPS: 1 = pełna prędkość, 0 = stoimy. W tunelu z mapy do czterech minut. */
export const coastFade=(ms,tunnel)=>tunnel?ms<240000?1:0:ms<20000?1:Math.max(0,1-(ms-20000)/40000);
export function createGpsFilter(){
  let last=null,pending=null;
  /** fix: {ll, accuracy, t (ms)} → true, gdy odczyt wolno pokazać */
  return function accept(fix){
    if(!last){last=fix;return true}
    const dt=Math.max(.5,(fix.t-last.t)/1000),d=metres(last.ll,fix.ll);
    const weak=fix.accuracy>40&&fix.accuracy>last.accuracy*2&&dt<10;
    // tyle da się przejechać od ostatniego odczytu (55 m/s ≈ 200 km/h) plus niepewność
    const jump=d>55*dt+Math.min(fix.accuracy,30)+15;
    if(!weak&&!jump){last=fix;pending=null;return true}
    // trzy zgodne odczyty w nowym miejscu: to nie błąd, tylko faktycznie tam jesteśmy
    if(!weak){
      pending=pending&&metres(pending.ll,fix.ll)<60?{ll:fix.ll,n:pending.n+1}:{ll:fix.ll,n:1};
      if(pending.n>=3){last=fix;pending=null;return true}
    }
    return false;
  };
}
/** Czy kierunek jazdy zgadza się z odcinkiem (w którąkolwiek stronę). */
export function parallel(a,b,heading){
  const x=(b[0]-a[0])*Math.cos(a[1]*D),y=b[1]-a[1],l=Math.hypot(x,y)||1;
  return Math.abs((x*Math.sin(heading*D)+y*Math.cos(heading*D))/l)>.8;
}
