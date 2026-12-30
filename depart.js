// Kiedy wyjechać: czas przejazdu dla kolejnych godzin wyjazdu (Mapbox depart_at, ruch historyczny i bieżący). Czysta logika.
const MIN=6e4;
/** Godziny do sprawdzenia: teraz, potem równe kwadranse/półgodziny. */
export function slots(now,gaps=[30,60,90,120,180,240]){const step=30*MIN;return [now,...gaps.map(g=>Math.round((now+g*MIN)/step)*step)].filter((t,i,l)=>!i||t>now+10*MIN&&t!==l[i-1])}
export const isoOf=t=>new Date(t).toISOString().slice(0,19)+'Z';
/** Kiedy wyjechać, żeby być na czas: czas jazdy zależy od godziny wyjazdu, więc zbliżamy się krokami. ask(t) → sekundy */
export async function leaveFor(arrive,ask,{now=Date.now(),spare=5,steps=3}={}){
  let dur=await ask(Math.max(now+MIN,arrive-60*MIN)),leave=arrive-dur*1000-spare*MIN;
  for(let i=1;i<steps;i++){const d=await ask(Math.max(now+MIN,leave)),next=arrive-d*1000-spare*MIN;dur=d;if(Math.abs(next-leave)<2*MIN){leave=next;break}leave=next}
  leave=Math.floor(leave/MIN)*MIN;return {leave,dur,late:leave<now};
}
/** Wiersze do pokazania; best = najkrótszy przejazd, gdy różnica jest odczuwalna. */
export function plan(list){
  const ok=list.filter(x=>x.dur>0),min=Math.min(...ok.map(x=>x.dur)),max=Math.max(...ok.map(x=>x.dur));
  return ok.map(x=>({...x,arrive:x.t+x.dur*1000,best:max-min>=180&&x.dur===min,extra:Math.round((x.dur-min)/60)}));
}
/** Najbliższe wystąpienie godziny „HH:MM”. */
export function nextClock(text,now){const m=/^(\d{1,2}):(\d{2})$/.exec(text||'');if(!m)return null;const d=new Date(now);d.setHours(+m[1],+m[2],0,0);if(+d<now+10*MIN)d.setDate(d.getDate()+1);return +d}
