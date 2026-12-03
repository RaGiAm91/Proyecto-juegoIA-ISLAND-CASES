# Credits

## 3D models

All models are from [Poly Haven](https://polyhaven.com) and released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain, no attribution required).
We credit the authors anyway. Files live in `client/public/models/<id>/` as glTF with 1K textures.

| Model                 | Author(s)             | Source                                       |
| --------------------- | --------------------- | -------------------------------------------- |
| Arm Chair 01          | Kirill Sannikov       | https://polyhaven.com/a/ArmChair_01          |
| Classic Nightstand 01 | Kirill Sannikov       | https://polyhaven.com/a/ClassicNightstand_01 |
| Chandelier 01         | Kirill Sannikov       | https://polyhaven.com/a/Chandelier_01        |
| Gothic Cabinet 01     | Kirill Sannikov       | https://polyhaven.com/a/GothicCabinet_01     |
| Marble Bust 01        | Rico Cilliers         | https://polyhaven.com/a/marble_bust_01       |
| Lantern 01            | Rajil Jose Macatangay | https://polyhaven.com/a/Lantern_01           |
| Magnifying Glass 01   | Nazar Borodavka       | https://polyhaven.com/a/magnifying_glass_01  |
| Boulder 01            | Rico Cilliers         | https://polyhaven.com/a/boulder_01           |

## Textures

Poly Haven, CC0, 1K diffuse maps in `client/public/textures/`:

- Aerial Beach 01 (Rob Tuytel): https://polyhaven.com/a/aerial_beach_01
- Forest Ground 04 (Rob Tuytel, Rico Cilliers): https://polyhaven.com/a/forest_ground_04

## Adding assets

- Only CC0 (Poly Haven, Kenney, Quaternius, ambientCG) or CC-BY with a row in this table.
- No NC (non-commercial) or ND (no-derivatives) licences.
- Prefer 1K textures and keep each model under ~2 MB so the game runs on an 8 GB M1.
- Register the model in `client/src/game/world/props.ts`.

## Modifications

- Lantern 01 and Magnifying Glass 01: removed `KHR_materials_transmission` (too costly for low-end GPUs).
  The magnifying lens now uses plain alpha blending instead.
