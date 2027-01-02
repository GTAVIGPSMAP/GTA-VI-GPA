// Flagi i parametry w jednym miejscu. Zmiana tutaj nie wymaga grzebania w mapbox.html.
/** Skąd idą dane z gałęzi repozytorium. Na GitHub Pages adres sam mówi, jak nazywa się konto i repozytorium, więc zmiana ich nazw nie wymaga poprawek tutaj. Przeglądarka podaje konto małymi literami, dlatego obecne ma swoją pisownię. */
export function dataBase(host='',path='',fallback='GTAVIGPSMAP/Neonav'){
  const m=/^([a-z0-9-]+)\.github\.io$/i.exec(host),repo=path.split('/')[1];return 'https://raw.githubusercontent.com/'+(m&&repo&&!repo.includes('.')?(m[1]==='gtavigpsmap'?'GTAVIGPSMAP':m[1])+'/'+(/^neonav$/i.test(repo)?'Neonav':repo):fallback);
}
const GH=dataBase(globalThis.location?.hostname,globalThis.location?.pathname);
export const CONFIG={
  release:false,             // true = wersja do sklepu: bez publicznego Overpassa, PRO tylko z potwierdzonego zakupu, bez przełącznika podglądu
  app:{name:'Neonav'},
  // zakupy: adres worker/billing.js i publiczny klucz (JWK P-256) do sprawdzania podpisu; prywatny jest tylko na serwerze
  billing:{url:'',publicKey:null,products:['pro_miesiac','pro_rok']},
  heights:{                 // wysokości budynków; bez danych nic nie zgadujemy (buildings/verify.js)
    flat:4.5,small:2.4,smallArea:45, // m: bryła bez potwierdzonej wysokości; obiekt poniżej 45 m² (garaż, kiosk)
    floor:3,highFrom:11.5,           // m na piętro z building:levels; próg verified_high
    capHome:12,                      // twardy limit dla mieszkaniówki bez building=apartments i building:levels
    windowsFromHeight:true,          // piętra wyliczone ze zmierzonej wysokości; przełącznik „Okna według wysokości” w menu
    bigArea:600                      // m²: większy obrys bez liczby pięter nie dostaje okien
  },
  lampsFill:true,            // ulice bez latarni w danych dostają je co ok. 40 m, z lekkim rozrzutem; false = tylko prawdziwe
  // Adresy usług w jednym miejscu. W wersji komercyjnej każdy ma wskazywać własny serwer (worker/api-proxy.js), nie publiczne instancje społeczności.
  services:{
    tiles:'https://tile.openstreetmap.org/{z}/{x}/{y}.png', // mapa na stronie „Przejazd na żywo”; przy dużym ruchu własne kafle
    overpass:['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'],
    tracks:GH+'/polska-tory',tracksVersion:'1', // tory, słupy trakcyjne, perony (scripts/tory.py)
    details:GH+'/polska-detale',detailsVersion:'3', // pomniki, fontanny, place zabaw, ławki (scripts/detale.py)
    widths:GH+'/polska-szerokosci',widthsVersion:'2', // szerokości jezdni z BDOT10k, cała Polska (scripts/szerokosci.py)
    regions:GH+'/polska-ulice', // własne kafle OSM (scripts/osm_kafle.py); w wydaniu własna domena, np. Cloudflare R2
    departures:GH+'/polska-rozklady', // odjazdy z całej Polski (scripts/rozklady.py)
    buses:GH+'/ztm-data/',
    photon:'https://photon.komoot.io/api/',
    chargers:GH+'/polska-ladowarki', // ładowarki samochodów: OpenStreetMap i rejestr EIPA (scripts/ladowarki.py)
    lockers:GH+'/polska-paczkomaty', // automaty paczkowe z OpenStreetMap (scripts/paczkomaty.py), odświeżane co tydzień
    firms:GH+'/polska-firmy', // spis firm z Overture Maps (scripts/firmy.py)
    weather:'https://api.met.no/weatherapi/locationforecast/2.0/compact', // pusty = bez pogody
    reports:'https://zgloszenia.pwiciel98.workers.dev' // zgłoszenia kierowców: serwer z worker/zgloszenia; pusty = zgłoszenia tylko w tym telefonie
  },
  voiceFiles:[], // nagrane głosy z narzedzia/glos.html: {id,name,url}; pusta lista = sam syntezator telefonu
  strictRealData:true,       // rysujemy tylko to, co jest w danych, zero losowych dodatków
  parkedCars:true,           // wyjątek uzgodniony z autorem: część miejsc na parkingach z mapy dostaje auta (miejsca i zajętość są typowe)
  motorwayKit:true,          // autostrada: bariera w pasie dzielącym, gdy nie ma jej w danych (pas awaryjny i linie wynikają z przepisów)
  trafficEnabled:false,      // ruch symulowany (beta): domyślnie wyłączony, włącznik w ustawieniach
  traffic:{max:8,routeGap:10},// routeGap: ile metrów od aktywnej trasy nie wolno jeździć
  // budynki: gotowe kafle z danych GUGiK (GitHub Pages albo dowolny adres z CORS, np. Cloudflare R2)
  buildings:{base:GH+'/polska-budynki',cacheMB:60,osmDays:14,
    overture:{url:'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/{wersja}/buildings.pmtiles',catalog:'https://stac.overturemaps.org/catalog.json',version:'2026-12-16.0'},
    roofs:GH+'/polska-dachy',roofsVersion:'3',trees:'./dane/drzewa',treesVersion:'1'}, // prawdziwe dachy z modeli 3D GUGiK (scripts/dachy.py); spis.json mówi, gdzie są
  // szczegółowość miasta (metry). detail maleje sam, gdy telefon nie nadąża (patrz levels)
  lod:{
    cell:90,                 // rozmiar kawałka z detalami: kominy, lukarny, balkony, rynny
    detail:190,              // detale rysowane do tej odległości od auta
    balconies:380,           // dalej balkon zostaje narysowany na ścianie
    roofs:400,               // dalej dach upraszczamy do jednej bryły
    lamps:75,                // z tylu metrów latarnie oświetlają ściany (najwyżej 6 naraz)
    // poziomy jakości: dpr = gęstość obrazu (iPhone ma 3), detail = zasięg detali; aplikacja sama schodzi niżej, gdy telefon nie nadąża
    levels:[{dpr:2,detail:190},{dpr:1.6,detail:130},{dpr:1.25,detail:80},{dpr:1,detail:50}],
    growMs:300,farMs:1100,fadeMs:220,    // wyrastanie nowych budynków i drzew, przenikanie detali
    buildMs:6,buildTurnMs:3,  // ile ms na klatkę wolno budować miasto; w zakręcie mniej
    slowMs:38,fastMs:22        // 38 ms, bo tryb oszczędzania baterii w iPhonie sam ogranicza do 30 klatek
  },
  streetLabelsIn3D:false,    // nazwy ulic na jezdni tylko w 2D; w 3D nazwa jest w HUD-ie
  camera:{
    pitch2d:58,zoom2d:17.3,
    blendRate:5,             // szybkość przejścia 2D↔3D (większe = szybciej)
    ahead:{car:10,bike:5,walk:5},
    // PRO: kamera zależna od prędkości; wartości to poprawki do kamery podstawowej
    drive:{cityKmh:45,roadKmh:115,rate:1.6,city:{zoom:.10,pitch:-1.4,ahead:0},road:{zoom:-.62,pitch:1.8,ahead:9},turn:{zoom:.08,pitch:-2.4},junction:{zoom:-.55,pitch:-13,ahead:12}},
    truck:{zoom:-.4,pitch:-3,ahead:-10}, // ciężarówka: poprawka, żeby cała naczepa mieściła się w kadrze
    returnMs:850,            // powrót do auta po przesuwaniu mapy
    top:{portrait:.24,wide:.34,flat:.16}
  },
  // podłoże w widoku 3D: zdjęcie lotnicze zamiast płaskich kolorów. orto = ortofotomapa GUGiK, używana, gdy przeglądarka może ją pobrać
  ground:{photo:true,
    // gotowe, mniej szczegółowe kafle: są w ułamku sekundy i leżą pod ostrym zdjęciem, zanim ono dojdzie
    ortoFast:'https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMTS/StandardResolution?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTOFOTOMAPA&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=EPSG:3857&TILEMATRIX=EPSG:3857:{z}&TILEROW={y}&TILECOL={x}',
    orto:'https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMS/StandardResolution?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=Raster&STYLES=&SRS=EPSG:3857&BBOX={bbox-epsg-3857}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg',
    under:{day:'#87935f',dusk:'#57593f',night:'#28301f'}, // kolor, zanim wczyta się zdjęcie: trawa z ziemią zamiast białej mapy
    look:{day:{min:.10,max:1,sat:.20,con:.05},dusk:{min:.05,max:.72,sat:-.15,con:0},night:{min:.04,max:.46,sat:-.08,con:-.02}},
    // trawa, podwórka i place z danych mapy; w dzień na zdjęciu niepotrzebne
    areas:{day:{grass:'#8b9a68',yard:'#cfc9b8',paved:'#b9b9b6',photo:0,plain:.55},dusk:{grass:'#4d5f3a',yard:'#6d655a',paved:'#66635f',photo:.25,plain:.6},night:{grass:'#2f4128',yard:'#37352e',paved:'#3b3c40',photo:.42,plain:.75}}},
  // zima włączana przyciskiem: podłoże, zieleń i kolory mapy
  winter:{look:{day:{min:.60,max:1,sat:-.86,con:-.18},dusk:{min:.34,max:.84,sat:-.7,con:-.1},night:{min:.15,max:.46,sat:-.75,con:-.12}},
    areas:{day:{grass:'#edf1f5',yard:'#dfe4e8',paved:'#cbd0d4',photo:.55,plain:.9},dusk:{grass:'#a99fa3',yard:'#988f92',paved:'#837d80',photo:.5,plain:.85},night:{grass:'#3f4656',yard:'#3a404d',paved:'#393d47',photo:.5,plain:.85}},
    map:{day:'#e4e9ee',dusk:'#a39a9e',night:'#3a404e'}},
  car:{paint:'#8f979f'},     // kolor lakieru
  radar:{zoom:15.2,car:.74,pois:4}, // car: wysokość auta w okienku, pois: ile marek naraz,
  // kolory radaru: granat i grafit, szmaragdowa zieleń, jasne drogi główne; tło półprzezroczyste
  radarTheme:{
    day:{land:'#e3e6e8',landOpacity:.94,road:'#b3bcc6',mainRoad:'#ffffff',casing:'#8d98a4',water:'#a3cbe2',building:'#cdd3d9',park:'#bddbc3',route:'#d81b72',routeCasing:'#ffffff'},
    night:{land:'#0b0f1c',landOpacity:.86,road:'#4a5268',mainRoad:'#aab2c8',casing:'#04060e',water:'#101b33',building:'#151b2c',park:'#10172a',route:'#ff4fa8',routeCasing:'#1a0612'}
  },
  // widok 2D dużej mapy (klucze to ustawienia stylu Mapbox Standard)
  map2d:{colorLand:'#141b33',colorRoads:'#6f7a99',colorTrunks:'#e8ecfa',colorMotorways:'#ffd23f',colorBuildings:'#2b3354',colorGreenspace:'#0f8a6d',colorWater:'#0f4c75',
    colorCommercial:'#1b2340',colorIndustrial:'#1a2036',colorEducation:'#1d2645',colorMedical:'#261f40',colorRoadLabels:'#f4f6ff',colorPlaceLabels:'#ffffff'},
  // nocą bez zieleni i żółci: tylko grafit i granat, żeby trasa była najjaśniejsza
  map2dNight:{colorLand:'#0e1322',colorRoads:'#4a5268',colorTrunks:'#aab2c8',colorMotorways:'#c3c9da',colorBuildings:'#1f2639',colorGreenspace:'#121a2c',colorWater:'#12213d'}
};
