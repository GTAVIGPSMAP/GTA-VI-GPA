// Kolory barier, słupków, murów, ekranów i jezdni według miejsca.
// Kolejność: kolor zapisany w OpenStreetMap, potem standard miasta albo zarządcy z dokumentu, na końcu materiał. Niczego nie losujemy.
const KM=111320;
// źródła: Poznań – ZDM, „Opis materiałów” (barierki RAL 7042, słupki RAL 7043); Wrocław – słupek SP/IS-I05, RAL 7016;
// Warszawa – słupek współczesny, żeliwny, czarny (wzór od 2007 r., od 2020 r. biało-czerwonych się nie stawia)
export const CITIES=[
  {name:'Poznań',at:[16.925,52.407],r:11,rail:'#8f9695',post:'#4e5451'},
  {name:'Wrocław',at:[17.035,51.108],r:11,post:'#383e42'},
  {name:'Warszawa',at:[21.01,52.235],r:14,post:'#16181b'}
];
export const cityOf=([lon,lat])=>CITIES.find(c=>Math.hypot((lon-c.at[0])*Math.cos(lat*Math.PI/180)*KM,(lat-c.at[1])*KM)<c.r*1000)||null;
const NAMES={white:'#e6e5e0',grey:'#8b8f93',gray:'#8b8f93',light_gray:'#b9bcbe',lightgrey:'#b9bcbe',dark_gray:'#55595d',darkgrey:'#55595d',silver:'#aeb2b5',black:'#1b1d20',red:'#a8332c',green:'#3f6b45',darkgreen:'#2c4a33',dark_green:'#2c4a33',lightgreen:'#8fb58a',yellow:'#e0b012',lightyellow:'#e6dfae',blue:'#2f5b98',darkblue:'#22335c',lightblue:'#8fb0cc',brown:'#6a4c36',dark_brown:'#46332a',saddlebrown:'#74482a',beige:'#d3c8ae',orange:'#cf7226',cream:'#e3dac0',maroon:'#6b2a2a'};
/** Kolor z tagu colour: nazwa albo #rrggbb; nieznany = null. */
export function colourOf(t){
  const c=String(t?.colour||'').trim().toLowerCase().split(/[;,]/)[0].replace(/ /g,'_');
  if(/^#[0-9a-f]{6}$/.test(c))return c;if(/^#[0-9a-f]{3}$/.test(c))return '#'+[...c.slice(1)].map(x=>x+x).join('');return NAMES[c]||null;
}
const MATTER={brick:'#94604c',wood:'#80613f',stone:'#99948a',masonry:'#99948a',concrete:'#a19f99',reinforced_concrete:'#a19f99',gabion:'#8d8b86',metal:'#7d8287',steel:'#7d8287'};
const matter=t=>MATTER[t.material]||MATTER[t.wall]||MATTER[t.fence_type]||null;
export const wallTone=t=>colourOf(t)||matter(t)||'#8f8b83';
/** Ogrodzenie: [poręcze, słupki]; street: stoi przy jezdni, więc obowiązuje standard miasta. */
export function fenceTone(t,city,street){
  const own=colourOf(t);if(own)return [own,own];
  if(t.fence_type==='railing'||street){const c=street&&city?.rail||'#7f858a';return [c,c]} // U-12a wolno malować na szaro albo żółto; bez danych zostaje szary ocynk
  if(t.material==='wood'||t.fence_type==='wood')return [MATTER.wood,MATTER.wood];
  return ['#4a4c50','#6e737a'];
}
/** Ekran akustyczny: panel, żebra, słup. A4 Katowice–Kraków: stal w RAL 5022 (wytyczne zarządcy, 2025). */
export function screenTone(t,[lon,lat],ref=''){ // ref: numer autostrady tuż obok
  const own=colourOf(t),wood=t.material==='wood',a4=/\bA4\b/.test(ref)&&lon>19.07&&lon<19.82&&lat>50.04&&lat<50.25,glass=/glass|acrylic|plexiglass|plastic/.test(t.material||'');
  return {panel:own?[own,own]:wood?['#6f5138','#785a40']:t.material==='concrete'?['#9a978f','#a19e96']:['#6f7f6d','#76866f'],rib:own?null:wood?'#553d2a':t.material==='concrete'?'#85827b':'#5d6b5b',post:a4?'#222d5a':'#5b6066',glass};
}
export const isConcrete=t=>/^concrete(:plates|:lanes)?$/.test(t?.surface||'');
