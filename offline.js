// Jazda bez zasięgu: trasa w toku przeżywa odświeżenie strony, dane wzdłuż trasy pobieramy na zapas, a zjazd z trasy nie kończy się błędem.
// Trasa Mapboxa zostaje tylko do końca przejazdu (sessionStorage tej karty), nie robimy z niej archiwum.
import {bearing} from './lib/geo.js';
const KEY='navRoute',TTL=6*36e5;
const same=(a,b)=>a&&b&&Math.abs(a[0]-b[0])<1e-5&&Math.abs(a[1]-b[1])<1e-5;
export function createTripStore(st=globalThis.sessionStorage,now=Date.now){
  return {
    save({raw,dest,mode,fixed}){try{st.setItem(KEY,JSON.stringify({v:1,t:now(),raw,dest,mode,fixed}));return true}catch(e){try{st.removeItem(KEY)}catch(x){}return false}},
    load(dest,mode){try{const s=JSON.parse(st.getItem(KEY));return s?.v===1&&now()-s.t<TTL&&s.mode===mode&&same(s.dest,dest)?s:null}catch(e){return null}},
    clear(){try{st.removeItem(KEY)}catch(e){}}
  };
}
export const isOffline=e=>globalThis.navigator?.onLine===false||e instanceof TypeError||/fetch|network|load failed|przekroczony czas/i.test(e?.message||'');
/** Punkty trasy co `gap` metrów na najbliższych `reach` metrach. */
export function along(coords,cum,from,reach,gap){
  const out=[];let next=from;
  for(let i=1;i<cum.length&&next<=from+reach;i++)while(cum[i]>=next&&next<=from+reach){const t=(next-cum[i-1])/(cum[i]-cum[i-1]||1);out.push([coords[i-1][0]+(coords[i][0]-coords[i-1][0])*t,coords[i-1][1]+(coords[i][1]-coords[i-1][1])*t]);next+=gap}
  return out;
}
/** „Trasa jest 300 m w lewo”: kierunek względem jazdy. */
export function backText(pos,heading,point,dist){
  const b=bearing(pos,point),d=((b-heading)%360+540)%360-180,a=Math.abs(d),side=a<35?'przed Tobą':a>145?'za Tobą':d<0?'w lewo':'w prawo',m=dist<950?Math.max(50,Math.round(dist/50)*50)+' metrów':(dist/1000).toFixed(1).replace('.',',')+' kilometra';
  return `Trasa jest ${m} ${side}`;
}
