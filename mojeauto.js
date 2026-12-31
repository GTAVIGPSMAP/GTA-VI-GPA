// Moje auto: czysta logika bez three.js i bez DOM. Tabela wymiarów, sprawdzanie zapisu, wymiary → opis nadwozia, prostowanie zdjęcia, szukanie kół w modelu.
// Tabela to same fakty: nazwa, lata, rodzaj nadwozia i wymiary w mm (szerokość bez lusterek). Wiersza bez źródła nie dodajemy.
// Oznaczenia źródeł (wymiary każdego wiersza sprawdzone w grudniu 2026): [P] dane producenta, [A] autotijd.be, [D] auto-data.net, [I] inne, opisane przy wierszu.
// Lata służą tylko podpowiedziom; rok końca produkcji bywa przybliżony i nie był sprawdzany osobno.
export const KINDS=[['liftback','Liftback'],['sedan','Sedan'],['kombi','Kombi'],['hatch','Hatchback'],['suv','SUV'],['volt','Elektryczne, opływowe'],['gt','Sportowe'],['pickup','Pickup'],['van','Dostawcze']];
/** Wymiary początkowe, gdy auta nie ma w tabeli: tyle mają nasze ogólne nadwozia, zaokrąglone. */
export const KIND_SIZE={liftback:[4700,1830,1470,2690],sedan:[4700,1830,1440,2750],kombi:[4860,1880,1500,2880],hatch:[4100,1780,1480,2540],suv:[4720,1920,1700,2780],volt:[4780,1880,1450,2940],gt:[4500,1930,1270,2640],pickup:[5360,1960,1860,3240],van:[5550,2010,2450,3300]};
export const MODELS=[
  // nazwa, od, do (0 = nadal), nadwozie, długość, szerokość, wysokość, rozstaw osi
  ['Skoda Octavia',2024,0,'liftback',4698,1829,1470,2686],        // [P] karta danych Skoda 06.2025 (2.0 TDI); wersja RS ma 4709 i 1455
  ['Skoda Octavia Combi',2024,0,'kombi',4698,1829,1468,2686],     // [P] karta danych Skoda 06.2025 (2.0 TDI)
  ['Skoda Octavia',2020,2024,'liftback',4689,1829,1470,2686],     // [P] komunikat Skoda, wysokość [A]
  ['Skoda Octavia Combi',2013,2017,'kombi',4659,1814,1465,2686],  // [D]
  ['Skoda Fabia',2021,0,'hatch',4108,1780,1459,2564],             // [A]
  ['Skoda Scala',2023,0,'hatch',4362,1793,1471,2649],             // [A]
  ['Skoda Superb',2024,0,'liftback',4912,1849,1481,2841],         // [A]
  ['Skoda Superb Combi',2024,0,'kombi',4902,1849,1482,2841],      // [A]
  ['Skoda Kamiq',2023,0,'suv',4241,1793,1531,2651],               // [A]
  ['Skoda Karoq',2022,0,'suv',4390,1841,1603,2638],               // [A]
  ['Skoda Kodiaq',2024,0,'suv',4758,1864,1679,2791],              // [A]
  ['Skoda Enyaq',2025,0,'suv',4658,1879,1622,2766],               // [A]
  ['Toyota Yaris',2024,0,'hatch',3940,1745,1500,2560],            // [A]
  ['Toyota Yaris Cross',2024,0,'suv',4172,1765,1595,2560],        // [A]
  ['Toyota Corolla hatchback',2023,0,'hatch',4370,1790,1460,2640],// [A]
  ['Toyota Corolla Sedan',2023,0,'sedan',4630,1780,1435,2700],    // [D]
  ['Toyota Corolla Kombi',2023,0,'kombi',4650,1790,1460,2700],    // [A]
  ['Toyota Corolla Cross',2025,0,'suv',4460,1825,1620,2640],      // [A]
  ['Toyota C-HR',2023,0,'suv',4362,1832,1558,2640],               // [A]
  ['Toyota RAV4',2022,2025,'suv',4600,1855,1685,2690],            // [A]
  ['Dacia Duster',2024,0,'suv',4343,1813,1656,2657],              // [A], szerokość bez lusterek [I] automobiledimension.com
  ['Dacia Sandero',2020,0,'hatch',4088,1753,1499,2604],           // [A]
  ['Dacia Jogger',2022,0,'kombi',4547,1784,1691,2897],            // [A]
  ['Volkswagen Golf VIII',2024,0,'hatch',4282,1789,1483,2620],    // [A]
  ['Volkswagen Golf VII',2017,2020,'hatch',4258,1799,1452,2637],  // [P] volkswagen-newsroom.com
  ['Volkswagen Golf Variant',2021,0,'kombi',4633,1789,1498,2669], // [A]
  ['Volkswagen Polo',2021,0,'hatch',4074,1751,1451,2552],         // [A]
  ['Volkswagen Passat',2019,2022,'sedan',4775,1832,1483,2786],    // [A]
  ['Volkswagen Passat Variant',2024,0,'kombi',4917,1849,1497,2841],// [A]
  ['Volkswagen T-Roc',2025,0,'suv',4373,1828,1562,2631],          // [A]
  ['Volkswagen Tiguan',2024,0,'suv',4539,1842,1660,2676],         // [A]
  ['Opel Corsa',2023,0,'hatch',4060,1765,1435,2538],              // [A]
  ['Opel Astra',2022,0,'hatch',4374,1860,1441,2675],              // [A]
  ['Opel Astra Sports Tourer',2022,0,'kombi',4639,1860,1470,2732],// [A]
  ['Opel Insignia Grand Sport',2019,2022,'liftback',4897,1863,1455,2829],// [A], szerokość bez lusterek [I] carsized.com
  ['Opel Mokka',2025,0,'suv',4150,1787,1535,2557],                // [A]
  ['Ford Fiesta',2022,2023,'hatch',4048,1735,1490,2493],          // [A]
  ['Ford Focus',2022,2025,'hatch',4382,1825,1471,2700],           // [A]
  ['Ford Focus Kombi',2022,2025,'kombi',4672,1825,1497,2700],     // [A]
  ['Ford Puma',2024,0,'suv',4186,1805,1550,2588],                 // [A]
  ['Ford Kuga',2024,0,'suv',4604,1882,1679,2711],                 // [A]
  ['Kia Ceed',2021,0,'hatch',4310,1780,1447,2650],                // [A]
  ['Kia Ceed Kombi',2024,0,'kombi',4600,1800,1465,2650],          // [A]
  ['Kia Sportage',2025,0,'suv',4540,1865,1645,2680],              // [A]
  ['Hyundai i30',2021,0,'hatch',4340,1795,1455,2650],             // [A]
  ['Hyundai Kona',2023,0,'suv',4355,1825,1585,2660],              // [A]
  ['Hyundai Tucson',2024,0,'suv',4510,1865,1650,2680],            // [A]
  ['Nissan Qashqai',2024,0,'suv',4425,1835,1625,2665],            // [I] vehiclesizes.com, rozstaw osi parkers.co.uk
  ['Audi A3 Sportback',2020,2024,'hatch',4343,1816,1449,2636],    // [A]
  ['Audi A4',2019,2024,'sedan',4762,1847,1428,2820],              // [D]
  ['Audi A6',2018,2025,'sedan',4939,1886,1457,2924],              // [I] carexpert.com.au
  ['Audi A6 Avant',2025,0,'kombi',4999,1875,1439,2927],           // [A]
  ['BMW serii 1',2024,0,'hatch',4361,1800,1459,2670],             // [A]
  ['BMW serii 3',2024,0,'sedan',4713,1827,1440,2851],             // [A]
  ['BMW serii 3 Touring',2024,0,'kombi',4713,1827,1440,2851],     // [A]
  ['BMW serii 5',2023,0,'sedan',5060,1900,1515,2995],             // [A]
  ['Mercedes Klasa C',2021,0,'sedan',4751,1820,1437,2865],        // [I] carsguide.com.au i autocentrum.pl (długość, szerokość); pakiety AMG bywają o 4 cm dłuższe
  ['Mercedes Klasa E Kombi',2023,0,'kombi',4949,1880,1469,2961],  // [A]
  ['Renault Clio',2026,0,'hatch',4116,1768,1451,2591],            // [A]
  ['Renault Captur',2024,0,'suv',4239,1797,1575,2639],            // [A]
  ['Renault Megane',2020,2024,'hatch',4359,1814,1447,2669],       // [A]
  ['Peugeot 208',2023,0,'hatch',4055,1765,1430,2540],             // [A]
  ['Peugeot 308',2025,0,'hatch',4360,1850,1460,2670],             // [A]
  ['Peugeot 308 SW',2025,0,'kombi',4640,1850,1480,2730],          // [A]
  ['Peugeot 508',2023,0,'liftback',4750,1847,1404,2793],          // [A]
  ['Citroen C3',2024,0,'hatch',4015,1755,1577,2540],              // [A]
  ['Fiat 500',2015,2024,'hatch',3571,1627,1488,2300],             // [D]
  ['Fiat Tipo',2021,0,'hatch',4368,1792,1495,2638],               // [A]
  ['Fiat Tipo Kombi',2021,0,'kombi',4571,1792,1514,2638],         // [A]
  ['Seat Ibiza',2021,0,'hatch',4059,1780,1444,2564],              // [A]
  ['Seat Leon',2020,0,'hatch',4368,1799,1456,2686],               // [A]
  ['Seat Ateca',2021,0,'suv',4381,1841,1601,2638],                // [A]
  ['Cupra Formentor',2024,0,'suv',4451,1839,1520,2679],           // [A]
  ['Suzuki Swift',2024,0,'hatch',3860,1735,1520,2450],            // [A]
  ['Mazda CX-5',2025,0,'suv',4690,1860,1695,2815],                // [A]
  ['Tesla Model 3',2023,0,'sedan',4720,1850,1440,2875],           // [A]
  ['Tesla Model Y',2025,0,'suv',4790,1920,1624,2890]              // [D]
].map(([name,from,to,body,len,width,height,base])=>({name,from,to,body,len,width,height,base}));

/* ---------- szukanie w tabeli ---------- */
const plain=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/[^a-z0-9]+/g,' ').trim();
const ALIAS={vw:'volkswagen',merc:'mercedes',combi:'kombi',variant:'variant',estate:'kombi',octavi:'octavia'},BODY={sedan:'sedan',limuzyna:'sedan',liftback:'liftback',kombi:'kombi',avant:'kombi',touring:'kombi',hatchback:'hatch',hatch:'hatch',suv:'suv'};
/** Podpowiedzi: słowa marki i modelu muszą pasować, rok i nadwozie tylko poprawiają kolejność (Octavia „sedan” to liftback). */
export function findModels(query,limit=6){
  const words=plain(query).split(' ').filter(Boolean).map(w=>ALIAS[w]||w);if(!words.length)return [];
  const out=[];
  MODELS.forEach((m,i)=>{
    const name=plain(m.name).split(' ').map(w=>ALIAS[w]||w);let score=0,hits=0;
    for(const w of words){
      const at=name.findIndex(n=>n===w),pre=at<0?name.findIndex(n=>n.startsWith(w)):at;
      if(pre>=0){hits++;score+=at>=0?3:2;continue}
      if(/^(19|20)\d\d$/.test(w)){score+=+w>=m.from&&+w<=(m.to||9999)?2:-1;continue}
      if(BODY[w]){score+=BODY[w]===m.body?2:BODY[w]==='sedan'&&m.body==='liftback'?1:0;continue}
      return;
    }
    if(hits)out.push([score-name.length*.1-i*.001,m]);
  });
  return out.sort((a,b)=>b[0]-a[0]).slice(0,limit).map(x=>x[1]);
}
export const years=m=>m.to?`${m.from}–${m.to}`:`od ${m.from}`;

/* ---------- zapis ---------- */
export const WHEELS=[['twin5','Podwójne ramiona'],['five','Pięć ramion'],['multi','Wieloramienne'],['y10','Ramiona Y'],['aero','Pełne, aero'],['steel','Stalowe']];
export const RIMS=[['Srebrne','#8b9197'],['Grafitowe','#4a4e53'],['Czarne','#17181a'],['Białe','#d9dbdc'],['Miedziane','#8a6242']];
export const LIMITS={len:[2500,6500],width:[1300,2200],height:[1100,2900],base:[1600,4200]};
export const GLB_MAX=12*1024*1024,GLB_RAW=160*1024*1024,PHOTO_MAX=768;
const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():null,num=(v,[a,b],d)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.max(a,Math.min(b,v))):d;
const line=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e<>]/g,'').replace(/\s+/g,' ').trimStart().slice(0,n):'';
export const cleanPlate=v=>line(v,12).toUpperCase().replace(/[^A-Z0-9 ]/g,'').slice(0,9).trimEnd();
/** Lampa na zdjęciu: prostokąt w ułamkach tylnej ściany, liczony od środka auta (druga strona jest odbiciem). */
export function cleanLamp(v){
  if(!v||typeof v!=='object')return null;const [x0,x1,y0,y1]=['x0','x1','y0','y1'].map(k=>v[k]);if(![x0,x1,y0,y1].every(n=>typeof n==='number'&&Number.isFinite(n)))return null;
  const c=n=>Math.max(0,Math.min(1,n)),r={x0:c(Math.min(x0,x1)),x1:c(Math.max(x0,x1)),y0:c(Math.min(y0,y1)),y1:c(Math.max(y0,y1))};return r.x1-r.x0>=.04&&r.y1-r.y0>=.02?r:null;
}
/** Zapis po sprawdzeniu albo null, gdy to nie jest opis auta. Każde pole ma bezpieczną wartość. */
export function cleanOwn(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  const body=KINDS.some(k=>k[0]===v.body)?v.body:null;if(!body)return null;const d=KIND_SIZE[body],o={name:line(v.name,40).trimEnd()||'Moje auto',body};
  ['len','width','height','base'].forEach((k,i)=>{o[k]=num(v[k],LIMITS[k],d[i])});o.base=Math.min(o.base,o.len-1000);
  o.paint=hex(v.paint)||'#8f979f';o.plate=cleanPlate(v.plate);o.text=line(v.text,14).trimEnd();
  o.wheel=WHEELS.some(w=>w[0]===v.wheel)?v.wheel:'multi';o.rim=hex(v.rim)||RIMS[0][1];o.tint=v.tint===true;
  o.photo=v.photo===true;o.lamp=cleanLamp(v.lamp);o.glb=v.glb===true;o.repaint=v.repaint===true;o.turn=Number.isInteger(v.turn)?((v.turn%4)+4)%4:0;
  o.stamp=typeof v.stamp==='number'&&Number.isFinite(v.stamp)?v.stamp:0;return o;
}
/** Opis dla budowniczego: wymiary w metrach. Bez znaku marki; napis na klapie tylko własny. */
export const ownSpec=o=>({body:o.body,dims:{len:o.len/1000,width:o.width/1000,height:o.height/1000,base:o.base/1000},paint:o.paint,rimPaint:o.rim,wheel:o.wheel,plate:o.plate,text:o.text,tint:o.tint,emblem:false});

/* ---------- wymiary → opis nadwozia ---------- */
export const noseBulge=.075,tailBulge=S=>S.panel||S.bed?.022:.07;
/** Nowy opis z prawdziwych wymiarów: krzywe przeliczamy osobno wszerz i w górę, osie i koła osobno, więc koła zostają okrągłe. */
export function fitSpec(S,d){
  if(!d)return S;const top=a=>Math.max(...a.map(p=>p[1])),flare=.02+(S.cladding?.012:0),rails=S.rails?.05:.012;
  const len=Math.max(2.2,d.len-noseBulge-tailBulge(S)),kx=(d.width/2-flare)/top(S.half),ky=(d.height-rails)/top(S.top),kz=len/S.len,sc=(a,k)=>a.map(([t,y])=>[t,y*k]);
  const R=Math.max(.26,Math.min(.46,S.R*Math.cbrt(kx*ky*kz))),half=S.len/2,fo=S.axle[0]+half,ro=half-S.axle[1],room=R+.16,free=Math.max(2*room,len-d.base),f=Math.max(room,Math.min(free-room,free*fo/(fo+ro)));
  return {...S,len,R,axle:[-len/2+f,len/2-(free-f)],track:Math.min(S.track*kx,d.width/2-.14),half:sc(S.half,kx),roof:sc(S.roof,kx),deck:sc(S.deck,ky),belt:sc(S.belt,ky),top:sc(S.top,ky),sill:sc(S.sill,Math.sqrt(ky)),plate:S.plate*ky,kx,ky};
}

/* ---------- prostowanie zdjęcia ---------- */
/** Przekształcenie kwadratu [0,1]² na czworokąt: rogi po kolei lewy górny, prawy górny, prawy dolny, lewy dolny. Zwraca 9 liczb. */
export function homography([a,b,c,d]){
  const sx=a[0]-b[0]+c[0]-d[0],sy=a[1]-b[1]+c[1]-d[1],x1=b[0]-c[0],x2=d[0]-c[0],y1=b[1]-c[1],y2=d[1]-c[1],D=x1*y2-x2*y1;if(Math.abs(D)<1e-12)return null;
  const g=(sx*y2-x2*sy)/D,h=(x1*sy-sx*y1)/D;return [b[0]-a[0]+g*b[0],d[0]-a[0]+h*d[0],a[0],b[1]-a[1]+g*b[1],d[1]-a[1]+h*d[1],a[1],g,h,1];
}
export const project=(H,u,v)=>{const w=H[6]*u+H[7]*v+H[8];return [(H[0]*u+H[1]*v+H[2])/w,(H[3]*u+H[4]*v+H[5])/w]};
/** Czy rogi tworzą wypukły czworokąt w dobrej kolejności i nie za mały (współrzędne w ułamkach zdjęcia). */
export function goodQuad(q){
  if(!Array.isArray(q)||q.length!==4||!q.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n))))return false;let area=0;
  for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4];if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<=1e-4)return false;area+=a[0]*b[1]-b[0]*a[1]}return area/2>.01;
}
/** Wyprostowany prostokąt w×h z danych RGBA (dwuliniowo); rogi w pikselach źródła. */
export function rectify(src,sw,sh,quad,w,h){
  const H=homography(quad),out=new Uint8ClampedArray(w*h*4);if(!H)return out;
  for(let y=0,o=0;y<h;y++)for(let x=0;x<w;x++,o+=4){
    const p=project(H,(x+.5)/w,(y+.5)/h),fx=Math.max(0,Math.min(sw-1.001,p[0]-.5)),fy=Math.max(0,Math.min(sh-1.001,p[1]-.5)),ix=fx|0,iy=fy|0,ax=fx-ix,ay=fy-iy,i=(iy*sw+ix)*4,r=sw>1?4:0,d=sh>1?sw*4:0;
    for(let k=0;k<3;k++)out[o+k]=(src[i+k]*(1-ax)+src[i+r+k]*ax)*(1-ay)+(src[i+d+k]*(1-ax)+src[i+d+r+k]*ax)*ay;out[o+3]=255;
  }
  return out;
}
/** Rozmiar po zmniejszeniu: dłuższy bok najwyżej max. */
export const fitSize=(w,h,max)=>{const k=Math.min(1,max/Math.max(w,h));return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))]};
/** Kolor lakieru ze zdjęcia: średnia małej łatki, lekko poprawiona o jasność całego zdjęcia (najwyżej 25%). */
export function pickColor(data,w,h,x,y,r=6){
  let n=0;const s=[0,0,0],x0=Math.max(0,Math.round(x)-r),x1=Math.min(w-1,Math.round(x)+r),y0=Math.max(0,Math.round(y)-r),y1=Math.min(h-1,Math.round(y)+r);
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const o=(j*w+i)*4;for(let k=0;k<3;k++)s[k]+=data[o+k];n++}if(!n)return null;
  const hist=new Uint32Array(256),step=Math.max(1,Math.floor(w*h/20000));let all=0;for(let i=0;i<w*h;i+=step){hist[(data[i*4]*.299+data[i*4+1]*.587+data[i*4+2]*.114)|0]++;all++}
  let left=all*.05,bright=255;while(bright>0&&(left-=hist[bright])>0)bright--;const gain=Math.max(.85,Math.min(1.25,Math.sqrt(230/Math.max(60,bright))));
  return '#'+s.map(v=>Math.max(0,Math.min(255,Math.round(v/n*gain))).toString(16).padStart(2,'0')).join('');
}

/* ---------- koła w modelu z pliku ---------- */
/** nodes: [{id,min:[x,y,z],max:[x,y,z]}] w układzie auta (przód -z, dół y=0). Zwraca 4 koła [{ids,c:[x,y,z],r,h: pół szerokości}] albo null. */
export function findWheels(nodes,car){
  const L=car.max[2]-car.min[2],cx=(car.max[0]+car.min[0])/2,cz=(car.max[2]+car.min[2])/2,round=[];
  for(const n of nodes){const s=[0,1,2].map(i=>n.max[i]-n.min[i]),c=[0,1,2].map(i=>(n.max[i]+n.min[i])/2);
    if(s[1]<L*.09||s[1]>L*.24||Math.abs(s[1]-s[2])>s[1]*.16||s[0]>s[1]*.85||s[0]<=0||n.min[1]-car.min[1]>s[1]*.25||Math.abs(c[2]-cz)<L*.18||Math.abs(c[0]-cx)<L*.08)continue;round.push({id:n.id,c,r:s[1]/2,h:s[0]/2})}
  const out=[];for(const sz of [-1,1])for(const sx of [-1,1]){const q=round.filter(w=>Math.sign(w.c[0]-cx)===sx&&Math.sign(w.c[2]-cz)===sz).sort((a,b)=>b.r-a.r);if(!q.length)return null;const m=q[0];out.push({ids:q.filter(w=>Math.hypot(w.c[1]-m.c[1],w.c[2]-m.c[2])<m.r*.2).map(w=>w.id),c:m.c,r:m.r,h:m.h})}
  const rs=out.map(w=>w.r);return Math.max(...rs)>Math.min(...rs)*1.2?null:out;
}
/** Spójne kawałki siatki. idx: trójkąty po sklejeniu wierzchołków o tym samym położeniu, n: liczba wierzchołków. Zwraca numer kawałka dla każdego wierzchołka. */
export function islands(idx,n){
  const p=new Uint32Array(n);for(let i=0;i<n;i++)p[i]=i;const top=i=>{while(p[i]!==i){p[i]=p[p[i]];i=p[i]}return i};
  for(let i=0;i<idx.length;i+=3){const a=top(idx[i]),b=top(idx[i+1]),c=top(idx[i+2]),m=Math.min(a,b,c);p[a]=p[b]=p[c]=m}
  for(let i=0;i<n;i++)p[i]=top(i);return p;
}
/** Do którego koła należy kawałek o podanym pudełku (-1 = do żadnego). Mieści się w walcu koła, więc felga, tarcza i śruby też tu trafią. */
export function wheelOf(b,wheels){
  return wheels.findIndex(w=>{const r=w.r*1.04,h=(w.h||w.r*.5)*1.2;return b.min[1]>=w.c[1]-r&&b.max[1]<=w.c[1]+r&&b.min[2]>=w.c[2]-r&&b.max[2]<=w.c[2]+r&&b.min[0]>=w.c[0]-h&&b.max[0]<=w.c[0]+h});
}
/** Które materiały to lakier: po nazwie, a gdy nazwy nic nie mówią, największy z tych, które mogą nim być. mats: [{name,area,glass,color:[r,g,b]}] → numery; części w wyraźnie innym kolorze (czarny dach, zderzak) zostają. */
export function paintOf(mats){
  const no=/inter|under|floor|seat|dash|tyre|tire|rubber|wheel|rim|glass|window|light|lamp|chrome|plastic|black|plate|leather|brake|mirror|logo|badge|shadow/i,named=/paint|lack|lakier|kar[ao]s|coat|exterior|body/i,ok=i=>!mats[i].glass&&!no.test(mats[i].name||''),all=mats.map((_,i)=>i).filter(ok);
  for(const re of [/paint|lakier|lack/i,named]){const hit=all.filter(i=>re.test(mats[i].name||''));if(hit.length){const big=Math.max(...hit.map(i=>mats[i].area));const lead=mats[hit.find(i=>mats[i].area===big)].color;return hit.filter(i=>mats[i].area>big*.08&&(!lead||!mats[i].color||Math.hypot(...lead.map((v,j)=>v-mats[i].color[j]))<.2))}}
  const total=mats.reduce((s,m)=>s+m.area,0),best=all.sort((a,b)=>mats[b].area-mats[a].area)[0];return best!==undefined&&mats[best].area>total*.15?[best]:[];
}
/** Czy to plik GLB: nagłówek „glTF”, wersja 2, zgodna długość. */
export function glbError(buf,max=GLB_MAX){
  if(!buf||buf.byteLength<20)return 'To nie jest plik GLB';if(buf.byteLength>max)return `Plik jest za duży, limit to ${Math.round(max/1048576)} MB`;
  const d=new DataView(buf);if(d.getUint32(0,true)!==0x46546c67)return 'To nie jest plik GLB';if(d.getUint32(4,true)!==2)return 'Potrzebny jest GLB w wersji 2';return d.getUint32(8,true)>buf.byteLength?'Plik jest niepełny':null;
}

/* ---------- pliki na telefonie ---------- */
/** Zdjęcie, model i miniatura w IndexedDB. Trzymamy surowe bajty z typem, bo Safari miewa kłopoty z obiektami Blob. */
export function ownStore(idb=globalThis.indexedDB){
  let db=null;const open=()=>db||=new Promise((ok,no)=>{const r=idb.open('mojeauto',1);r.onupgradeneeded=()=>r.result.createObjectStore('d');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}).catch(e=>{db=null;throw e});
  const run=async(mode,f)=>{const t=(await open()).transaction('d',mode),q=f(t.objectStore('d'));return new Promise((ok,no)=>{t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
  return {get:k=>run('readonly',s=>s.get(k)).then(v=>v&&v.buf instanceof ArrayBuffer&&typeof v.type==='string'?v:null).catch(()=>null),put:(k,v)=>run('readwrite',s=>s.put(v,k)),del:k=>run('readwrite',s=>s.delete(k)),clear:()=>run('readwrite',s=>s.clear())};
}
