# Android (szkielet)

Nie był jeszcze kompilowany. Przed budową: zamień `pl.example` na własną domenę i rozstrzygnij silnik mapy (regulamin Mapboxa dopuszcza w aplikacjach mobilnych tylko mobilne SDK).

1. `npm install`, `npm run www`, `npx cap add android`
2. W `android/variables.gradle` ustaw `compileSdkVersion` i `targetSdkVersion` na co najmniej 36
3. Skopiuj pliki z `native/` do pakietu aplikacji, wklej fragment manifestu, zarejestruj wtyczkę
4. `npm run sync`, potem w Android Studio podpisany plik `.aab`

Kluczy podpisu i tokenów nie dodawaj do repozytorium.
