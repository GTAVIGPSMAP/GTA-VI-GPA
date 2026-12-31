// Miejsca opisane przez kierowcę: wygląd, którego nie ma w danych mapy. Obrysy i wysokości zostają z GUGiK i OpenStreetMap.
// Położenia w metrach [wschód, północ] od punktu odniesienia, żeby dało się je czytać i poprawiać.
const O=[18.670445,50.221359],KX=71270,KY=111300;
export const local=ll=>[(ll[0]-O[0])*KX,(ll[1]-O[1])*KY],toLL=([x,y])=>[O[0]+x/KX,O[1]+y/KY];
const inside=(x,y,r)=>{let n=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0])n=!n;return n};
export const near=origin=>{const p=local(origin);return Math.hypot(p[0]-250,p[1])<1700};
/* Knurów, osiedle robotnicze między Dworcową a Słoniny: tynk, strome czerwone dachy, ciemne drewniane szczyty */
const COLONY=[[352,-66],[450,-118],[620,-188],[668,-60],[640,112],[432,96],[360,-22]];
const southOf=([x,y])=>y<(x<467?-30-.262*(x-345):-62-.41*(x-467)); // po południowej stronie Mickiewicza domy są odnowione, szare, z okiennicami
const SINGLE=[
  // odczytane ze zdjęć ulicznych Mapillary (CC BY-SA) z lat 2015–2017; po remoncie kolor mógł się zmienić
  {ref:'way/166257532',wall:'#9fae8c',accent:'#8fa07c',style:'publiczny',flat:true,vivid:true},                    // Szkoła Podstawowa nr 2, Wilsona 22: zielony tynk, białe okna
  {ref:'way/1229875426',wall:'#dfa586',accent:'#a4a9b0',style:'publiczny',flat:true,vivid:true},                   // Szpitalna 8A: pomarańczowo-szary
  {ref:'way/152521564',wall:'#989ca2',roof:'#5c3b37',style:'familok'},                                              // Wilsona 21: szary tynk, brązowy dach
  {ref:'way/152471287',wall:'#dddcd6',accent:'#e0907c',style:'plyta',flat:true,vivid:true},                         // blok naprzeciw dworca: łososiowe balkony
  {ref:'way/152471224',wall:'#acd3c5',accent:'#1f8375',base:'#1f8375',style:'plyta',flat:true,vivid:true},          // blok miętowy z morskim cokołem
  {ref:'way/295232359',wall:'#cdb99c',accent:'#8d7a63',style:'szpital',flat:true,vivid:true},                       // Batorego 1: beżowy budynek przychodni
  {ref:'way/152471235',wall:'#e6c24a',accent:'#dfa27c',style:'blok',flat:true,vivid:true},                          // Reymonta 1: żółty
  {ref:'way/166233765',wall:'#dcdad2',accent:'#2b6f5f',crown:'#6e3f2b',style:'pawilon',flat:true,vivid:true},      // dworzec autobusowy: brązowy okap, zielone witryny
  {at:[-981,659],ref:'way/152329234',wall:'#2f7dbd',accent:'#111a30',badge:'#d3dbe2',style:'sport',flat:true,vivid:true}, // pływalnia aQuaRelax, Szpitalna 23: granatowy parter, wyżej niebieskie płyty i wielkie okna
  {at:[428,-38],wall:'#c98f52',style:'kolonia'},                         // narożnik Mickiewicza i Janty
  {at:[165,30],wall:'#97999c',style:'szpital',flat:true,base:'#8c3f3d'}, // Przychodnia Bracka
  {at:[200,12],levels:2,wall:'#b9b6b1',style:'szpital',flat:true,belt:'#c08a8a'}, // budynek obok, z różowym pasem
  {at:[380,45],wall:'#e6e4df',style:'blok',flat:true,crown:'#3c2d29'},{at:[350,12],wall:'#e6e4df',style:'blok',flat:true,crown:'#3c2d29'},{at:[340,2],wall:'#e6e4df',style:'blok',flat:true,crown:'#3c2d29'},
  {at:[338,-24],wall:'#c4706a',style:'garaz',flat:true,crown:'#5a3a32',sign:{text:'ZIELENIAK',bg:'#c4706a',fg:'#c6ea4e'}} // Zieleniak
];
/** p: środek budynku [m], ring: obrys w metrach, h, a → wygląd albo null. */
export function lookFor(p,ring,h,a,ref){
  const one=SINGLE.find(s=>s.ref&&s.ref===ref||s.at&&inside(s.at[0],s.at[1],ring));if(one)return one;
  if(h>5.4&&h<9.4&&a>60&&inside(p[0],p[1],COLONY)){const s=southOf(p),k=Math.abs(Math.round(p[0]*7+p[1]*13))%4;return {style:'kolonia',wall:s?['#b6b0aa','#bcb7b0','#aeaaa6','#b9b2a9'][k]:['#cfc7b6','#c8bba6','#d3ccbf','#c2b8a8'][k]}}
  return null;
}
/* Kościół św. Cyryla i Metodego: wieża z przodu, od strony ronda; za nią owalna nawa pod niskim dachem z latarnią */
export const CHURCH={ref:'way/166371252',front:[.5,-.866],tower:{at:[-13.05,3],side:5.7,top:28},split:5.2,body:15.5,annex:8.2,shoulder:18,apex:[1,-17],roofTop:19.8,wall:'#8b8880',light:'#a5a299',roof:'#85504c',metal:'#5c6463'};
/* Rondo Jana Pawła II: zieleń na wyspie i maszt z pięcioma lampami */
export const ISLAND={at:[18,51.2],r:8.6,mast:13};
