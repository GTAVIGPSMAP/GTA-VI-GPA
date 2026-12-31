// Jedno miejsce, w którym opisane jest, co jest w wersji FREE, a co w PRO. Reszta kodu pyta tylko has('nazwa').
// Zasada: wszystko, od czego zależy bezpieczna jazda (trasa, pasy, ronda, limity, fotoradary, głos, STOP i kierunkowskazy), jest zawsze we FREE.
export const FLAGS={
  //  flaga            FREE   PRO   opis na karcie PRO (null = nie pokazujemy)
  route:            [true, true, 'Trasa, głos, pasy, ronda, korki i limity prędkości'],
  radar:            [true, true, 'Radar i widok 2D/3D'],
  alerts:           [true, true, 'Fotoradary, odcinkowe pomiary, wypadki, roboty i ostre zakręty'],
  truck:            [true, true, 'Tryb ciężarówki: wymiary, zakazy, przerwy i parkingi'],
  reports:          [true, true, 'Zgłoszenia na drodze i szybsza trasa w czasie jazdy'],
  search:           [true, true, 'Wyszukiwanie adresów i sklepów'],
  parking:          [true, true, 'Zapamiętane miejsce parkowania'],
  blocks:           [true, true, 'Bryły budynków i mosty 3D'],
  roofs:            [false,true, 'Dachy, attyki, kominy i elewacje z oknami'],
  chimneys:         [false,true, null],
  facades:          [false,true, null],
  ao:               [false,true, null],
  bridgeDetail:     [false,true, 'Filary, balustrady i skarpy najazdów'],
  roofPhoto:        [false,true, null],
  signs:            [false,true, 'Szyldy i barwy sklepów'],
  photo:            [false,true, 'Zdjęcie lotnicze terenu'],
  weather:          [false,true, 'Pogoda na żywo: chmury, deszcz, mokry asfalt'],
  carDetail:        [false,true, 'Lakier z odbiciami i przechyły auta'],
  corridor:         [false,true, 'Postoje po trasie z czasem nadkładu'],
  brandRadar:       [false,true, null],
  stealth:          [false,true, 'Tryb nocny bez rozpraszaczy'],
  prefetch:         [false,true, 'Wczytywanie okolicy z wyprzedzeniem'],
  ar:               [true, true, 'Strzałki w kamerze dla pieszych'],
  arPlus:           [false,true, 'Pełne AR: znaki 3D, odjazdy i podpisy w kamerze, chodniki, droga do auta'],
  curbs:            [true, true, 'Krawężniki, strzałki na pasach, sygnalizatory i bariery z mapy'],
  glass:            [true, true, 'Tryb „Czysta szyba”: tylko trasa, manewr i prędkość'],
  asphalt:          [false,true, 'Koleiny, mokry asfalt i odbicia latarni w jezdni'],
  shadows:          [false,true, 'Prawdziwe cienie słońca od drzew, budynków i auta'],
  retro:            [false,true, 'Znaki i bariery odbijające światła auta'],
  noise:            [false,true, null], // przęsła ekranów akustycznych; samą bryłę ekranu widać też we FREE
  trees:            [false,true, 'Siedem odmian drzew i ekrany akustyczne z przęsłami'],
  garage:           [false,true, 'Garaż: własne auto ze zdjęciem, siedem innych, kabiny, naczepy i kolory'],
  camera:           [false,true, 'Kamera zależna od prędkości i manewru'],
  offline:          [false,true, 'Paczki budynków, dróg i miejsc na brak zasięgu']
};
export const TIERS=['free','pro'];
export const flagsFor=tier=>Object.fromEntries(Object.entries(FLAGS).map(([k,[free,pro]])=>[k,tier==='pro'?pro:free]));
/** Ustawienia rysowania miasta dla danego zestawu flag. */
export const cityLook=f=>({roofs:f.roofs,chimneys:f.chimneys,facades:f.facades,ao:f.ao,bridgeDetail:f.bridgeDetail,signs:f.signs,asphalt:f.asphalt,retro:f.retro,shadows:f.shadows,noise:f.noise,trees:f.trees});
/** Wiersze porównania: [opis, FREE, PRO]. */
export const compare=()=>Object.values(FLAGS).filter(r=>r[2]).map(([free,pro,text])=>[text,free,pro]);
