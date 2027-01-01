# Vehicle model attribution

The selected vehicle asset is **Spectral GT RS** by JaronKBragg7337.

Source repository: https://github.com/JaronKBragg7337/spectral-gt-rs
Source file: `spectral_gt_rs_game_ready.glb`
License stated by the source project's README: **CC0 1.0 Universal**.
License text: https://creativecommons.org/publicdomain/zero/1.0/

The browser scene currently tries the upstream raw GLB first. The intended self-hosted path is `./assets/car.glb`; the binary has not yet been copied into this repository because the connected GitHub file-write endpoint rejected the 4.69 MB binary payload. Do not treat the local asset as present until `assets/car.glb` appears in the repository.

# Material textures

`assets/materialy.jpg` is derived from ten ambientCG materials (https://ambientcg.com), licence **CC0 1.0 Universal** (https://docs.ambientcg.com/license/):
PaintedPlaster017, Plaster003, Bricks059, Bricks101, Concrete034, RoofingTiles012A, Asphalt031, Asphalt025C, PavingStones070, Grass001.
Only brightness and height were kept, scaled to 512 x 512; colours come from map data. Rebuild: `scripts/materialy.py`.

# Building roofs

The `polska-dachy` branch is derived from GUGiK "Modele 3D budynków" LoD2 (2017), https://www.geoportal.gov.pl, licence **CC BY 4.0**. Changes: only roof surfaces kept, converted to WGS84, rounded to 10 cm, split into map tiles.

# Trees

`dane/drzewa` is derived from GUGiK "Modele 3D drzew" LoD1 (2023), https://www.geoportal.gov.pl, available free of charge for any use. Changes: only position, height and crown radius kept, split into map tiles.
