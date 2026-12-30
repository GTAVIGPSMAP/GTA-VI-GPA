// Zjazd z trasy: szybkie wykrycie po odległości i kierunku jazdy, bez fałszywych alarmów od drgań GPS. Czysta logika.
export const turnOff=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
/** Tyle metrów od linii to jeszcze „na trasie”: szerokość drogi plus niepewność odczytu. */
export const laneWidth=(acc,car=true)=>car?Math.max(16,Math.min(34,10+acc)):Math.max(14,Math.min(28,8+acc));
export function createOffRoute(){
  let far=0,wrong=0,tries=[];
  return {
    /** Odczyt: d = metry od trasy, course = kierunek jazdy, line = kierunek trasy, v = m/s, acc = dokładność.
     *  on: wolno trzymać auto na linii; leave: czas na nową trasę. */
    sample({d,course,line,v,acc,car=true,t}){
      const lim=laneWidth(acc,car),diff=v>3?turnOff(course,line):0,go=v>(car?1.5:.6);
      if(acc>60)return {on:d<lim,leave:false,suspect:false}; // za słaby odczyt, żeby cokolwiek przesądzać
      if(d>lim&&go)far++;else if(d<=lim)far=0;
      // inna ulica zaraz przy trasie albo jazda w przeciwną stronę
      if(diff>50&&d>9||diff>130)wrong++;else wrong=0;
      const suspect=far>0||wrong>0;
      let leave=far>=2||wrong>=3||far>=1&&wrong>=2||far>=1&&d>lim*2.2&&acc<30;
      if(leave){tries=tries.filter(x=>t-x<60000);const gap=tries.length<4?2500:tries.length<8?8000:20000;if(tries.length&&t-tries.at(-1)<gap)leave=false}
      return {on:!suspect,leave,suspect};
    },
    /** Zapytanie o trasę wyszło. */
    asked(t){tries.push(t);far=wrong=0},
    reset(){far=wrong=0;tries=[]}
  };
}
/** Parametry zapytania w czasie jazdy: trasa ma ruszać w stronę, w którą jedziemy, bez zawracania na środku drogi. */
export function movingParams({heading,v,points,car=true}){
  if(!car||!(v>2.5))return '';
  return '&bearings='+encodeURIComponent([`${Math.round((heading%360+360)%360)%360},50`,...Array(points-1).fill('')].join(';'))+'&avoid_maneuver_radius='+Math.round(Math.max(15,Math.min(150,v*4)));
}
/** Powrót na dalszą część trasy (skrót): dopiero dwa zgodne odczyty. */
export function createRejoin(){let n=0,last=0;return {sample({d,course,line,v,at,acc}){const ok=d<Math.min(18,8+acc)&&v>2&&turnOff(course,line)<35&&(n===0||at>last-10&&at<last+150);n=ok?n+1:0;last=at;return n>=2},reset(){n=0}}}
