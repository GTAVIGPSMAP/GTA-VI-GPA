// Napęd auta: paliwo i koszt przejazdu albo bateria i planowanie ładowania. Szacunki z danych, które podał kierowca. Czysta logika.
import {project} from './lib/geo.js';
export const FUELS={pb95:'Benzyna 95',pb98:'Benzyna 98',on:'Diesel',lpg:'LPG',ev:'Elektryczny'};
export const EV_FIELDS=[['battery','Pojemność baterii','kWh',10,250],['now','Naładowanie teraz','%',1,100],['use','Zużycie','kWh/100 km',8,60],['reserve','Zapas na koniec','%',5,40],['power','Najszybsze ładowanie','kW',3,400]];
const DEF={battery:58,now:80,use:18,reserve:15,power:100},num=v=>parseFloat(String(v??'').replace(',','.'));
export function cleanDrive(d){
  const o={fuel:FUELS[d?.fuel]?d.fuel:'pb95'};for(const [k,,,lo,hi] of EV_FIELDS){const v=num(d?.[k]);o[k]=Number.isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v*10)/10)):DEF[k]}return o;
}
/** Opór powietrza rośnie z prędkością; podane zużycie traktujemy jako jazdę ok. 90 km/h. Mróz zabiera ok. 15%. */
export const factor=(kmh,temp=15)=>(.55+.45*(Math.max(20,kmh)/90)**2)*(temp<3?1.15:1);
/** Zużycie narastająco po krokach trasy: [{at, kwh}] */
export function usage(steps,total,d,temp){
  let at=0,kwh=0;const out=[{at:0,kwh:0}];
  for(const s of steps){if(!(s.distance>0))continue;kwh+=s.distance/1000*d.use/100*factor(s.distance/(s.duration||1)*3.6,temp);at+=s.distance;out.push({at,kwh})}
  const k=at?total/at:1;return out.map(x=>({at:x.at*k,kwh:x.kwh*k}));
}
export function kwhAt(u,at){let i=1;while(i<u.length-1&&u[i].at<at)i++;const a=u[i-1],b=u[i]||a,t=b.at>a.at?Math.min(1,Math.max(0,(at-a.at)/(b.at-a.at))):0;return a.kwh+(b.kwh-a.kwh)*t}
const kw=v=>{const n=Math.max(0,...String(v||'').split(/[;,]/).map(x=>num(x)*(/\d\s*w\b/i.test(x)&&!/kw/i.test(x)?.001:1)).filter(Number.isFinite));return n>0&&n<1000?n:0};
/** Ładowarki dla aut z OpenStreetMap: moc tylko wneonav, gdy ktoś ją wpisał. */
export function chargersFrom(elements,coords,cum,off=1500){
  const out=[];
  for(const e of elements||[]){
    const t=e.tags||{};if(t.amenity!=='charging_station'||/^(no|private)$/.test(t.access||'')||t.motorcar==='no'||t.bicycle==='yes'&&t.motorcar!=='yes'||!t.motorcar&&/bosch|shimano|xlr|schuko/.test(Object.keys(t).join())&&!/type2|chademo/.test(Object.keys(t).join()))continue;
    const ll=e.lon!==undefined?[e.lon,e.lat]:e.geometry?.length?[e.geometry.reduce((a,p)=>a+p.lon,0)/e.geometry.length,e.geometry.reduce((a,p)=>a+p.lat,0)/e.geometry.length]:null;if(!ll)continue;
    const p=project(coords,cum,ll);if(p.off>off)continue;
    const dc=kw(t['socket:type2_combo:output'])||kw(t['socket:chademo:output']),ac=kw(t['socket:type2:output'])||kw(t['socket:type2_cable:output']),fast=!!(dc||t['socket:type2_combo']||t['socket:chademo']);
    out.push({id:e.type+'/'+e.id,name:t.name||t.brand||t.operator||'Ładowarka',ll,at:p.along,off:p.off,power:dc||ac||kw(t['charging_station:output'])||0,fast,places:parseInt(t.capacity,10)||null,fee:t.fee||null});
  }
  return out.sort((a,b)=>a.at-b.at);
}
/** Plan: {arrive: % na końcu, stops:[{...ładowarka, arrive, to, minutes}], ok}. Ładujemy do 80%, chyba że wystarczy mniej. */
/** start: {at, soc}, gdy część postojów jest już zaplanowana. */
export function planCharge(u,total,d,list,start={at:0,soc:d.now}){
  const cap=d.battery,min=d.reserve,pct=k=>k/cap*100;let {at,soc}=start;const stops=[];
  const end=from=>soc-pct(kwhAt(u,total)-kwhAt(u,from));
  for(let n=0;n<12;n++){
    if(end(at)>=min)return {arrive:Math.round(end(at)),stops,ok:true};
    const left=c=>soc-pct(kwhAt(u,c.at)-kwhAt(u,at)+c.off/1000*d.use/100),can=list.filter(c=>c.at>at+2000&&left(c)>=Math.min(min,10,Math.max(3,soc/2)));if(!can.length)break;
    const far=Math.max(...can.map(c=>c.at)),score=c=>(c.at-at)/(far-at||1)*3+(c.power>=100?3:c.power>=50?2.4:c.fast?1.6:c.power>=11?.6:0)-c.off/1500;
    const c=can.filter(c=>c.at-at>(far-at)*.35).reduce((a,b)=>score(b)>score(a)?b:a),arrive=left(c),need=min+pct(kwhAt(u,total)-kwhAt(u,c.at)+c.off/1000*d.use/100)+3,to=Math.min(100,Math.max(arrive+5,Math.min(80,need))),p=Math.min(c.power||0,d.power);
    stops.push({...c,arrive:Math.round(arrive),to:Math.ceil(to),minutes:p?Math.ceil((to-arrive)/100*cap/(p*.85)*60)+4:null});soc=to-pct(c.off/1000*d.use/100);at=c.at;
  }
  return {arrive:Math.round(end(at)),stops,ok:false};
}
export const chargerQuery=line=>`[out:json][timeout:25];nwr(around:1500,${line.map(p=>p[1].toFixed(4)+','+p[0].toFixed(4)).join(',')})[amenity=charging_station];out center 300;`;
/** Koszt paliwa po ustawowej cenie maksymalnej; null, gdy ceny nie znamy (LPG, brak danych). */
export const fuelCost=(litres,fuel,prices)=>prices?.[fuel]?litres*prices[fuel]:null;
export const zl=v=>v.toFixed(2).replace('.',',')+' zł';
/** Ceny z naszego serwera; stare niż 5 dni pomijamy. */
export function cleanPrices(j,now){const p={};for(const k of ['pb95','pb98','on'])if(j?.[k]>3&&j[k]<15)p[k]=j[k];return Object.keys(p).length&&now-j.since<7*864e5&&j.since<=now+864e5?{...p,since:j.since}:null}
