# AI log — Adil

## 2026-11-30 · Stage 1: match flow (server, shared, tests)

- Asked: phases LOBBY→BRIEFING→VOTE→ROOM(countdown/play/result)→ELIMINATION→VOTE|FINAL→ENDED, random teams with bye, 20 s vote, 30 s key-press minigame, spectators, GET /api/matches/:id/result, bot tests.
- Done: pure `MatchFlow` engine (seedable RNG), schema fields, `match:start|vote|press` messages validated with Zod, in-memory result store + endpoint, 8 engine tests + 2 networked bot tests (17/17 pass), build/lint/typecheck/boundaries/e2e green.
- Failed/notes: e2e first failed only because Playwright Chromium was not installed (installed it). No death/mansion code or "start in mansion" dev flag exists in this repo yet, so nothing to keep there. Results are in memory (lost on restart).

## 2026-11-30 · Stage 2: match overlays (client)

- Asked: keyboard-friendly, high-contrast DOM overlays for phase banner, vote buttons with countdown, spectator label and winner screen.
- Done: `MatchOverlay` (keys 1-3 to vote, Space to play, Enter/Tab on buttons, aria-live banner), `NetworkClient` flow snapshot + `match:*` senders, spectator avatars hidden and their movement frozen. Build, lint, typecheck, 17 unit tests, e2e and boundaries green; full match played in two Chromium pages.
- Failed/notes: only console warnings were GPU ReadPixels stalls caused by headless screenshots. No 3D assets added (needs licence review first).

## 2026-11-30 · Stage 3: GLB/glTF props with CC0 assets

- Asked: glTF loader, CC0 test assets, CREDITS.md; commit locally, do not push.
- Done: 7 Poly Haven CC0 models (1K, 6.1 MB) in `client/public/models`, lazy `loadProps` with floor/ceiling anchoring and frozen meshes/materials, manifest in `props.ts`, CREDITS.md. Build, lint, typecheck, 17 unit tests, e2e and boundaries green; props checked by screenshot.
- Failed/notes: Vite dev returned 504 "Outdated Optimize Dep" for the lazy loader import, fixed with `optimizeDeps.include`. Glass transmission caused warnings and extra GPU cost, so it was stripped from 2 models. The lazy glTF chunk is ~236 kB gzip.
