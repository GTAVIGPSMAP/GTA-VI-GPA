// Dla ciężarówek: ustawowe zakazy ruchu (powyżej 12 t) i czas jazdy do obowiązkowej przerwy. Czysta logika, czas lokalny telefonu.
// Podstawa: rozporządzenie z 31 lipca 2007 r. w sprawie okresowych ograniczeń ruchu; rozporządzenie (WE) 561/2006, art. 6 i 7.
const H=36e5,MIN=6e4,day=(y,m,d,h=0)=>new Date(y,m-1,d,h);
export function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=b>>2,e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;return [Math.floor(n/31),n%31+1]}
/** Wakacje: od pierwszego piątku po 20 czerwca do ostatniej niedzieli przed początkiem szkoły. */
export function summer(y){
  const from=day(y,6,21);while(from.getDay()!==5)from.setDate(from.getDate()+1);
  const school=day(y,9,1);if(school.getDay()===5)school.setDate(4);else if(school.getDay()===6)school.setDate(3);else if(school.getDay()===0)school.setDate(2);
  const to=new Date(school);do to.setDate(to.getDate()-1);while(to.getDay()!==0);
  return [from,to];
}
const cache=new Map();
/** Wszystkie okna zakazu w roku: [{from,to,name}] w milisekundach, po kolei. */
export function banWindows(y){
  if(cache.has(y))return cache.get(y);
  const [em,ed]=easter(y),out=[],at=(m,d,a,b,name)=>out.push({from:+day(y,m,d,a),to:+day(y,m,d,b),name}),rel=n=>{const q=day(y,em,ed+n);return [q.getMonth()+1,q.getDate()]};
  const feast=([m,d],name,eve)=>{at(m,d,8,22,name);if(eve)at(m,d-1,18,22,'dzień przed: '+name)}; // wieczorny zakaz przed świętem nie dotyczy Nowego Roku i Bożego Narodzenia
  feast([1,1],'Nowy Rok');feast(rel(0),'Wielkanoc',true);feast(rel(1),'Poniedziałek Wielkanocny');feast([5,1],'1 Maja',true);feast([5,3],'3 Maja',true);feast(rel(49),'Zielone Świątki',true);feast(rel(60),'Boże Ciało',true);
  feast([8,15],'15 sierpnia',true);feast([11,1],'Wszystkich Świętych',true);feast([11,11],'11 Listopada',true);feast([12,25],'Boże Narodzenie');feast([12,26],'Boże Narodzenie');
  const [a,b]=summer(y);
  for(const d=new Date(a);d<=b;d.setDate(d.getDate()+1)){const w=d.getDay(),m=d.getMonth()+1,k=d.getDate();if(w===5)at(m,k,18,22,'wakacyjny piątek');else if(w===6)at(m,k,8,14,'wakacyjna sobota');else if(w===0&&!(m===8&&k===15))at(m,k,8,22,'wakacyjna niedziela')}
  out.sort((p,q)=>p.from-q.from);cache.set(y,out);return out;
}
export const banned=t=>!!t&&t.rating>12; // liczy się masa dopuszczalna, 12 t równo jest jeszcze dozwolone
/** Pierwszy zakaz, który zahacza o przejazd od start do end. */
export function banDuring(start,end){const y=new Date(start).getFullYear();return [...banWindows(y),...(new Date(end).getFullYear()!==y?banWindows(y+1):[])].find(w=>w.to>start&&w.from<end)||null}
export function nextBan(now,within=72*H){return banDuring(now,now+within)}
const hm=t=>new Date(t).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
export const banText=w=>`${new Date(w.from).toLocaleDateString('pl-PL',{weekday:'long',day:'numeric',month:'long'})}, ${hm(w.from)}–${hm(w.to)} (${w.name})`;

/* ---------- czas jazdy i przerwa ---------- */
export const RULES={drive:270,rest:45,first:15,second:30,day:540,night:660}; // minuty
/**
 * Licznik prowadzenia. sample({t, v, ll}) po każdym odczycie GPS; stan da się zapisać i wczytać.
 * Przerwa 45 min albo dzielona: najpierw co najmniej 15, potem co najmniej 30. Doba zeruje się po 11 h postoju.
 */
export function createDuty(saved,dist){
  let s={drive:0,day:0,rest:0,split:false,t:0,ll:null,...(saved&&typeof saved==='object'?saved:{})};
  const settle=()=>{ // koniec postoju: co dała ta przerwa
    if(s.rest>=RULES.night){s.day=0}
    if(s.rest>=RULES.rest||s.split&&s.rest>=RULES.second){s.drive=0;s.split=false}
    else if(s.rest>=RULES.first)s.split=true;
    s.rest=0;
  };
  return {
    sample({t,v,ll}){
      if(!s.t||t<s.t){s.t=t;s.ll=ll;return}
      const min=(t-s.t)/MIN,gap=min>3;
      // przerwa w odczytach: w tym samym miejscu to postój, w innym ostrożnie liczymy ją jako jazdę
      const moving=gap?dist(s.ll,ll)>400:v>1.4;
      if(moving){if(s.rest)settle();const m=gap?Math.min(min,dist(s.ll,ll)/1000/60*60):min;s.drive+=m;s.day+=m}else s.rest+=min;
      s.t=t;s.ll=ll;
    },
    get state(){return {...s,drive:+s.drive.toFixed(2),day:+s.day.toFixed(2),rest:+s.rest.toFixed(2)}},
    /** left: minuty do przerwy, need: ile musi trwać, resting: ile już stoisz, dayLeft: do 9 h na dobę */
    status(){
      const need=s.split?RULES.second:RULES.rest,done=s.rest>=need,drive=done?0:s.drive,left=Math.max(0,RULES.drive-drive),dayLeft=Math.max(0,RULES.day-(s.rest>=RULES.night?0:s.day));
      return {left,need,resting:s.rest,restLeft:Math.max(0,need-s.rest),dayLeft,due:Math.min(left,dayLeft)<=0,soon:Math.min(left,dayLeft)<=30};
    },
    reset(){s={drive:0,day:0,rest:0,split:false,t:0,ll:null}}
  };
}
export const span=m=>{m=Math.max(0,Math.round(m));return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')};
export function dutyText(d,moving){
  if(!moving&&d.resting>=1&&d.restLeft>0&&d.left<RULES.drive)return `Przerwa: ${span(d.resting)}, brakuje ${span(d.restLeft)}`;
  if(d.due)return d.left<=0?`Czas na przerwę ${d.need} min`:'Koniec dziennego czasu jazdy (9 h)';
  return d.dayLeft<d.left?`Dziś możesz jechać jeszcze ${span(d.dayLeft)}`:`Przerwa ${d.need} min za ${span(d.left)}`;
}
