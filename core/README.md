# Nawigacja 3D – rdzeń nawigacji (szkielet)

TypeScript bez zależności od przeglądarki i mapy. Mapa (`../mapbox.html`, przez `../limit.js`) używa na razie licznika z limitem i pinezek marek. Po zmianie w `src` uruchom `npm run build` (wynik: `../lib/`).

```bash
npm test        # Node 22.6+
npm run check   # wymaga tsc
```

## 1. Architektura

| Warstwa | Katalog | Odpowiada za | Zależy od |
|---|---|---|---|
| Kontrakty | `src/contracts` | trasy, pasy, alerty, marki, POI | – |
| Silnik GPS/routingu | `src/nav`, `src/routing`, `src/geo.ts` | tracker, dead reckoning, stany, alternatywy, objazdy | kontrakty |
| Stan na żywo | `src/state`, `src/drive` | sesja nawigacji, licznik, alerty | silnik |
| Marki i POI | `src/brands`, `src/poi` | rejestr, godziny, pinezki, karta, klastry | kontrakty |
| UI | `src/ui` | kamera 2D/3D, pasy, korki/roboty, bottom sheet | stan, POI |
| Wygoda | `src/comfort` | głos, parking, podsumowanie | porty |
| Platforma | `src/ports.ts`, `src/offline` | routing, alerty, POI, ceny, Bluetooth, pamięć, cache | adaptery |

Przepływ: `GPS → session.fix() → tracker → maszyna stanów → subscribe() → UI`. `session.tick()` wołaj co ok. 200 ms.
Licznik, alerty, parking i rejestrator trasy dostają te same odczyty; spina je aplikacja.

## 2. Kontrakty danych

Pełne typy: `route.ts` (`Route`, `Maneuver`, `LaneGuidance`, ruch, roboty, limity, tunele), `alerts.ts` (`AlertReport`, `AlertHit`), `poi.ts` (`Brand`, `BrandRegistry`, `BrandedPOI`).
Słownik 21 marek z HEX: `src/brands/registry.ts`, ten sam w JSON: `brands.json`. Nadpisywanie z konfiguracji: `mergeRegistry()`.
`assets/brands/*.svg` to **zastępcze pinezki z monogramem**, nie logotypy.

```json
{ "atAlong": 1250, "showFrom": 400, "lanes": [
  { "directions": ["left"], "valid": false },
  { "directions": ["straight", "right"], "valid": true, "recommended": "right" } ] }
```

```json
{ "id": "police_check-1-u1", "type": "police_check", "position": [18.67, 50.204], "heading": 0,
  "source": "community", "reporterId": "u1", "createdAt": 1, "expiresAt": 3600001, "confirmations": [], "dismissals": [] }
```

TTL: nieoznakowany patrol i auto na poboczu 30 min, kontrola 1 h, dziura 14 dni, fotoradar i odcinek bez wygasania.
Trzy zaprzeczenia (więcej niż potwierdzeń) ukrywają zgłoszenie.

## 3. Maszyna stanów

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> routing: DESTINATION_SET
  routing --> route_preview: ROUTE_READY
  routing --> idle: ROUTE_FAILED
  route_preview --> active_guidance: START
  active_guidance --> rerouting: OFF_ROUTE
  rerouting --> active_guidance: ROUTE_READY / ROUTE_FAILED / BACK_ON_ROUTE
  active_guidance --> tunnel_dead_reckoning: GPS_LOST_IN_TUNNEL
  tunnel_dead_reckoning --> active_guidance: GPS_RESTORED
  active_guidance --> arrived: ARRIVED
  tunnel_dead_reckoning --> arrived: ARRIVED
  arrived --> routing: DESTINATION_SET
```

`CANCEL` z każdego stanu wraca do `idle`. Zdarzenie niepasujące do stanu jest ignorowane.

## 4. Jak to podpiąć do mapy

- **Routing:** adapter `RoutingProvider` na Mapbox Directions (`alternatives`, `steps`, `banner_instructions` → pasy, `annotations=congestion,maxspeed`, `exclude=toll,motorway,ferry`). Tryb `eco` wymaga własnej heurystyki spalania.
- **Kamera:** `cameraPose()` → `map.easeTo()`. Nad rondem pitch spada do 50°.
- **Budynki i ronda:** budynki rysuje warstwa mapy (w obecnej aplikacji Mapbox GL i `city.js`); ronda to manewr `roundabout` z `roundaboutExit`.
- **Korki i roboty:** `trafficGeoJson()` → źródło GeoJSON i warstwa `line`.
- **Pinezki:** `pinSvg()` jako znacznik HTML albo `map.addImage(spriteKey(...))`; klastry `cluster()`.
- **Offline:** `offline/tiles.ts` cache'uje własne dane i kafle z licencją na zapis (np. PMTiles z OSM). Kafli Mapbox nie zapisuj tym mechanizmem; offline Mapbox to funkcja ich SDK mobilnych.

## 5. Założenia [ASSUMPTION]

1. Pierwsza wersja to web (iPhone Safari), później powłoka natywna.
2. Kolory marek są przybliżone.
3. Ceny paliw dostarczy partner, płatne źródło albo kierowcy; nie przyjąłem żadnego darmowego API.
4. Zgłoszenia społecznościowe wymagają backendu (konta, limity, moderacja), którego szkielet nie zawiera (port `AlertsBackend`).
5. Poza PL ostrzeżenia o kontrolach są domyślnie wyłączone; strefy ostrzegawcze we Francji nie są jeszcze zrobione.
6. Niedziele handlowe: ostatnia w styczniu, kwietniu, czerwcu i sierpniu, przed Wielkanocą oraz trzy przed Wigilią. Po zmianie prawa trzeba poprawić `openingHours.ts`. Święta nie są jeszcze uwzględnione w godzinach.
7. Objazd bez `TravelTime` to szacunek (`estimated: true`).
8. Parking: rozłączenie Bluetooth wymaga aplikacji natywnej; w Safari zostaje przycisk „Zaparkowałem”.
9. Komendy głosowe to sam parser tekstu; rozpoznawanie mowy dostarcza platforma.

## 6. Ryzyka – checklista

- [ ] **Bateria:** GPS + 3D + włączony ekran. W web użyj Wake Lock; ogranicz FPS na postoju i cienie; zalecaj ładowarkę.
- [ ] **Tło:** przeglądarka na iPhonie nie daje niezawodnej nawigacji przy wygaszonym ekranie – potrzebna aplikacja natywna.
- [ ] **Dokładność GPS:** odczyty powyżej 60 m są odrzucane; tunele, wysoka zabudowa, równoległe jezdnie i wiadukty wymagają testów w terenie. Dead reckoning działa tylko przy znanym tunelu, maks. 3 min.
- [ ] **Limity API:** Mapbox na token: Directions i Map Matching po 300/min, Geocoding 1000/min (osobno obowiązują płatne progi miesięczne). Publiczny Overpass: ok. 10 000 zapytań i 1 GB dziennie – dla całej Polski przygotuj własne paczki danych.
- [ ] **Token:** ogranicz do domeny aplikacji, nie commituj.
- [ ] **Radary, prawo:** PL – zakazane są urządzenia wykrywające działanie sprzętu kontrolnego (antyradary, art. 66 PoRD); aplikacje z bazą zgłoszeń są powszechnie uznawane za dozwolone. DE – § 23 ust. 1c StVO zabrania kierowcy używać takiej funkcji. TSUE 16.06.2026 (C-188/24, C-190/24): państwo może, pod warunkami, zakazać usługom nawigacji przekazywania informacji o niektórych kontrolach. CH – przyjęty zakaz. Przed wydaniem: opinia prawnika i tabela `REGION_RULES`.
- [ ] **Zgłoszenia, RODO:** lokalizacja i identyfikator kierowcy to dane osobowe – pseudonimizacja, retencja, polityka prywatności. Zgłaszanie tylko głosem lub jednym dotknięciem.
- [ ] **Znaki towarowe:** nazwa marki do opisania miejsca to co innego niż logo w interfejsie. Logotypy wstawiaj dopiero po sprawdzeniu brand guidelines lub uzyskaniu zgody, bez sugerowania partnerstwa. Kolory i monogram też mogą być chronione.
- [ ] **Dane OSM:** widoczna atrybucja „© OpenStreetMap contributors” (ODbL).

## 7. Czego brakuje do produkcji

Adaptery (Mapbox, backend zgłoszeń, POI, ceny), dźwięk i animacja pulsu licznika (model zwraca `beep`/`pulse`), strefy FR, pełna składnia `opening_hours`, integracja z `mapbox.html`, CarPlay / Android Auto (następny etap).
