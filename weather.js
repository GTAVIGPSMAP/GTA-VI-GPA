// Pogoda z MET Norway (CC BY 4.0): zachmurzenie, deszcz, mgła. Zmienia światło, połysk jezdni i lakieru. Czysta logika.
export const weatherUrl=(base,[lon,lat])=>`${base}?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`; // ok. 1 km, bez dokładnej pozycji
export function parseWeather(j,now=Date.now()){
  const list=j?.properties?.timeseries||[],row=list.filter(r=>Date.parse(r.time)<=now+18e5).at(-1)||list[0];if(!row)return null;
  const d=row.data?.instant?.details||{},n=row.data?.next_1_hours||{},rain=+n.details?.precipitation_amount||0,sym=n.summary?.symbol_code||'';
  return {cloud:Math.max(0,Math.min(1,(d.cloud_area_fraction??35)/100)),wet:Math.min(1,rain>0?.45+rain*.25:0),fog:Math.max(/fog/.test(sym)?1:0,Math.min(1,(d.fog_area_fraction||0)/100)),snow:/snow|sleet/.test(sym),temp:d.air_temperature??null,wind:d.wind_speed??null};
}
/** Ostrzeżenie dla kierowcy z samej prognozy; to nie jest pomiar stanu jezdni. */
export function roadNote(w){
  if(!w)return '';
  if(w.temp!==null&&w.temp<=1.5&&(w.wet>0||w.snow))return 'Możliwa śliska jezdnia: opady przy '+Math.round(w.temp)+'°C';
  if(w.temp!==null&&w.temp<=0&&w.fog>.5)return 'Możliwa gołoledź: mgła i mróz';
  if(w.fog>.7)return 'Gęsta mgła';
  if(w.wind>=14)return 'Silny wiatr, ok. '+Math.round(w.wind*3.6)+' km/h';
  return w.wet>=.95?'Mocne opady, mokra jezdnia':'';
}
const hex=c=>typeof c==='number'?[c>>16&255,c>>8&255,c&255]:[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
export function blend(a,b,t){const x=hex(a),y=hex(b),v=x.map((p,i)=>Math.round(p+(y[i]-p)*t));return typeof a==='number'?v[0]<<16|v[1]<<8|v[2]:'#'+v.map(p=>p.toString(16).padStart(2,'0')).join('')}
/** Preset światła po uwzględnieniu pogody; bez pogody zwraca go bez zmian. */
export function weathered(l,w){
  if(!w||l.name==='tunnel')return {...l,weather:null};
  const grey=l.name==='night'?'#1a1d26':l.name==='golden'?'#a99f9b':'#b9c0c7',k=Math.max(0,(w.cloud-.55)/.45),dull=Math.min(1,k*.7+w.wet*.25+w.fog*.6),near=1-.35*w.wet-.6*w.fog;
  return {...l,weather:w,sunI:l.sunI*(1-.72*dull),hemiI:l.hemiI*(1+.08*dull),wallSun:blend(l.wallSun,l.wall,.8*dull),
    haze:[l.haze[0]*near,l.haze[1]*Math.max(.45,near),Math.min(.97,l.haze[2]+.14*dull)],sheen:[l.sheen[0],l.sheen[1],l.sheen[2],l.sheen[3]+.3*w.wet],
    fog:{...l.fog,color:blend(l.fog.color,grey,.75*dull),'high-color':blend(l.fog['high-color'],grey,.7*dull),'space-color':blend(l.fog['space-color'],grey,.6*dull)}};
}
