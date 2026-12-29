# Architektura warstwy jazdy (v29)

| Moduł | Rola |
|---|---|
| `car.js` | bryła auta, lakier (clearcoat + odbicia pory dnia), światła, koła, cień: `makeCar()`, `update()` |
| `places.js` | miejsca i marki: „Po trasie”, piny, radar, karta, galerie |
| `core/src/brands/registry.ts` → `vice/` | BrandRegistry: marki, kolory, monogramy, ikony zastępcze |
| `prefetch.js` | punkt wyprzedzenia, kolejka okolic przed autem |
| `trail.js` | ślad przejazdu i wykrywanie parkowania |
| `drive-ui.js` | etapy HUD, pasy, korki, radar, kierunkowskaz, cofanie |
| `city.js`, `facade.js`, `trees.js` | budowa miasta w kawałkach, wyrastanie nowych obiektów, elewacje, drzewa |

## Synchronizacja świateł

`updateNav()` → `signalFor()` → `signalNow` → `car.update({signal, blink})` i `body[data-blink]` (strzałka w karcie).
STOP: spadek prędkości albo postój w czasie prowadzenia. Cofanie: `createReverse()` (nagłe odwrócenie kursu przy wolnej jeździe).

## Pojawianie się budynków

1. `leadPoint()` wysuwa środek miasta przed auto (do 250 m), `prefetcher` pobiera 2–4 następne okolice do IndexedDB.
2. Cechy domów i drzew losuje pozycja w świecie, więc przebudowa niczego nie zmienia.
3. `city.seen()` mówi, co było już widać; reszta wyrasta w 280 ms, detale przenikają w 220 ms.
4. Budowa: 6 ms na klatkę, w zakręcie 3 ms (`CONFIG.lod`).

## Cache

| Klucz | Treść | Ważność |
|---|---|---|
| `osm2/<lon>/<lat>` | okolica z Overpass | 14 dni |
| `poi/<lon>/<lat>` | miejsca w pobliżu | 7 dni |
| `poi/trasa/<skrót>` | korytarz trasy, 26 km | 7 dni |
| `al/<skrót>` | fotoradary i przejazdy | 7 dni |

Ślad (`viceTrail`) i parking (`vicePark`) są tylko w localStorage telefonu.

## Tokeny HUD (`ui.css`)

`--ui-bg`, `--ui-bg-2`, `--ui-line`, `--ui-text`, `--ui-muted`, `--ui-accent`, `--ui-cyan`, `--ui-warn`, `--ui-over`, `--radar-w`, `--radar-h`, `--radar-frame`, `--radar-glass`, `--radar-cone`; tryb cichy: `body.quiet`.

## Logotypy

`assets/brands/<id>.svg` + wpis w `assets/brands/index.json`. Bez pliku: monogram marki → inicjały galerii → ikona kategorii.
