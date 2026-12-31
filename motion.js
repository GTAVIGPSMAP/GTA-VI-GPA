// Płynny ruch auta między odczytami GPS. Telefon podaje pozycję raz na sekundę, a obraz powstaje 60 razy na sekundę,
// więc punkt odniesienia jedzie cały czas z ostatnią prędkością, a auto goni go bez szarpnięć i nigdy się nie cofa. Czysta logika.
const D=Math.PI/180,KY=D*6378137,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),turn=(a,b)=>((b-a)%360+540)%360-180;
const add=(p,x,y)=>[p[0]+x/(KY*Math.cos(p[1]*D)),p[1]+y/KY],diff=(a,b)=>[(b[0]-a[0])*KY*Math.cos(a[1]*D),(b[1]-a[1])*KY];
const PULL=.8,SMOOTH=4,SNAP=90; // siła gonienia, łagodność zmian prędkości, od ilu metrów przeskakujemy od razu
/** Punkt na linii w odległości `at` od początku. */
export function pointAt({coords,cum},at){
  let lo=1,hi=cum.length-1;while(lo<hi){const m=lo+hi>>1;if(cum[m]<at)lo=m+1;else hi=m}
  const a=coords[lo-1],b=coords[lo],t=clamp((at-cum[lo-1])/(cum[lo]-cum[lo-1]||1),0,1);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
}
const course=(line,at)=>{const total=line.cum.at(-1),b=diff(pointAt(line,clamp(at-3,0,Math.max(0,total-6))),pointAt(line,clamp(at+7,6,total)));return Math.hypot(...b)>.5?(Math.atan2(b[0],b[1])/D+360)%360:null};
/** Najszybciej, jak wolno gonić: rośnie z prędkością i z błędem. */
const pace=(v,err)=>v*1.5+2+Math.max(0,Math.abs(err)-12)*.8;
export function createGlide(){
  let at=null,ref=null,vel=0,vec=[0,0],gap=[0,0],line=null,s=0,rs=0,speed=0,acc=0,head=0,rate=0,since=0,fixT=null,told=null; // told: kierunek z ostatniego odczytu, bez naszego przewidywania
 
  const setLine=(l,near)=>{const k=near(at);line=l;s=k.at;vel=Math.max(0,vec[0]*Math.sin(head*D)+vec[1]*Math.cos(head*D));gap=diff(pointAt(l,s),at);if(Math.hypot(...gap)>60)gap=[0,0]};
  return {
    get ready(){return at!==null},get at(){return at},get along(){return line?s:null},
    reset(){at=ref=line=fixT=told=null;vel=0;vec=[0,0];gap=[0,0]},
    /** Odczyt. ll: pozycja, t: czas odczytu, now: teraz (ms); line+along+near: gdy jedziemy po trasie. */
    fix({ll,v,heading,t,now,from=null,line:l=null,along=0,near}){
      const late=(now-t)/1000,age=late>0&&late<3?Math.min(late,1.5):0,dt=fixT===null?0:(t-fixT)/1000;
      if(dt>.3&&dt<4){acc=clamp((v-speed)/dt,-6,4)*.7;rate=v>3&&told!==null?clamp(turn(told,heading)/dt,-40,40)*.7:0}else if(dt>=4||!dt)acc=rate=0;
      fixT=t;speed=v;head=told=heading;since=age;
      const go=v>.7?v*age:0;ref=add(ll,Math.sin(heading*D)*go,Math.cos(heading*D)*go);
      if(!at){at=(from||ref).slice();vec=[Math.sin(heading*D)*v,Math.cos(heading*D)*v]}
      if(l){if(line!==l)setLine(l,near);rs=clamp(along+go,0,l.cum.at(-1));const err=rs-s;if(err>(dt>=4?450:SNAP)||err<(dt>=4?-60:-SNAP)){s=rs;gap=[0,0];vel=v}} // po tunelu auto dogania punkt, zamiast przeskoczyć
      else{if(line){vec=[Math.sin(heading*D)*vel,Math.cos(heading*D)*vel];line=null}if(Math.hypot(...diff(at,ref))>SNAP){at=ref.slice();vec=[Math.sin(heading*D)*v,Math.cos(heading*D)*v]}}
    },
    /** Kolejna klatka → {at, heading, along}. fade: 0..1, wygaszanie szacunku przy długiej ciszy GPS. */
    step(dt,fade=1,cap=null){
      if(!at)return null;since+=dt;
      // hamujący kierowca hamuje dalej, dopóki nowy odczyt nie powie inaczej; wolna jazda bez nowych odczytów to postój
      let now=(since>1.8&&speed<=2?0:speed<=.7?0:Math.max(0,speed+acc*(since<2.5?Math.min(since,1.5):Math.max(0,1.5-(since-2.5)*.5))))*fade;const mix=1-Math.exp(-dt*SMOOTH);
      if(line){
        // GPS zauważy hamowanie dopiero po sekundzie, a przed ciasnym łukiem i tak trzeba zwolnić
        if(cap)now=Math.min(now,cap(rs));
        rs=Math.min(line.cum.at(-1),rs+now*dt);let err=rs-s;if(now<.1&&Math.abs(err)<5)err=0; // drgania odczytu na postoju
        vel+=(clamp(now+err*PULL,now*.3,pace(now,err))-vel)*mix;if(vel<.02)vel=0;s=Math.min(line.cum.at(-1),s+vel*dt);
        const k=Math.exp(-dt*1.5);gap=[gap[0]*k,gap[1]*k];at=add(pointAt(line,s),...gap);
        return {at,heading:course(line,s)??head,along:s};
      }
      const yaw=since<1.3?rate*Math.exp(-since*1.6):0;head+=yaw*dt;const u=[Math.sin(head*D),Math.cos(head*D)];
      if(now>0)ref=add(ref,u[0]*now*dt,u[1]*now*dt);
      let e=diff(at,ref);if(now<.1&&Math.hypot(...e)<5)e=[0,0];
      const f=clamp(now+(e[0]*u[0]+e[1]*u[1])*PULL,now>0?0:-pace(0,Math.hypot(...e)),pace(now,Math.hypot(...e))),side=clamp((e[0]*u[1]-e[1]*u[0])*PULL,-3-now*.4,3+now*.4),want=[u[0]*f+u[1]*side,u[1]*f-u[0]*side];
      vec=[vec[0]+(want[0]-vec[0])*mix,vec[1]+(want[1]-vec[1])*mix];if(Math.hypot(...vec)<.02)vec=[0,0];
      at=add(at,vec[0]*dt,vec[1]*dt);return {at,heading:(head%360+360)%360,along:null,v:Math.hypot(...vec)};
    }
  };
}
