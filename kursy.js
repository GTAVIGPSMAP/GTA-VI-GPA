// Ruch pojazdu komunikacji między odczytami GPS: płynny, z postojem na przystanku. Czysta logika, bez mapy i three.js.
// Odczyty przychodzą co 10–16 s, więc obraz jest o ok. 24 s do tyłu: wtedy zawsze znamy dwa sąsiednie odczyty i niczego nie zgadujemy na przód.
export const DELAY=24;
/** Dokłada odczyt {t,d} (sekundy, metry trasy). Cofnięcie GPS o kilkadziesiąt metrów to błąd odczytu, większe zaczyna historię od nowa. */
export function addSample(S,t,d){
  const a=S.at(-1);if(a){if(t<=a.t)return S;if(d<a.d-150||d>a.d+1500||t-a.t>150)return [{t,d}];if(d<a.d+5)d=a.d}
  return [...S.slice(-7),{t,d}];
}
/** Punkty (czas, droga) z postojami. halts: miejsca zatrzymania środka pojazdu, rosnąco. */
export function plan(S,halts=[]){
  const K=[],add=(t,d,halt)=>{const a=K.at(-1);if(a&&t-a.t<.05)return;K.push({t,d:a?Math.max(a.d,d):d,halt})};
  // stoi przy przystanku: dosuwamy do właściwego miejsca
  const near=(d,r0=40,r1=24)=>halts.find(h=>d>h-r0&&d<h+r1),P=S.map((s,i)=>{const still=i&&s.d===S[i-1].d||S[i+1]&&S[i+1].d===s.d,h=still?near(s.d):undefined;return {t:s.t,d:h??s.d,halt:h!==undefined}});
  for(let i=1;i<P.length;i++)if(P[i].d<P[i-1].d)P[i].d=P[i-1].d;
  P.forEach((b,i)=>{
    const a=P[i-1];if(!a){add(b.t,b.d,b.halt);return}
    const L=b.d-a.d,T=b.t-a.t,h=halts.find(q=>q>a.d+2&&q<b.d-2);
    if(h!==undefined&&L>8){ // minął przystanek wolniej, niż jedzie autobus: reszta czasu to postój
      const v=Math.max(8.5,Math.min(13,L/T*1.5)),extra=T-L/v-3;
      if(extra>=3.5){const t1=a.t+(h-a.d)/v+1.5;add(t1,h,true);add(t1+extra,h,true)}
    }
    add(b.t,b.d,b.halt);
  });
  // prędkości w punktach: krzywa gładka i nigdy nie jedzie do tyłu
  for(let i=0;i<K.length;i++){const a=K[i-1],k=K[i],b=K[i+1];if(!a||!b){k.v=0;if(!a&&b)k.v=(b.d-k.d)/(b.t-k.t);if(a&&!b)k.v=(k.d-a.d)/(k.t-a.t);if(k.halt)k.v=0;continue}
    const p=(k.d-a.d)/(k.t-a.t),q=(b.d-k.d)/(b.t-k.t);k.v=p>0&&q>0&&!k.halt?2*p*q/(p+q):0}
  return K;
}
/** Miejsce i prędkość w chwili t. Za ostatnim odczytem pojazd łagodnie hamuje, zamiast stanąć w miejscu. */
export function posAt(K,t){
  if(!K.length)return null;if(t<=K[0].t)return {d:K[0].d,v:0,halt:!!K[0].halt};
  const e=K.at(-1);if(t>=e.t){const x=Math.min(5,t-e.t);return {d:e.d+e.v*(x-x*x/10),v:e.v*(1-x/5),halt:!!e.halt||e.v===0,end:x>=5}}
  let i=1;while(K[i].t<t)i++;const a=K[i-1],b=K[i],T=b.t-a.t,L=b.d-a.d,s=(t-a.t)/T,va=Math.min(a.v,L/T*3),vb=Math.min(b.v,L/T*3);
  const d=a.d+L*s*s*(3-2*s)+T*(va*s*(1-s)*(1-s)-vb*s*s*(1-s)),v=(6*L*s*(1-s)/T)+va*(1-4*s+3*s*s)+vb*(3*s*s-2*s);
  return {d,v,halt:!!(a.halt&&b.halt&&L===0)};
}
/** Przejazd między przystankami według rozkładu: rusza, jedzie równo, hamuje i przez chwilę stoi. f: 0–1 czasu, T: sekundy odcinka. */
export function legShare(f,T){
  const stand=Math.min(14,T*.28)/T,x=Math.max(0,Math.min(1,(f*1-stand)/(1-stand))),a=Math.min(.3,7/(T*(1-stand))),top=1/(1-a);
  return x<a?top*x*x/(2*a):x>1-a?1-top*(1-x)*(1-x)/(2*a):top*(x-a/2);
}
/** Zatoka w układzie przystanku: x = metry wzdłuż jazdy od słupka. Wynik 0–1: część pełnej głębokości. */
export const BAY={in0:-46,in1:-26,out0:4,out1:18,depth:3};
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
export const bayShare=x=>x<BAY.in1?ease((x-BAY.in0)/(BAY.in1-BAY.in0)):x<=BAY.out0?1:1-ease((x-BAY.out0)/(BAY.out1-BAY.out0));
