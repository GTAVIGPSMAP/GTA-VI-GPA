// Firmy i miejsca z Overture Maps (scripts/firmy.py): szukanie po nazwie w plikach pociętych według początku słowa. Czysta logika, sieć wstrzykiwana.
import {normalize} from './lib/brands/registry.js';
const LABEL={personal_or_beauty_service:'Uroda',restaurant:'Restauracja',fashion_and_apparel_store:'Odzież',hardware_home_and_garden_store:'Dom i ogród',automotive_service:'Usługi samochodowe',home_service:'Usługi dla domu',professional_service:'Usługi',wellness_service:'Zdrowie i relaks',hotel:'Hotel',financial_service:'Finanse',food_and_beverage_store:'Sklep spożywczy',shopping:'Handel',atm:'Bankomat',real_estate_service:'Nieruchomości',convenience_store:'Sklep',storage_facility:'Magazyn',gas_station:'Stacja paliw',fueling_station:'Stacja paliw',casual_eatery:'Bar',lodging:'Nocleg',private_lodging:'Nocleg',sport_or_fitness_facility:'Sport',shipping_or_delivery_service:'Przesyłki i transport',specialty_school:'Szkoła',event_or_party_service:'Imprezy',corporate_or_business_office:'Biuro firmy',animal_or_pet_service:'Dla zwierząt',manufacturer:'Zakład produkcyjny',flowers_and_gifts_store:'Kwiaty i prezenty',travel_service:'Podróże',bar:'Bar',physical_medicine_and_rehabilitation:'Rehabilitacja',elementary_school:'Szkoła',middle_school:'Szkoła',high_school:'Szkoła',attorney_or_law_firm:'Kancelaria',legal_service:'Kancelaria',electronics_store:'Elektronika',christian_place_of_worship:'Kościół',building_or_construction_service:'Budownictwo',preschool:'Przedszkole',technical_service:'Usługi techniczne',pharmacy_and_drug_store:'Apteka',gym:'Siłownia',printing_service:'Drukarnia',bank_or_credit_union:'Bank',dental_clinic:'Dentysta',b2b_service:'Firma',b2b_office_and_professional_service:'Firma',b2b_transportation_and_storage_service:'Transport i magazyn',b2b_industrial_and_machine_service:'Przemysł i maszyny',b2b_energy_and_utility_service:'Energetyka',b2b_science_and_technology_service:'Technologie',industrial_facility_or_service:'Przemysł',supplier_or_distributor:'Hurtownia',wholesaler:'Hurtownia',coffee_shop:'Kawiarnia',cafe:'Kawiarnia',auto_dealer:'Salon samochodowy',vehicle_dealer:'Salon samochodowy',vehicle_parts_store:'Części samochodowe',vehicle_service:'Usługi samochodowe',rental_service:'Wypożyczalnia',government_office:'Urząd',fast_food_restaurant:'Fast food',health_care:'Zdrowie',outpatient_care_facility:'Przychodnia',hospital:'Szpital',college_university:'Uczelnia',library:'Biblioteka',fire_station:'Straż pożarna',police_station:'Policja',museum:'Muzeum',shopping_mall:'Galeria handlowa',department_store:'Dom handlowy',telecommunications_service:'Telekomunikacja',agricultural_service:'Rolnictwo',farm:'Gospodarstwo',media_service:'Media',design_service:'Projektowanie'};
const CATEGORY={restaurant:'restaurant',casual_eatery:'restaurant',fast_food_restaurant:'fast_food',coffee_shop:'cafe',cafe:'cafe',gas_station:'fuel',fueling_station:'fuel',convenience_store:'grocery',food_and_beverage_store:'grocery',shopping_mall:'mall'},MINOR=/^(atm|parking|parking_lot|lake|river|mountain|bridge|geographic_entities|public_transit_facility_or_service)$/;
const FORM=/^(sp|z|o|oo|zoo|sa|s|a|c|i|w|we|na|przy|ul|ulica|al|spolka|ograniczona|odpowiedzialnoscia|akcyjna|cywilna|jawna|firma)$/;
export const firmWords=q=>{const all=normalize(q).split(' ').filter(Boolean),w=all.filter(x=>!FORM.test(x)&&x.length>1);return w.length?w:all.filter(x=>x.length>1)};
const near1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>b.length)i++;else if(a.length<b.length)j++;else if(a[i+1]===b[j]&&a[i]===b[j+1]){i+=2;j+=2}else{i++;j++}}return e+(a.length-i)+(b.length-j)<=1};
/** Które pliki przejrzeć dla słowa: {keys, cost, all}. all=false, gdy słowo jest tak częste, że patrzymy tylko w okolicy. */
export function plan(index,word,[lon,lat],max=4){
  const cx=Math.floor(lon),cy=Math.floor(lat*2),exact=[],more=[];let cells=[];
  for(const [k,n] of Object.entries(index||{})){
    const [base,cell]=k.split('@'),whole=base.endsWith('_'),b=whole?base.slice(0,-1):base;
    if(cell){if(b===word){const [x,y]=cell.split('_').map(Number);cells.push({k,n,d:Math.max(Math.abs(x-cx),Math.abs(y-cy)/1.3)})}}
    else if(whole?b===word:word.startsWith(b))exact.push({k,n});else if(b.startsWith(word))more.push({k,n});
  }
  const split=cells.length;cells=cells.filter(c=>c.d<=1.6).sort((a,b)=>a.d-b.d).slice(0,max);const rest=more.sort((a,b)=>b.n-a.n).slice(0,Math.max(0,max-exact.length-cells.length)),list=[...exact,...cells,...rest];
  return {keys:list.map(x=>x.k),cost:list.reduce((s,x)=>s+x.n,0),all:!split&&rest.length===more.length};
}
const itemOf=([name,lon,lat,street,town,b])=>({name,ll:[lon,lat],where:[street.replace(/^ul\.?\s*/i,'').replace(/,?\s*\d{5}$/,''),town].filter(Boolean).join(', '),kind:LABEL[b]||'',category:CATEGORY[b]||null,poi:true,minor:MINOR.test(b),firm:true});
export function createFirms({base,getJson}){
  const memory=new Map();
  const load=async path=>{
    if(memory.has(path))return memory.get(path);if(memory.size>50)memory.delete(memory.keys().next().value);
    const p=getJson(`${base}/${path}.json`,{timeout:7000}).catch(e=>{if(e.status===404)return null;memory.delete(path);throw e});memory.set(path,p);return p;
  };
  const read=async keys=>(await Promise.all(keys.map(k=>load(`s/${k.slice(0,2)}/${k}`)))).flatMap(x=>x||[]);
  /** Trafienia od najlepiej pasujących; fuzzy: po SZUKAJ wybaczamy jedną literówkę. */
  return async(q,pos,{fuzzy=false,limit=25}={})=>{
    if(!base)return [];const w=firmWords(q).slice(0,6).map(x=>x.slice(0,24));if(!w.length||w.join('').length<3)return [];
    const plans=(await Promise.all(w.map(async x=>({x,...plan(await load('i/'+x.slice(0,2)),x,pos)})))).filter(p=>p.keys.length).sort((a,b)=>b.all-a.all||a.cost-b.cost);
    const far=r=>Math.hypot((r[1]-pos[0])*.64,r[2]-pos[1]),pick=(rows,test)=>{
      const out=[],seen=new Set();for(const r of rows){const id=r[0]+r[1]+r[2];if(seen.has(id))continue;seen.add(id);const text=normalize(r[0]+' '+r[3]+' '+r[4]).split(' '),glued=normalize(r[0]).replace(/ /g,''),hit=w.filter(x=>text.some(t=>test(t,x))||x.length>4&&glued.startsWith(x)).length;if(hit>=w.length*.5)out.push({r,hit,d:far(r)})}
      return out.sort((a,b)=>b.hit-a.hit||a.d-b.d).slice(0,limit).map(x=>itemOf(x.r))};
    const start=(t,x)=>t.startsWith(x)||x.length>5&&t.length>4&&t.startsWith(x.slice(0,-2)),full=i=>w.every(x=>normalize(i.name+' '+i.where).split(' ').some(t=>start(t,x)));
    let found=plans.length?pick(await read(plans[0].keys),start):[];
    if(plans.length>1&&!found.some(full))found=pick([...await read(plans[0].keys),...await read(plans[1].keys)],start); // „mechanik knurów”: nic wspólnego, więc pokazujemy też najbliższych mechaników
    if(found.length||!fuzzy)return found;
    const x=[...w].sort((a,b)=>b.length-a.length)[0];if(x.length<5)return [];
    const idx=await load('i/'+x.slice(0,2)),keys=Object.entries(idx||{}).filter(([k])=>!k.includes('@')&&(k.startsWith(x.slice(0,3))||x.startsWith(k))).sort((a,b)=>{const s=k=>{let i=0;while(k[i]===x[i]&&i<x.length)i++;return i};return s(b[0])-s(a[0])}).slice(0,8).map(e=>e[0]);
    return pick(await read(keys),(t,y)=>t.startsWith(y)||y.length>4&&near1(t,y)).map(i=>({...i,guess:true}));
  };
}
/** Miejsca dodane przez użytkownika, tylko w jego telefonie. */
export const addOwn=(list,{name,ll})=>[{name:String(name).trim().slice(0,60),ll},...(Array.isArray(list)?list:[]).filter(p=>normalize(p.name)!==normalize(name))].slice(0,40);
