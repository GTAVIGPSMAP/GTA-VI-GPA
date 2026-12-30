# Budynki 3D: źródła, cache, elewacje

```
buildings/
  index.js                 createBuildings(): wybór źródła, limity czasu, opis do ramki debug
  providers/geoportal.js   gotowe kafle z danych GUGiK (obrys + wysokość z lidaru)
  providers/overture.js    Overture Maps: fragmenty jednego pliku PMTiles, cała Polska
  pmtiles.js, mvt.js       czytnik pliku i kafli wektorowych
  providers/osm.js         budynki z odpowiedzi Overpass (bez dodatkowego zapytania)
  providers/mapbox.js      budynki z kafli już wczytanych do mapy
  merge.js                 geometria z Geoportalu + opisy z OSM
  cache.js                 RAM (LRU) + IndexedDB
  tiles.js, net.js         format kafla, fetch z limitem czasu
facade.js                  tekstury elewacji i materiał
scripts/budynki.py         paczka powiatu z Geoportalu -> kafle
data/budynki/              manifest.json + <wersja>/<x>/<y>.json
```

## Dostawca

```js
load(origin, {radius, elements, features}) -> {buildings, covered, partial, note}
// budynek: {id, ring:[[lon,lat]...], h, levels, kind, measured, tags, src}
```

`auto`: Geoportal + opisy OSM → OSM + Overture (wysokości i brakujące budynki) → Overture → Mapbox. Każdy dostawca ma limit 9 s.
W adresie: `&bsrc=geoportal`, `&bsrc=overture`, `&bsrc=osm`, `&bsrc=mapbox` wymusza jedno źródło, bez zastępstwa.

## Cache: IndexedDB `navBuildings`, wersja 1

| Magazyn | Pola | Uwagi |
|---|---|---|
| `data` | `key`, `data` | treść kafla albo tekst odpowiedzi Overpass |
| `meta` | `key`, `size`, `used`, `expires` | indeks `used`, do sprzątania |

| Klucz | Ważność |
|---|---|
| `gp/manifest` | 1 dzień |
| `gp/<wersja>/<x>/<y>` | 90 dni |
| `osm/<lon>/<lat>` | 14 dni |
| `ov/plik`, `ov/<wersja>/spis/<n>` | 14 dni |
| `ov/<z>/<x>/<y>` | 30 dni |

Limit 60 MB (`CONFIG.buildings.cacheMB`), wypadają najdawniej używane. Przeterminowany wpis służy jeszcze 30 dni, gdy nie ma sieci.

## Nowy powiat

1. geoportal.gov.pl → Dane do pobrania → Topografia → Modele 3D budynków → LoD1, wskaż powiat.
2. BDOT10k tego powiatu w GeoPackage (rodzaj budynku, kondygnacje; opcjonalnie).
3. `python3 scripts/budynki.py --lod1 PACZKA.zip --bdot 2405_GPKG.zip --wersja 2026-12 --srodek 18.67,50.22`
4. Wyślij `data/budynki` do repo.

Dla całej Polski kafle powinny leżeć poza repo (np. Cloudflare R2): wystarczy zmienić `CONFIG.buildings.base`.
Adres musi pozwalać na CORS. Źródło danych: GUGiK, geoportal.gov.pl.

## Dachy, elewacje i LOD

| Moduł | Rola |
|---|---|
| `roofs.js` | `pitchedRoof(ring, u, opts)` → połacie, szczyty, okapy, kalenice; `inset()` do attyki |
| `facade.js` | tekstury (24 warstwy 768×256) i jeden wspólny shader ścian i dachów |
| `city.js` | dobór dachu, kominy, lukarny, latarnie, kawałki LOD |
| `drive-ui.js` | etapy HUD-u, pasy, korki, radar, ostrzeżenia (bez DOM, z testami) |

Dach: obrys prostokątny (także L, T, U) → dwu- lub wielospadowy z koszami; wypukły nieregularny → wielospadowy;
reszta i bloki → płaski z attyką. `roof:shape` z OSM ma pierwszeństwo. Każda bryła ma strop, więc nie ma dziur.

Kanały tekstury: R albedo i zapieczone cienie, G maska ściany, B maska szyby, A emisja wnętrza okna.
Shader: słońce, światło otoczenia, AO przy gruncie, 6 najbliższych latarni, odbicie nieba w szybie, losowe okna z paralaksą.

LOD (`CONFIG.lod`): detale do 190 m, a gdy klatka trwa ponad 38 ms, kolejno 120 i 70 m; dachy upraszczane od 400 m;
latarnie oświetlają ściany do 75 m; kawałki po 90 m.

## Dane GUGiK w aplikacji (v54)

- Gałąź `dane-gugik`, wersja `eubucco-0.2`: całe śląskie, 1 260 316 budynków, 14 129 kafli, 99 MB. `CONFIG.buildings.base` wskazuje tę gałąź.
- Serwer Geoportalu nie odpowiada na połączenia z GitHuba, dlatego modele LoD1 bierzemy z bazy EUBUCCO v0.2 (ODbL) i zostawiamy tylko wpisy z `geometry_source` i `height_source` = `gov-poland`. Wartości `estimated` odrzucamy.
- Wysokość to mediana pomiaru z lotu dla całego obrysu, więc wieże i kominy wypadają za nisko. Brak liczby pięter: od v59 budynek powyżej 11,5 m ze zmierzoną wysokością dostaje piętra wyliczone co ok. 3,1 m (`CONFIG.heights.windowsFromHeight`, przełącznik w menu).
- Kolejny region: Actions → Budynki GUGiK, kod NUTS 2 (np. PL21). Dokłada się do istniejących.
- `scripts/budynki.py` nadal działa dla paczek pobranych ręcznie z Geoportalu.

### Wydanie 2024 (nakładka)

Paczki LoD1 2024 pobiera się z polskiego łącza (`narzedzia/pobierz-gugik-2024.bat` albo Safari). `scripts/budynki.py` zamienia je na kafle, a `scripts/nakladka.py` nakłada na dane kraju: osobny katalog `gugik-2024-N` i wpis `nowe` w `manifest.json`. Surowe kafle 2024 są na gałęzi `gugik-2024`. Gotowe: 2466, 2405, 2408, 2412, 2413, 2462, 2472, 2473, 2478. Od v57 aplikacja czyta gałąź `polska-budynki` (cały kraj, ok. 14 mln budynków); ponowne uruchomienie „Cała Polska” kasuje nakładkę, trzeba ją nałożyć jeszcze raz.
