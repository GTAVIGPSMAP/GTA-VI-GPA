# FREE i PRO

Zasada: wszystko, od czego zależy bezpieczna jazda, jest we FREE. PRO to wygląd i wygoda.

## Pliki

| Plik | Rola |
| --- | --- |
| `features.js` | jedyna lista flag FREE/PRO i opisów na kartę |
| `entitlements.js` | kto ma PRO: podpisany dokument, ważny 7 dni bez sieci |
| `pro-ui.js`, `assets/pro/` | karta porównania, zakup, paczki regionów |
| `platform.js`, `android/native/ProBillingPlugin.kt` | most do Google Play Billing 9 |
| `worker/billing.js` | sprawdza zakup w Google, akceptuje go i podpisuje PRO |
| `regions.js`, `scripts/osm_kafle.py`, `.github/workflows/osm-kafle.yml` | własne kafle OSM zamiast Overpassa, paczki |
| `city.js` (`look`), `car.js` (`setDetail`), `places.js` | poziomy wyglądu sterowane flagami |

## Przepływ zakupu

1. Sklep oddaje aplikacji token zakupu.
2. `worker/billing.js` pyta Google o stan subskrypcji i akceptuje zakup (bez tego Google zwraca pieniądze po 3 dniach).
3. Serwer podpisuje dokument PRO dla tej instalacji (ES256), najwyżej na 7 dni.
4. Aplikacja sprawdza podpis kluczem publicznym. Brak sieci zostawia PRO do końca ważności; zwrot lub wygaśnięcie wraca do FREE dopiero po zakończeniu jazdy.

## Wydanie do sklepu

1. `CONFIG.release=true`: publiczny Overpass wyłączony, znika przełącznik podglądu.
2. `CONFIG.billing.url` i `publicKey`; na serwerze sekrety `GOOGLE_SA`, `SIGN_KEY`, zmienne `PACKAGE`, `PRODUCTS`, `ORIGINS=https://localhost`, powiązanie `LIMIT`.
3. `CONFIG.services.*` na własne adresy (kafle, wyszukiwarka, autobusy, pogoda).
4. Zmiana nazwy repozytorium: stara nazwa jest jeszcze w dwóch adresach w `config.js`.

## Wersja 41: nowe flagi

| Flaga | FREE | PRO |
|---|---|---|
| `curbs` | krawężniki, strzałki, linie zatrzymania, sygnalizatory, bariery, znaki | to samo |
| `glass` | „Czysta szyba” | to samo |
| `asphalt` | ziarno, łaty, starta farba | dodatkowo koleiny, mokra jezdnia, odbicia latarni |
| `retro` | znaki o stałej jasności | odblask w snopie reflektorów, punkty odblaskowe na barierach |
| `noise` | ekran akustyczny jako prosta bryła | słupy, przęsła, przezroczysta góra |
| `trees` | 3 kształty | 7 kształtów |
| `camera` | stały kadr | kadr zależny od prędkości i manewru |
