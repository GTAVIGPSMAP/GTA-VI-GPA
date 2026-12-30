// Jedno miejsce, w którym opisane jest, co jest w wersji FREE, a co w PRO. Reszta kodu pyta tylko has('nazwa').
// Zasada: wszystko, od czego zależy bezpieczna jazda (trasa, pasy, ronda, limity, fotoradary, głos, STOP i kierunkowskazy), jest zawsze we FREE.
export const FLAGS={
  //  flaga            FREE   PRO   opis na karcie PRO (null = nie pokazujemy)
  route:            [true, true, 'Trasa, głos, pasy, ronda, korki i limity prędkości'],
  radar:            [true, true, 'Radar i widok 2D/3D'],
  alerts:           [true, true, 'Fotoradary i przejazdy kolejowe'],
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
  offline:          [false,true, 'Paczki budynków, dróg i miejsc na brak zasięgu']
};
export const TIERS=['free','pro'];
export const flagsFor=tier=>Object.fromEntries(Object.entries(FLAGS).map(([k,[free,pro]])=>[k,tier==='pro'?pro:free]));
/** Ustawienia rysowania miasta dla danego zestawu flag. */
export const cityLook=f=>({roofs:f.roofs,chimneys:f.chimneys,facades:f.facades,ao:f.ao,bridgeDetail:f.bridgeDetail,signs:f.signs});
/** Wiersze porównania: [opis, FREE, PRO]. */
export const compare=()=>Object.values(FLAGS).filter(r=>r[2]).map(([free,pro,text])=>[text,free,pro]);
