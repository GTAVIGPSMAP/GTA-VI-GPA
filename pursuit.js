// Jazda bez trasy: auto nie ślizga się za odczytem GPS, tylko skręca w jego stronę jak prawdziwe, po łuku o ograniczonej ciasnocie.
// Cel leży kilka metrów przed punktem z GPS, więc auto zaczyna skręcać, zanim tam dojedzie. Czysta logika.
const D=Math.PI/180,KY=D*6378137,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const add=(p,x,y)=>[p[0]+x/(KY*Math.cos(p[1]*D)),p[1]+y/KY],diff=(a,b)=>[(b[0]-a[0])*KY*Math.cos(a[1]*D),(b[1]-a[1])*KY];
const TIGHT=1/5.6; // najciaśniejszy łuk osobówki: promień ok. 5,6 m
/** car: {at,heading}, ref: {at,heading,v}; zwraca nowe {at,heading} albo null, gdy auto jest za daleko i trzeba je przestawić. */
export function chase(car,ref,dt){
  const e=diff(car.at,ref.at);const miss=Math.hypot(...e);if(miss>70)return null;
  const h=car.heading*D,u=[Math.sin(h),Math.cos(h)],long=e[0]*u[0]+e[1]*u[1],v=clamp(ref.v+long*.9,0,ref.v*1.5+1.5);if(v<.15||ref.v<.4){const far=Math.hypot(...e),k=far>6?1-Math.exp(-dt*2):0;return {at:add(car.at,e[0]*k,e[1]*k),heading:car.heading,v:0}} // na postoju stoi, chyba że GPS wskazał zupełnie inne miejsce
  const L=clamp(ref.v*.75,4.5,16),r=ref.heading*D,t=[e[0]+Math.sin(r)*L,e[1]+Math.cos(r)*L],far=Math.max(3,Math.hypot(...t)),a=Math.atan2(t[0]*u[1]-t[1]*u[0],t[0]*u[0]+t[1]*u[1]);
  const bend=clamp(2*Math.sin(clamp(a,-1.5,1.5))/far,-TIGHT,TIGHT),turn=bend*v*dt,m=h+turn/2;
  const pull=miss>14?(1-14/miss)*(1-Math.exp(-dt*1.2)):0; // zjazd z trasy wykryty po fakcie: brakujące metry nadrabiamy płynnie
  return {at:add(car.at,Math.sin(m)*v*dt+e[0]*pull,Math.cos(m)*v*dt+e[1]*pull),heading:((h+turn)/D%360+360)%360,v};
}
