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

### Characters

| Model                                                | Author     | Licence | Source                                                 |
| ---------------------------------------------------- | ---------- | ------- | ------------------------------------------------------ |
| Universal Base Characters (Standard), Superhero Male | Quaternius | CC0 1.0 | https://quaternius.itch.io/universal-base-characters   |
| Universal Animation Library (Standard)               | Quaternius | CC0 1.0 | https://quaternius.itch.io/universal-animation-library |

Every player and bot uses `client/public/models/characters/masked-uniform.glb`: the base body with the
library's Idle_Loop, Walk_Loop, Jog_Fwd_Loop and Death01 clips, the skin texture replaced by a dark
uniform baked into vertex colours, textures at 1K WebP. The porcelain mask, team bands and back number
are procedural (Babylon meshes) and attached to the head, upper-arm and chest bones at runtime.

### Island

**Nature Kit 2.1** by [Kenney](https://kenney.nl/assets/nature-kit), CC0 1.0: trees, rocks, grass, flowers,
bushes, stumps, logs, canoes, planks and fences in `client/public/models/nature-kit/` (licence file included).

### Procedural

The mansion facade, roofs, chimneys, portico, sign, sky dome, moon, the six arenas and the host NPC are built in
code (`client/src/game/world/`, `client/src/game/arenas/`). No files, no licence.

## Textures

Poly Haven, CC0, 1K diffuse maps in `client/public/textures/`:

- Aerial Beach 01 (Rob Tuytel): https://polyhaven.com/a/aerial_beach_01
- Forest Ground 04 (Rob Tuytel, Rico Cilliers): https://polyhaven.com/a/forest_ground_04

## Music

All tracks by **Kevin MacLeod** ([incompetech.com](https://incompetech.com)), licensed under
[Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Files live in
`client/public/audio/music/`; the new tracks were re-encoded to 112 kbps to save memory.

| Track               | Used for                    | Source                                                                             |
| ------------------- | --------------------------- | ---------------------------------------------------------------------------------- |
| Investigations      | Entrance hall, lobby        | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Investigations.mp3      |
| Darkling            | Host briefing               | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Darkling.mp3            |
| Hitman              | Vote                        | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Hitman.mp3              |
| Volatile Reaction   | Rooms (intro, play, result) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Volatile%20Reaction.mp3 |
| Impact Prelude      | Finale                      | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Impact%20Prelude.mp3    |
| Bathed in the Light | Mansion rooms               | https://incompetech.com                                                            |
| Chill Wave          | Island, mansion rooms       | https://incompetech.com                                                            |
| Magic Forest        | Mansion rooms               | https://incompetech.com                                                            |

## Sound effects

All sound effects (clicks, countdown beeps, stingers, shots, whooshes, door, clue) are synthesized at runtime
with the Web Audio API in `client/src/game/audio/Sfx.ts`. No audio files, no licence.

## Font

**Josefin Sans** by Santiago Orozco, [SIL Open Font License 1.1](client/public/fonts/OFL.txt), from
[Google Fonts](https://github.com/google/fonts/tree/main/ofl/josefinsans). Self-hosted in `client/public/fonts/`.

## Voice

The host's briefing (`client/public/audio/voice/host-briefing.mp3`) was generated by the team with
[ElevenLabs](https://elevenlabs.io) text-to-speech (voice: Martin Osborne, Polished and Intense) from our own script.

## Adding assets

- Only CC0 (Poly Haven, Kenney, Quaternius, ambientCG) or CC-BY with a row in this table.
- No NC (non-commercial) or ND (no-derivatives) licences.
- Prefer 1K textures and keep each model under ~2 MB so the game runs on an 8 GB M1.
- Register the model in `client/src/game/world/props.ts`.

## Modifications

- Lantern 01 and Magnifying Glass 01: removed `KHR_materials_transmission` (too costly for low-end GPUs).
  The magnifying lens now uses plain alpha blending instead.
