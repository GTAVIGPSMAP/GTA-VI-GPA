// Praca kamery: w mieście bliżej i bardziej z góry, na trasie szerzej i spokojniej, przed manewrem lekkie zbliżenie. Czysta logika.
// Mapbox w używanej wersji nie pozwala bezpiecznie zmieniać kąta widzenia, więc wrażenie szerszego kadru daje odległość i pochylenie.
const mix=(a,b,t)=>a+(b-a)*t,ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
/** speed w m/s, toTurn w metrach → poprawki do kamery trybu jazdy. */
export function cameraTarget({speed,toTurn=Infinity,junction=0},C){
  const t=ease((speed*3.6-C.cityKmh)/(C.roadKmh-C.cityKmh)),near=(toTurn<140?ease(1-toTurn/140)*(1-t*.6):0)*(1-junction),J=C.junction||{zoom:0,pitch:0,ahead:0};
  return {zoom:mix(C.city.zoom,C.road.zoom,t)+C.turn.zoom*near+J.zoom*junction,pitch:mix(C.city.pitch,C.road.pitch,t)+C.turn.pitch*near+J.pitch*junction,ahead:mix(C.city.ahead,C.road.ahead,t)+J.ahead*junction};
}
/** Sprężyna krytycznie tłumiona: rusza i zatrzymuje się bez szarpnięcia, niezależnie od liczby klatek. */
export function createSpring(value=0,rate=3){let v=0;return {get value(){return value},set(x){value=x;v=0},step(target,dt){const n=Math.max(1,Math.ceil(dt/.02)),h=dt/n;for(let i=0;i<n;i++){v+=(rate*rate*(target-value)-2*rate*v)*h;value+=v*h}if(Math.abs(target-value)<1e-4&&Math.abs(v)<1e-3){value=target;v=0}return value}}}
/** Powrót do auta z dowolnego miejsca mapy: przejście z zapamiętanego kadru do docelowego. */
export function blendView(from,to,t){
  const k=ease(t),turn=((to.bearing-from.bearing)%360+540)%360-180;
  return {center:[mix(from.center[0],to.center[0],k),mix(from.center[1],to.center[1],k)],zoom:mix(from.zoom,to.zoom,k),pitch:mix(from.pitch,to.pitch,k),bearing:from.bearing+turn*k};
}
/**
 * Najdalej ile metrów przed auto może patrzeć kamera, żeby auto nie zjechało poniżej low (część wysokości ekranu).
 * centre: gdzie na ekranie (0–1) leży środek kadru. Kąt widzenia Mapboxa: tg połowy = 1/3, więc kamera stoi 1,5 wysokości ekranu od środka.
 */
export function aheadLimit({zoom,pitch,height,lat,centre,low=.82}){
  const D=height*1.5,p=pitch*Math.PI/180,Y=Math.max(0,low-centre)*height,px=Y*D/(D*Math.cos(p)+Y*Math.sin(p));
  return px*40075016.686*Math.cos(lat*Math.PI/180)/(512*2**zoom);
}
