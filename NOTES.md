# Island Cases — Premium Pass notes

Working notes for the `feature/premium-pass` branch: audit, decisions, plan and status.
Gameplay text in the game stays in Spanish (the players are Spanish students and the
existing UI, tests and docs are Spanish). These notes are in English.

## 1. Audit (start of the pass)

### What exists

| Area              | State                                                                                                                                                                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack             | npm workspaces: `shared` (pure TS), `server` (Express 5 + Colyseus 0.18, Zod), `client` (Vite 8, React 19, Babylon 9, Colyseus SDK). Vitest, Playwright, ESLint, Prettier, dependency-cruiser. CI promotes `adil`/`ramon` → `pruebas` → `main`.                                                                   |
| Island            | Circular island (radius 38) built from flat cylinders, Kenney Nature Kit trees/rocks/flowers (instanced, CC0), wooden dock, warehouse, sand paths. Spawn plaza at (-7, -24), 14 m south of the front door.                                                                                                        |
| Mansion           | 11 rooms on a 44×20 m footprint (hall, library, game room, dining room, kitchen, corridors, bedrooms, gallery, office...), procedural walls, animated doors (E to open, server-authoritative), Poly Haven props, fireplace particles, paintings. Only the active room renders its details (good for performance). |
| Netcode           | Server-authoritative movement at 20 Hz with shared `applyMovement` used for client prediction; AABB collisions shared between client and server. Reconnection with `onDrop`/`onReconnect`.                                                                                                                        |
| Lobby             | Players auto-paired by join order. "Ready" = standing inside the start room. 3 s countdown.                                                                                                                                                                                                                       |
| Match flow        | `MatchFlow`: LOBBY → BRIEFING → VOTE (3 of 4 placeholder ids) → ROOM (**spacebar mashing**) → ELIMINATION → FINAL. Splits survivors into **2 random teams every round**, ignoring the lobby pairs. Results JSON at `/api/matches/:id/result`.                                                                     |
| Death / spectator | A clue (guest book) triggers a fatal event; dead players fall over and the camera follows a teammate. No free camera.                                                                                                                                                                                             |
| Menus / cards     | Start card, lobby list, dossier, hub panel, `MatchOverlay` (plain buttons for vote, scores, winner name). Georgia serif.                                                                                                                                                                                          |
| Audio             | 3 Incompetech tracks (CC-BY) switched per room; synthesized fire, door and clue sounds.                                                                                                                                                                                                                           |
| Tests             | 83 unit tests, 1 two-player Playwright E2E, server bot test.                                                                                                                                                                                                                                                      |

### What is weak

1. **Camera pitch is locked** (`CAMERA_FIXED_BETA`): you can only turn left/right. Combined with a near-black
   sky, dense fog (`0.035` exp2) and a flat box mansion with no facade, **the mansion entrance is hard to find**
   (reported by the user). The front door is also closed and needs `E`.
2. **Two competing state machines** (`phase` WAITING/COUNTDOWN/PLAYING and `flowPhase`), two notions of team
   (`team` vs `flowTeam`) and two notions of death (`alive` vs `flowStatus`).
3. **No real games**: the only minigame is spacebar mashing. No arenas, no bots, no solo mode.
4. Teams formed in the lobby are thrown away each round.
5. No host/guide, no results with stats, no free-fly spectator, no feedback (shake, flashes, particles, stingers).
6. Visuals: no post-processing, no shadows on characters, no glow, flat island, capsule characters.
7. UI: functional but not cohesive; mixed sizes, no animation, no vote "game show" feel.
8. A fatal clue in the entrance hall kills players during what should be the safe intro.

## 2. Decisions

- **Keep the stack and architecture.** No rewrite: the mansion, island, doors, props, prediction and collision
  code are kept. The match logic is replaced by a single round director because the old one could not express
  pairs, bots or physical games.
- **One state machine** on the server: `LOBBY → INTRO → BRIEFING → VOTE → ROOM_INTRO → ROOM_PLAY → ROOM_RESULT → (VOTE | FINAL)`.
- **Pure simulation core** (`server/src/game/`): the director and the six games work on plain objects with an
  injectable RNG, so complete matches with bots run headless in unit tests in milliseconds. `MatchRoom` only
  adapts Colyseus messages and mirrors the simulation into the schema.
- **Teams of 2 formed in the lobby.** Click a team to join it. A player alone at start gets an **AI partner**.
  The host chooses how many pairs play (default 8 pairs = 16 players); empty pairs are filled with bots, so
  1 human + bots is a full game.
- **Team rule**: a player who dies stays dead (spectator). A team is out when both members are dead. Some games
  let partners **revive** each other. If every remaining team dies in the same room, the team whose last member
  fell last is spared (no "nobody wins" rounds).
- **Winner**: last team standing. If more than one team survives the 4th room, the team with the highest total
  score wins (score = 100 per room survived per player + game points + 25 per revive).
- **Rooms are separate arenas** reached through a fade transition from the entrance hall. Each arena is styled as
  a mansion room with its own lighting. Reason: the existing rooms are 6×10 m, far too small for 20 players,
  and changing them would break the mansion layout the other developer built.
- **Front door permanently open**, gathering point moved to the entrance hall (directly behind the door).
- **Camera**: free pitch with the mouse (limited so the camera never goes under the floor), wider zoom range.
- **Slow motion** cannot slow an authoritative multiplayer server, so it is a client-side effect: animation time
  scale, desaturation and chromatic aberration pulse for ~0.8 s on eliminations near you.
- **Audio**: UI clicks, countdown beeps, stingers and whooshes are synthesized with Web Audio (no asset, no
  licence issue). Music uses Incompetech (CC-BY, credited).
- **Clues** stay as optional lore collectibles in the mansion, but the guest book is no longer lethal.
- **Durations** (tuned with `server/src/tools/balance.ts`, 30 simulated matches): intro ≤75 s (ends early when
  every human reaches the hall), briefing 32 s (skippable), vote 22 s, room intro 9 s, rooms 120–150 s, round
  result 9 s, finale 60 s then back to the lobby. A full solo match with bots takes 8–12 min; with humans who
  explore first, 12–16 min. Inside the 20/25-minute budget.
- **Camera bounds**: the camera never leaves the room you are in (arena shell or mansion room). The briefing
  uses a short cinematic camera on the host instead of the player.
- **Name tags** only for players within 8 m and never during crowded phases (briefing, vote); your partner's
  tag is always visible and marked "TU PAREJA".
- **One font family**: Josefin Sans (OFL), self-hosted in `client/public/fonts/`.
- **Dev flags** (server env, ignored in production): `SPAWN_IN_MANSION=1` starts lobby players in the
  entrance hall; `FORCE_GAME=red-light,throne` forces the room order; `MATCH_TIME_SCALE=0.3` shortens all
  timers (used by the E2E test).
- **Characters** (option C, "máscara y uniforme"): Quaternius Universal Base Characters + Universal
  Animation Library (CC0, Standard), merged into one 0.9 MB GLB (12.6 k triangles, 4 clips). Built from
  `assets/incoming/` (git-ignored) with glTF-Transform in a scratch folder: hair/eyes dropped, dark uniform as
  vertex colours, 1K WebP. Scaled to `PLAYER_HEIGHT` (1.80 m). Mask, eye rims, shoulder bands, epaulettes
  and the back number are procedural and parented to bones using the bind matrices (the rig's node rest pose
  differs from its bind pose). Accent meshes are instances of one source per team colour; back numbers come
  from one shared atlas (1–20 = team × 2 + member). 20 animated characters: 60 fps. If the GLB fails, the
  procedural top-hat body is used. The host stays procedural and taller (2.33 m) on purpose.
- **Mansion exterior** is procedural (`buildExterior.ts`): stone plinth, plaster skin, gold belt course, lit
  windows (1 in 5 upper windows dark), hip slate roofs, smoking chimneys and a columned portico with a lit
  "BLACKWOOD" sign, lanterns and a warm wash light, so the entrance is obvious from the spawn. Exterior lights
  and smoke switch off when you are not on the island.
- **Sky**: procedural dome (gradient, 1,400 seeded stars) and a billboard moon, unaffected by fog.
- **Host** stays procedural on purpose (masked game-show host). The host role in the lobby moves to a connected
  player when the host drops (it used to stay with the disconnected seat and block the start).
- Phases 2 and 3 were committed together: the round director, the bots and the six games share one simulation
  core and do not compile apart.

## 3. The six games

| Id            | Card | Title                | Summary                                                                                                        | Team mechanic                                                                      |
| ------------- | ---- | -------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `last-tile`   | ♠    | La Última Baldosa    | Floor of tiles over a void. Rings and random tiles flash and fall. Survive the time.                           | —                                                                                  |
| `red-light`   | ♣    | El Retrato Observa   | Cross the gallery. Move while the portrait looks at you and you die.                                           | Walking next to your partner gives +20 % speed.                                    |
| `suit-memory` | ♦    | Memoria de Palos     | Tiles show card suits, then hide them. Stand on the called suit before the rest fall.                          | —                                                                                  |
| `clock-sweep` | ♥    | Las Agujas del Reloj | Giant clock: jump over the sweeping hands.                                                                     | A hit player is **downed**; the partner revives by standing next to them.          |
| `throne`      | ♠    | El Trono             | King of the hill on a platform over a void; shove (E) rivals off. Bottom half of teams by score is eliminated. | Team score.                                                                        |
| `black-card`  | ♥    | La Carta Negra       | Hot potato: the black card burns its holder when the fuse ends. Tag someone to pass it.                        | You cannot pass it to your partner, but your partner can **take** it from you (E). |

## 4. Plan (phases)

1. Audit and plan (this file).
2. Core loop: lobby teams, solo bots, intro, host briefing, vote, round manager, results.
3. The six games (server simulation + bot AI + client arenas).
4. Island, mansion facade, lighting, assets, credits.
5. UI/UX redesign and audio polish.
6. Testing and bug fixing.

## 5. Status

- **Phase 1** — done.
- **Phases 2–3** — done. Lobby with pairs, AI partners and bot fill; intro on the island; host briefing; game-show
  vote with live tallies and random tiebreak; room intro; six games with bot AI; round results; deaths with
  spectator camera (follow / free); finale with ranking, highlights and replay. Headless tests play full matches
  and every room with 20 players; the E2E test plays a 2-human match end to end in Chromium.
- **Phase 4** — done. Mansion facade and entrance, night sky and moon, animated CC0 characters tinted per team,
  path lanterns moved off the entrance path.
- **Phase 5** — done. Redesigned UI in one font family (Josefin Sans), game-show vote and results screens, host
  voice, synthesized SFX for every event (including tile crack/fall in La Última Baldosa), phase music, a spawn
  camera that frames the portico, and `npm start` serving the built client on port 2567 (one command, LAN-ready).
- **Phase 6** — done. All six rooms played in the browser (forced orders with `FORCE_GAME`), a full match to the
  results screen with no console errors, 60 fps with 16 animated avatars, production build on :2567. Fixes: name
  tags fade near the camera, the results buttons stay visible on short screens, the host voice is an ElevenLabs
  recording synced to the subtitles (briefing 38 s, skippable).

### Missing / fallbacks

- The mansion facade is procedural instead of a downloaded model: it has to match the existing walls, rooms
  and server collision exactly, which a stock model would not.
- The host NPC has no rigged model (procedural by design).

## 6. Rough edges and TODO (priority order)

1. Bots are competent but predictable (straight-line paths, no feints); smarter throne and black-card play.
2. One body for everyone; the female base body is in the pack and could be offered per player.
3. Mansion interior rooms reuse a small prop set; more Kenney furniture would sell the 1954 setting.
4. Network: no client-side interpolation tuning for poor Wi-Fi; test on the school network before showing it.
5. The host voice only covers the briefing; room intros still use subtitles only.
6. No persistent scoreboard between matches (SQLite with `better-sqlite3` is the planned store).
7. Mobile and gamepad input are not supported.

## 7. Playtest fixes (`feature/playtest-fixes`)

- **La Última Baldosa**: 90 s max; the room closes when ~40–50 % of the starting players have fallen
  (`lastTileFallCap`), with a 2.5 s "¡Basta! La sala se cierra" notice and a live fallen counter.
- **La Carta Negra**: the wave deal used a biased `sort(() => rng() - 0.5)` that gave the card to the first
  joiners (the humans) in ~36 % of waves instead of ~20 %. Now Fisher–Yates plus "fewest deals first".
  `server/src/tools/blackCardSim.ts` measures survival per strategy (`npx tsx src/tools/blackCardSim.ts 80`):
  a human-like rule follower survives ~60 % (57 % before). A 2-line rule hint shows for the first 14 s.
- **El Trono**: 70 s, three circle stages that shrink and move (`THRONE_STAGES`, rotated by a random quadrant),
  4 s warning ring, continuous scoring (2/s alone, 1/s shared), live ranked score bars.
- **Spectator**: the free camera re-anchors to the active arena (or the survivors in the hall) via
  `freeCameraAnchor`; "Volver a jugador" button and F key label.
- **Characters**: option C implemented (see Decisions). Proposal sheet `docs/character-options/options.png`,
  final check `docs/character-options/final.png` (two pairs at 16 m + back close-up).
- **E2E join fix**: the 2-browser test failed at the lobby join because the second SwiftShader page took longer
  than Colyseus' default 15 s seat reservation to open its WebSocket, so its join hung. `MatchRoom` now reserves
  seats for 60 s (also helps slow school laptops). The E2E passes locally again (2.2 min).
