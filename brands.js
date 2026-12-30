// Barwy sieci i firm: szyld, pas pod dachem i ściana. Nazwa jest zwykłym tekstem, bez logotypów i znaków graficznych.
// Wiersz: 'nazwa na szyldzie|tło|litery|pasek|ściana|inne zapisy'. Puste pole: pasek jak tło, ściana jasna.
// Sieć rozpoznajemy tylko w jej branży, żeby fryzjer „Agata” nie dostał barw sklepu meblowego, a odzieżowy „Dino” marketu.
const FOOD=/^(supermarket|convenience|grocery|department_store|wholesale|alcohol|kiosk|general|frozen_food|deli|butcher)$/,WEAR=/^(clothes|shoes|sports|outdoor|bag|fashion_accessories|boutique|jewelry|watches|underwear|leather|variety_store|general|department_store|baby_goods|toys)$/;
const G=[
[FOOD,`Dino|#d50f1e|#ffffff||#ece7dd|market dino
Biedronka|#ffed00|#e30613|#e30613|#f1ece2
Lidl|#0050aa|#fff000|#e60a14|#ece8e1
żabka|#006420|#ffffff|#8cc63f|#e8ebe6|żabka nano,freshmarket
Kaufland|#e10915|#ffffff||#efebe6
Aldi|#00205f|#ffffff|#2490d7|#e9e7e2
Netto|#ffe500|#111111|#111111|#eee9df
Carrefour Express|#1e8a3c|#ffffff||#eceae6
Carrefour|#ffffff|#004e9f|#e2001a|#eceae6|carrefour market
Auchan|#d6180b|#ffffff|#00833e|#ebeae6|moje auchan
E.Leclerc|#0066cc|#ffffff|#f07d00||leclerc
Intermarché|#e2001a|#ffffff|#111111
Stokrotka|#82b437|#ffffff|#ffdd00|#f0ece2|stokrotka express,stokrotka market
Lewiatan|#f08a00|#12346c|#1c5bb0|#eee8df
Groszek|#2f9a3c|#ffffff|#ffdd00||delikatesy groszek
abc|#ffdd00|#1e8a3c|#1e8a3c||sklep abc
Delikatesy Centrum|#c8102e|#ffffff|#2f8f3a
POLOmarket|#d6001c|#ffffff|#ffd200||polo market
Topaz|#d6001c|#ffffff|#2f8f3a
Społem|#c8102e|#ffffff|||pss społem,społem pss
SPAR|#00823c|#ffffff|#e2001a||eurospar
Selgros|#d6001c|#ffffff
Makro|#003b7e|#ffe500|#ffe500`],
[/^(chemist|cosmetics|perfumery|pharmacy|medical_supply|beauty|supermarket)$/,`Rossmann|#c3002d|#ffffff||#eee9e6
Hebe|#e5007e|#ffffff
Super-Pharm|#0b4ea2|#ffffff|#e2001a||super pharm
Dr. Max|#00833e|#ffffff|#e2001a||dr.max,apteka dr.max,apteka dr. max
Sephora|#000000|#ffffff
Inglot|#000000|#ffffff
Yves Rocher|#00532f|#ffffff`],
[/^(doityourself|hardware|furniture|houseware|garden_centre|interior_decoration|trade|bed|kitchen|building_materials|lighting|bathroom_furnishing)$/,`Castorama|#0078d7|#ffffff|#ffd200|#dfe2e4
Leroy Merlin|#78be20|#ffffff|#1a1a1a|#e2e4df
OBI|#ff7e21|#ffffff||#e6e2dc
Bricomarché|#d6001c|#ffffff|||bricomarche
PSB Mrówka|#e30613|#ffffff|#ffd200||mrówka
IKEA|#0058a3|#ffdb00||#0058a3
JYSK|#143c8a|#ffffff
Agata|#d6001c|#ffffff|||agata meble,salon agata
Black Red White|#1a1a1a|#ffffff|#d6001c||brw
Action|#0a4da2|#ffffff
Flying Tiger Copenhagen|#ffffff|#000000|||flying tiger`],
[/^(electronics|computer|mobile_phone|telecommunication|appliance|hifi|telecommunications)$/,`Media Expert|#ffde00|#111111|#111111||mediaexpert
MediaMarkt|#df0000|#ffffff|||media markt
RTV Euro AGD|#e2001a|#ffffff|#ffd200||euro rtv agd,rtv euro
x-kom|#1a1a1a|#ffffff|#45b549
Komputronik|#005ca9|#ffffff
Play|#5f2d91|#ffffff
Orange|#000000|#ff7900
T-Mobile|#e20074|#ffffff|||tmobile
Plus|#1c8a3c|#ffffff|#ffd200||plus gsm,plus salon`],
[WEAR,`Pepco|#0047bb|#ffffff
Action|#0a4da2|#ffffff
KiK|#e2001a|#ffffff
TEDi|#005aa9|#ffffff|#ffd200
Dealz|#5b2d8e|#ffffff|#ffd200
Flying Tiger Copenhagen|#ffffff|#000000|||flying tiger
Sinsay|#000000|#ffffff
CCC|#000000|#ffffff
Deichmann|#00824a|#ffffff
Decathlon|#3643ba|#ffffff||#dfe1e6
Martes Sport|#e2001a|#ffffff|#111111
4F|#000000|#ffffff
Smyk|#e2001a|#ffffff|#ffd200
H&M|#ffffff|#e50010|||h & m
TK Maxx|#c8102e|#ffffff
Levi's|#c8102e|#ffffff|||levis
New Balance|#cf0a2c|#ffffff
Adidas|#000000|#ffffff
Nike|#111111|#ffffff
Puma|#000000|#ffffff
Reserved|#000000|#ffffff
Cropp|#000000|#ffffff
House|#000000|#ffffff
Mohito|#000000|#ffffff
Zara|#000000|#ffffff
Bershka|#000000|#ffffff
Stradivarius|#000000|#ffffff
Pull&Bear|#000000|#ffffff
Massimo Dutti|#000000|#ffffff
Mango|#000000|#ffffff
Vistula|#000000|#ffffff
Wólczanka|#000000|#ffffff
Bytom|#000000|#ffffff
Calzedonia|#000000|#ffffff
Intimissimi|#000000|#ffffff
Apart|#000000|#ffffff
W.Kruk|#000000|#ffffff|||w. kruk
YES|#000000|#ffffff
Swiss|#000000|#ffffff
Pandora|#000000|#ffffff
Uniqlo|#ff0000|#ffffff`],
[/^(books|newsagent|stationery|toys|kiosk|lottery|travel_agency|pet|optician|hearing_aids|bookmaker)$/,`Empik|#000000|#ffffff
Smyk|#e2001a|#ffffff|#ffd200
Relay|#e2001a|#ffffff
TUI|#d40e14|#ffffff
Kakadu|#009640|#ffffff|#ffd200
Maxi Zoo|#009fe3|#ffffff
Fielmann|#00693e|#ffffff
Amplifon|#c5003e|#ffffff
Fortuna|#ffdb01|#111111|#111111`],
[/^(restaurant|fast_food|cafe|bar|ice_cream|food_court|coffee)$/,`McDonald's|#2f2a26|#fbc817|#fbc817|#6b6258|mcdonalds,mc donald's,mc donalds
KFC|#c8102e|#ffffff||#ece7e1
Burger King|#502314|#f5ebdc|#d62300|#cfc2ae
Subway|#008c15|#ffc20e|#ffc20e
Pizza Hut|#c8102e|#ffffff
Domino's|#006491|#ffffff|#e31837||domino's pizza,dominos
Starbucks|#006241|#ffffff
Costa Coffee|#6d1f37|#ffffff|||costa
Popeyes|#ff7d00|#ffffff
Green Caffè Nero|#1f2a24|#ffffff|||green caffe nero
IKEA|#0058a3|#ffdb00`],
[/^(fuel|convenience|car_wash)$/,`ORLEN|#d5141c|#ffffff||#f0eeea|pkn orlen,bliska
BP|#007a33|#ffffff|#ffe600|#eef0ec
Shell|#ffd500|#dd1d21|#dd1d21|#f1efe8
Circle K|#da291c|#ffffff|#f0801a
MOYA|#e2001a|#ffffff|#1d1d1b
MOL|#d5202a|#ffffff|#00994d
AMIC Energy|#c8102e|#ffffff|#ffb81c||amic
AVIA|#c8102e|#ffffff
Auchan|#d6180b|#ffffff|#00833e
Carrefour|#ffffff|#004e9f|#e2001a`],
[/^(bank|bureau_de_change)$/,`PKO Bank Polski|#0b2a5b|#ffffff|#d6001c||pko bp,pko
Bank Pekao|#d5141c|#ffffff|||pekao,pekao sa,bank pekao sa,bank pekao s.a.
Santander Consumer Bank|#ec0000|#ffffff
Erste|#2870ed|#ffffff|||erste bank,erste bank polska,santander,santander bank,santander bank polska
mBank|#1a1a1a|#ffffff|#d6001c
ING|#ff6200|#ffffff|||ing bank śląski,ing bank
Bank Millennium|#c0136f|#ffffff|||millennium bank,millennium
Alior Bank|#7a1532|#ffffff|#ffd200||alior
BNP Paribas|#00915a|#ffffff|||bnp paribas bank polska
Crédit Agricole|#007461|#ffffff|#e2001a||credit agricole
VeloBank|#00965e|#ffffff
Citi Handlowy|#003b70|#ffffff|#d9261c`],
[/^(post_office|parcel_locker|parcel|outpost)$/,`Poczta Polska|#c93426|#ffffff
InPost|#ffcd00|#111111|#111111
DHL|#ffcc00|#d40511|||dhl parcel,dhl express
DPD|#dc0032|#ffffff
UPS|#351c15|#ffb500
FedEx|#4d148c|#ffffff|#ff6600`],
[/^(insurance|government|yes|company)$/,`PZU|#003574|#ffffff
Allianz|#003781|#ffffff
Generali|#c21b17|#ffffff
Zakład Ubezpieczeń Społecznych|#007834|#ffffff|||zus`],
[/^(car|motorcycle)$/,`Toyota|#eb0a1e|#ffffff
Volkswagen|#151f5d|#ffffff
BMW|#0066b1|#ffffff
Audi|#000000|#ffffff
Mercedes-Benz|#000000|#ffffff|||mercedes
Ford|#00274e|#ffffff
Volvo|#003057|#ffffff
Hyundai|#002c5e|#ffffff
Kia|#05141f|#ffffff
Dacia|#646b52|#ffffff
Nissan|#c3002f|#ffffff
Honda|#e40521|#ffffff
Suzuki|#e30613|#ffffff
Mazda|#101010|#ffffff
Peugeot|#000000|#ffffff
Tesla|#cc0000|#ffffff
Seat|#33302e|#ffffff
Opel|#f7ff14|#111111
Renault|#ffcc33|#111111`],
[/^hotel$/,`Hilton|#1e4380|#ffffff
Marriott|#a70023|#ffffff
Ibis|#c8102e|#ffffff`]
];
const norm=s=>String(s||'').toLowerCase().replace(/[’`´]/g,"'").replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[„”"]/g,'').replace(/\s+/g,' ').trim();
const TABLE=G.map(([kind,rows])=>[kind,rows.split('\n').flatMap(l=>{
  const [name,bg,fg,line,wall,also]=l.split('|'),b={name,bg,fg,line:line||'',wall:wall||'#e6e4df',band:bg==='#ffffff'?line||fg:bg,accent:line||(bg==='#ffffff'?fg:bg)};
  return [name,...(also||'').split(',')].filter(Boolean).map(a=>[norm(a),b]);
}).sort((a,b)=>b[0].length-a[0].length)]);
// nazwa zaczyna się od sieci, także po słowie ogólnym („Sklep Lewiatan”, „Stacja paliw Orlen”)
const LEAD=/^((sklep|market|supermarket|hipermarket|delikatesy|stacja|paliw|benzynowa|drogeria|apteka|bank|salon|restauracja|kawiarnia|hotel|oddzial|poczta|spozywczy|firmowy|autoryzowany) )+/;
const PLAIN=/^(yes|house|agata|play|plus|orange|apart|swiss|mango|bytom|solar|relay|action|seat|topaz|abc|obi|fortuna|costa|bp|mol)$/; // zwykłe słowa i skróty: tylko dokładna nazwa
function chainOf(kinds,tags){
  const all=[tags.name,tags.brand,tags.operator].map(norm);if(!all.some(Boolean))return null;
  for(const [kind,list] of TABLE){
    if(!kinds.some(k=>kind.test(k)))continue;
    for(const [i,text] of all.entries())if(text)for(const [a,b] of list){if(i===2&&tags.name&&!tags.brand&&!/^(bank|post_office|fuel)$/.test(tags.amenity))continue;
      const bare=text.replace(LEAD,'');if(text===a||bare===a||!PLAIN.test(a)&&(text.startsWith(a+' ')||bare.startsWith(a+' ')))return b}
  }
  return null;
}
/** Lokal, który ma szyld: sklepy, gastronomia, banki, firmy i rzemiosło z nazwą. */
export const isShop=t=>!!(t.shop&&!/^(vacant|no)$/.test(t.shop)||/^(pharmacy|fuel|restaurant|fast_food|cafe|bar|pub|bank|post_office|cinema|theatre|car_wash|ice_cream|car_rental)$/.test(t.amenity)||(t.office||t.craft||t.tourism==='hotel'||t.leisure==='fitness_centre')&&t.name);
const MALL=/^(mall|department_store)$/,label=(s,n=24)=>{s=String(s).trim();if(s.length<=n)return s;const c=s.slice(0,n+1),i=c.lastIndexOf(' ');return (i>7?c.slice(0,i):s.slice(0,n)).replace(/[\s,.\-–]+$/,'')};
export function brandOf(tags){
  const kinds=[tags.shop,tags.amenity,tags.office,tags.tourism==='hotel'?'hotel':''].filter(Boolean);
  if(tags.shop!=='mall'&&kinds.length){const b=chainOf(kinds,tags);if(b)return b}
  if(MALL.test(tags.shop))return {mall:true,name:label(tags.name||'Galeria',26),wall:'#d3d4d4',band:'#23272d',accent:'#c9a35a',bg:'#1b1f25',fg:'#f4efe4',line:''};
  if(tags.amenity==='pharmacy'||tags.shop==='pharmacy')return {named:!!tags.name,name:label(tags.name?/aptek|pharm/i.test(tags.name)?tags.name:'Apteka '+tags.name:'Apteka'),wall:'#eef1ee',band:'#0f8a4a',accent:'#ffffff',bg:'#0f8a4a',fg:'#ffffff',line:'',generic:true};
  if(tags.amenity==='fuel')return {name:label(tags.brand||tags.name||'Stacja',14),wall:'#f0eeea',band:'#6c7075',accent:'#ffffff',bg:'#3d4146',fg:'#ffffff',line:''};
  // pozostałe lokale: barw szyldu nie ma w danych, więc stonowany, ciemny z jasnym napisem i prawdziwą nazwą
  const local=(name,bg,fg='#f1ede4')=>({generic:true,named:!!tags.name,name:label(tags.name||name),wall:'#d8d2c8',band:bg,accent:bg,bg,fg,line:''});
  if(tags.amenity==='restaurant')return local('Restauracja','#3a2420');
  if(tags.amenity==='fast_food')return local('Bar','#3d2a1a','#ffd9a0');
  if(tags.amenity==='cafe'||tags.amenity==='ice_cream')return local('Kawiarnia','#33291f','#f0dcc0');
  if(isShop(tags))return local(tags.shop?'Sklep':'Firma','#262b32');
  return null;
}
