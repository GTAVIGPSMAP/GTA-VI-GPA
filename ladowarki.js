// Ładowarki samochodów (scripts/ladowarki.py): rodzaje, sieci, szukanie i modele. Dane i pobieranie jak przy automatach paczkowych.
import {normalize} from './lib/brands/registry.js';
/** Nazwa, znaczek i barwy urządzenia: korpus, pas. Nieznane barwy zostają neutralne. */
const N=(name,short,body='#eceded',band=null,fg='#ffffff')=>({name,short,body,band,fg});
export const SIECI_EV={
  tesla:N('Tesla Supercharger','T','#f4f4f3','#e31937'),ionity:N('IONITY','IO','#2b2d38','#ffffff','#1b1d26'),greenway:N('GreenWay','GW','#f1f2f1','#3aaa35'),orlen:N('ORLEN Charge','Or','#eceded','#e30613'),powerdot:N('Powerdot','PD'),ekoen:N('Ekoen','Ek'),evplus:N('EV+','EV+'),goeauto:N('GO+EAuto','GO'),
  shell:N('Shell Recharge','Sh','#f4f4f2','#fbce07','#dd1d21'),bp:N('bp pulse','bp','#f1f2f1','#007a33'),elocity:N('Elocity','El'),tauron:N('Tauron','Ta','#eceded','#d6006e'),pge:N('PGE','PGE'),enea:N('Enea','En'),eon:N('E.ON','E','#eceded','#e3000f'),polenergia:N('Polenergia','Po'),lidl:N('Lidl','L','#eceded','#0050aa'),kaufland:N('Kaufland','K','#eceded','#e10915'),noxo:N('Noxo','No'),eleport:N('Eleport','Ep'),zepto:N('Zepto','Z'),inna:N('Ładowarka','⚡')
};
/** Rodzaje: kolor punktu na mapie i nazwa. Moc jest najważniejsza, a Tesla ma swój kolor, bo część stacji przyjmuje tylko jej auta. */
export const RODZAJE={ac:{name:'Zwykła (AC)',color:'#1f8a5b'},dc:{name:'Szybka (DC)',color:'#e07a10'},hpc:{name:'Bardzo szybka (DC)',color:'#7a2bd0'},tesla:{name:'Tesla Supercharger',color:'#e31937'},inna:{name:'Moc nieznana',color:'#5b6b73'}};
export const rodzaj=o=>o.s==='tesla'&&(o.dc||!o.kw)?'tesla':o.kw>=150?'hpc':o.dc||o.kw>43?'dc':o.kw||o.c?.length?'ac':'inna';
const ZL={ccs:'CCS',chademo:'CHAdeMO',type2:'Typ 2',tesla:'złącze Tesli'},zl=v=>v.toFixed(2).replace('.',',');
export const evOf=id=>{const m=/^prad:(\w+):(\w+)$/.exec(id||'');return m?{name:SIECI_EV[m[1]].name,bg:RODZAJE[m[2]].color,fg:'#ffffff',short:SIECI_EV[m[1]].short}:null};
export function toCharger([,lon,lat,o]){
  const s=SIECI_EV[o.s]||SIECI_EV.inna,k=rodzaj(o),net=o.s==='inna'||!SIECI_EV[o.s]?o.f||'':s.name,name=(o.s==='tesla'?net:net?'Ładowarka '+net:'Ładowarka')+(o.kw?' '+o.kw+' kW':'');
  const n=o.n||1,places=n+' '+(n===1?'stanowisko':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'stanowiska':'stanowisk');
  return {id:`prad/${lon}/${lat}/${o.s}`,name,category:'ev_charger',brandId:`prad:${SIECI_EV[o.s]?o.s:'inna'}:${k}`,position:[lon,lat],openingHours:o.g||'',where:[o.a,o.m].filter(Boolean).join(', '),by:o.p||'',power:o.kw||0,fast:/^(dc|hpc|tesla)$/.test(k),charger:true,kindName:RODZAJE[k].name,
    more:[(o.c||[]).map(x=>ZL[x]).filter(Boolean).join(', '),places,o.zl?(o.zl[0]===o.zl[1]?'':'od ')+zl(o.zl[0])+' zł/kWh':o.free?'bezpłatna':'',o.kl?'dla klientów':'',o.s==='tesla'?'inne auta: sprawdź w aplikacji Tesli':''].filter(Boolean).join(' · ')};
}
const NET=[['tesla',/^(tesla|tesli|supercharger\w*)$/],['ionity',/^ionity$/],['greenway',/^greenway$/],['powerdot',/^powerdot$/],['ekoen',/^ekoen\w*$/],['orlen',/^orlen$/],['shell',/^shell$/],['bp',/^bp$/],['elocity',/^elocity$/],['tauron',/^tauron$/],['pge',/^pge$/],['enea',/^enea$/],['eon',/^eon$/],['polenergia',/^polenergia$/],['lidl',/^lidl$/],['kaufland',/^kaufland$/],['noxo',/^noxo$/],['eleport',/^eleport$/],['zepto',/^zepto$/]];
/** „ładowarka”, „szybka ładowarka Gliwice”, „greenway”, „supercharger”. Lidl, Orlen czy Shell tylko razem ze słowem o ładowaniu. */
export function chargerQuery(q){
  const w=normalize(q).split(' ').filter(Boolean),key=w.some(x=>/^(ladowar\w*|ladowani\w*|supercharger\w*|charger\w*|recharge|ccs|chademo|elektryk\w*)$/.test(x)),net=NET.find(([,r])=>w.some(x=>r.test(x)))?.[0]||null;
  if(!key&&!/^(tesla|ionity|greenway|powerdot|ekoen|elocity|noxo|eleport)$/.test(net||''))return null;
  const fast=w.some(x=>/^(szybk\w*|dc|ccs|chademo|recharge)$/.test(x)),rest=w.filter(x=>!NET.some(([,r])=>r.test(x))&&!/^(ladowar\w*|ladowani\w*|stacja|stacje|punkt\w*|supercharger\w*|charger\w*|recharge|charge|pulse|szybk\w*|bardzo|najszybs\w*|zwykl\w*|dc|ac|ccs|chademo|elektryk\w*|samochod\w*|aut|auta|do|dla|ev|w|we|na|przy|ul|ulica|kolo|obok|najblizsz\w*)$/.test(x));
  return {net,ref:'',rest:rest.join(' '),sure:key,word:true,test:fast?r=>/^(dc|hpc|tesla)$/.test(rodzaj(r[3])):null};
}
export const chargerResult=r=>{const p=toCharger(r);return {name:p.name,ll:p.position,where:[p.by&&'przy: '+p.by,p.where].filter(Boolean).join(', '),kind:p.kindName,category:'ev_charger',brandId:p.brandId,poi:true,full:true}};
/** Dla planu ładowania (energy.js), który czyta tagi OpenStreetMap. */
export const asElement=([,lon,lat,o],i)=>{const t={amenity:'charging_station',name:toCharger([0,lon,lat,o]).name.replace(/ \d+ kW$/,''),capacity:String(o.n||1)};if(o.dc)t['socket:type2_combo']='1';else t['socket:type2']='1';if(o.kw)t[(o.dc?'socket:type2_combo':'socket:type2')+':output']=o.kw+' kW';if(o.free)t.fee='no';return {type:'node',id:'l'+i,lon,lat,tags:t}};
/** Ustawienie urządzeń: [{c,u}]; u = przód. Stacja w mapie to zwykle jeden punkt, więc rząd wzdłuż ulicy jest typowy. ok(c): miejsce wolne */
export function placeChargers(c,o,{street=[0,1],spots=[],ok=()=>true}){
  const k=rodzaj(o),n=o.n||1;if(spots.length>1)return spots.filter(ok).slice(0,16).map(p=>({c:p,u:street}));
  const units=k==='tesla'?Math.min(12,n):k==='ac'||k==='inna'?Math.min(4,Math.ceil(n/2)):Math.min(6,Math.ceil(n/2)),gap=k==='tesla'?2.8:k==='ac'?3:5.2,v=[-street[1],street[0]],out=[];
  for(let i=0;out.length<units&&i<units+4;i++){const s=(i%2?1:-1)*Math.ceil(i/2)*gap,p=[c[0]+v[0]*s,c[1]+v[1]*s];if(ok(p))out.push({c:p,u:street})}return out;
}
/** Model: niski słupek AC, szafa DC z ekranem i kablami albo smukły słup Tesli. box jak w paczkomaty.js, limb: kabel */
export function drawCharger({c,u},o,box,limb,sign){
  const s=SIECI_EV[o.s]||SIECI_EV.inna,k=rodzaj(o),v=[-u[1],u[0]],P=(f,a)=>[c[0]+u[0]*f+v[0]*a,c[1]+u[1]*f+v[1]*a],band=s.band||RODZAJE[k].color,cable=(a,y)=>{const A=P(.16,a),B=P(.34,a*1.5),C=P(.2,a*.7);limb([A[0],y,A[1]],[B[0],.35,B[1]],.025,.025,'#17191b',5);limb([B[0],.35,B[1]],[C[0],y-.35,C[1]],.025,.025,'#17191b',5)};
  if(k==='tesla'){box(c,u,.5,.9,0,.08,'#b9babb');for(const a of [-.27,.27])box(P(0,a),u,.24,.13,.08,1.85,s.body);box(P(0,0),u,.24,.67,1.75,1.95,s.body);box(P(0,0),u,.2,.41,.08,.32,s.body);box(P(.02,0),u,.06,.4,.34,1.72,'#c8141e');cable(.2,1.2);return}
  if(k==='ac'||k==='inna'){box(c,u,.45,.45,0,.06,'#a9aaab');box(c,u,.24,.34,.06,1.45,s.body);box(P(.005,0),u,.245,.35,1.2,1.34,band);box(P(.125,0),u,.01,.2,1.02,1.16,'#12181c');for(const a of [-.18,.18])box(P(0,a),u,.1,.03,.78,.9,'#1d2023');return}
  const H=k==='hpc'?2.25:1.95;box(c,u,.95,1,0,.12,'#a9aaab');box(c,u,.62,.72,.12,H,s.body);box(c,u,.64,.74,H-.22,H-.04,band);box(P(.315,0),u,.012,.42,H-.75,H-.38,'#10161a');box(P(.32,0),u,.012,.16,H-.98,H-.86,'#3a4045');for(const a of [-.37,.37])box(P(.05,a),u,.16,.05,.95,1.2,'#1d2023');cable(.38,1.35);cable(-.38,1.35);
  for(const a of [-.85,.85])box(P(.45,a),u,.11,.11,0,.9,'#e0b400'); // słupki ochronne
  if(s!==SIECI_EV.inna)sign?.(P(.33,0),H-.13,u,.66,.15,s.name,band,s.fg);
}
