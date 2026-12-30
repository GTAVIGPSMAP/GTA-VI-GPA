@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title Budynki GUGiK 2024
echo Pobieram modele budynkow GUGiK z 2024 roku dla wojewodztwa slaskiego (36 plikow).
echo Zapisze je w folderze "gugik-2024" obok tego programu.
echo Mozesz przerwac i uruchomic ponownie: gotowe pliki zostana pominiete.
echo.
where curl >nul 2>nul || (echo Brakuje programu curl. Potrzebny jest Windows 10 lub nowszy. & pause & exit /b 1)
cd /d "%~dp0"
if not exist gugik-2024 mkdir gugik-2024
set /a ok=0, zle=0
for %%p in (2401 2402 2403 2404 2405 2406 2407 2408 2409 2410 2411 2412 2413 2414 2415 2416 2417 2461 2462 2463 2464 2465 2466 2467 2468 2469 2470 2471 2472 2473 2474 2475 2476 2477 2478 2479) do (
  if exist "gugik-2024\%%p.zip" (
    set /a ok+=1
  ) else (
    echo Powiat %%p
    curl -fL --connect-timeout 30 --retry 4 --retry-delay 10 --progress-bar -o "gugik-2024\%%p.czesc" "https://opendata.geoportal.gov.pl/InneDane/Budynki3D/LOD1/2024/24/%%p.zip"
    if errorlevel 1 (
      del "gugik-2024\%%p.czesc" 2>nul
      echo   Nie udalo sie.
      set /a zle+=1
    ) else (
      ren "gugik-2024\%%p.czesc" "%%p.zip"
      set /a ok+=1
    )
  )
)
echo.
echo Gotowe: !ok! z 36, nieudane: !zle!
if !zle! gtr 0 echo Uruchom program jeszcze raz, sprobuje pobrac brakujace pliki.
pause
