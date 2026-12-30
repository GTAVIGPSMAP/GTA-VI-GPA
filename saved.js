// Dom, Praca i ostatnie cele: tylko w tym telefonie.
export const SLOTS={home:'Dom',work:'Praca'};
const near=(a,b)=>Math.abs(a[0]-b[0])<4e-4&&Math.abs(a[1]-b[1])<3e-4;
export const addRecent=(list,{name,ll},max=6)=>[{name,ll},...(list||[]).filter(r=>!near(r.ll,ll))].slice(0,max);
/** Co pokazać przy pustym polu szukania. */
export const quickPlaces=(slots,recent)=>[...Object.entries(SLOTS).map(([id,name])=>({slot:id,name,ll:slots?.[id]?.ll||null,where:slots?.[id]?.name||'Dotknij, aby ustawić'})),...(recent||[]).filter(r=>!Object.values(slots||{}).some(s=>s&&near(s.ll,r.ll))).map(r=>({name:r.name,ll:r.ll,where:'Ostatnio'}))];
/** Tekst do wysłania rodzinie: cel i godzina, bez śledzenia pozycji. */
export const etaText=({name,arrive,left})=>`Jadę do: ${name}. Będę ok. ${arrive}${left?` (zostało ${left})`:''}.`;
/** Karta po jeździe. */
export function summaryText({distanceM,durationS,avgKmh,trafficStopS,alerts}){
  const min=s=>s<3600?Math.max(1,Math.round(s/60))+' min':Math.floor(s/3600)+' h '+Math.round(s%3600/60)+' min';
  return [`${(distanceM/1000).toFixed(1).replace('.',',')} km`,min(durationS),`średnio ${Math.round(avgKmh)} km/h`,trafficStopS>=60?`postój w korkach ${min(trafficStopS)}`:'',alerts?`ostrzeżenia: ${alerts}`:''].filter(Boolean).join(' · ');
}
