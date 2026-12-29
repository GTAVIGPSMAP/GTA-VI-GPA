// Pamięć przejazdu: ślad i miejsce zaparkowania. Wszystko zostaje w telefonie.
const dist=(a,b)=>Math.hypot((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),b[1]-a[1])*111195;
export function createTrail(points=[],{min=15,max=1500}={}){
  return {points,add(p){const l=points.at(-1);if(l&&dist(l,p)<min)return false;if(l&&dist(l,p)>2000)points.length=0;points.push([+p[0].toFixed(5),+p[1].toFixed(5)]);if(points.length>max)points.splice(0,points.length-max);return true}};
}
/**
 * Safari nie mówi stronie o rozłączeniu Bluetooth, więc parkowanie poznajemy po ruchu:
 * auto jechało, a potem stoi 2 minuty (dłużej niż na światłach) albo kierowca odchodzi pieszo.
 */
export function createParkWatch({stillMs=120000}={}){
  let drove=0,since=0,spot=null,saved=false;
  return ({ll,v,acc,t})=>{
    if(v>6){drove=t;since=0;spot=null;saved=false;return null}
    if(!drove||saved||t-drove>900000)return null;
    if(v<1.2){if(!since){since=t;spot={ll,acc}}else if(acc<spot.acc&&t-since<60000)spot={ll,acc}}
    const walked=spot&&dist(spot.ll,ll)>25&&v<2.5;
    if(spot&&(t-since>stillMs||walked&&t-since>20000)&&spot.acc<60){saved=true;return {...spot,t}}
    return null;
  };
}
