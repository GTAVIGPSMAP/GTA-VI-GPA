// Pobieranie z wyprzedzeniem: okolice przed autem lądują w cache, zanim będą potrzebne. Jedno zadanie naraz.
const D=Math.PI/180;
const step=([lon,lat],heading,m)=>[lon+Math.sin(heading*D)*m/(111320*Math.cos(lat*D)),lat+Math.cos(heading*D)*m/110574];
/** Punkt trasy po d metrach. */
export function pointAt(route,d){
  const {coords:c,cum}=route;let i=1;while(i<cum.length-1&&cum[i]<d)i++;
  const t=Math.max(0,Math.min(1,(d-cum[i-1])/(cum[i]-cum[i-1]||1)));return [c[i-1][0]+(c[i][0]-c[i-1][0])*t,c[i-1][1]+(c[i][1]-c[i-1][1])*t];
}
/** Środek miasta wysuwamy przed auto: im szybciej, tym dalej (najwyżej LEAD metrów). */
const LEAD=340;
export function leadPoint({pos,heading,speed,route,along}){
  const m=Math.min(LEAD,speed*9);if(m<20)return pos;
  return route?pointAt(route,Math.min(route.total,along+m)):step(pos,heading,m);
}
/** Kolejne okolice od najpilniejszej; na trasie dalej niż przy jeździe swobodnej, bo wiemy, dokąd jedziemy. */
export function targets({pos,heading,speed,route,along}){
  if(speed<2)return [];
  const fast=speed>22,gap=fast?150:260,n=route?fast?10:4:fast?5:2,out=[]; // szybko: krok mniejszy od oczka siatki (ok. 220 m), żeby żadnego pola nie pominąć
  for(let i=1;i<=n;i++){const d=Math.min(LEAD,speed*9)+gap*i;if(route&&along+d>route.total)break;out.push(route?pointAt(route,along+d):step(pos,heading,d))}
  return out;
}
export const areaOf=([lon,lat])=>[Math.round(lon/.003)*.003,Math.round(lat/.002)*.002];
/** load(origin) → Promise; idle() mówi, czy wolno teraz pobierać. */
export function createPrefetcher({load,idle=()=>true,gapMs=6000,now=Date.now}){
  const done=new Map();let busy=false,next=0;
  return {
    done,
    async tick(state){
      if(busy||now()<next||!idle())return null;
      for(const p of targets(state)){
        const o=areaOf(p),k=o.map(v=>v.toFixed(3)).join('/');if(done.has(k))continue;
        busy=true;done.set(k,true);if(done.size>200)done.delete(done.keys().next().value);
        try{const fresh=await load(o);next=now()+(fresh?state.speed>22?gapMs/4:gapMs:200)} // z cache można od razu dalej
        catch(e){done.delete(k);next=now()+gapMs*4}
        busy=false;return k;
      }
      return null;
    }
  };
}
