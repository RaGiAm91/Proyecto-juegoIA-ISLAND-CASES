**primer prompt Adil:**
STANDING RULES (save this section into GEMINI.md in the repo root; create it, or append without overwriting anything already there):

- Project: Island Cases, a browser multiplayer 3D game for a school assignment. Use the stack already in the repo (inspect package.json first); do not change it or add paid services or API keys.
- Match format: up to 16 players, rounds of 2 teams, the losing team is eliminated and spectates, 4 rooms, last survivor wins. The server is authoritative for phases, votes, teams and results; clients only send intent.
- Keep the existing movement, camera, death and mansion work intact. Adapt existing code instead of rewriting it. Keep a dev flag that starts the player inside the mansion.
- Performance matters: it must run on an M1 MacBook with 8GB RAM.
- Work on the current branch, make small commits with clear messages, never force-push or run destructive commands (rm -rf, git reset --hard) without asking me.
- Run builds and tests yourself and report back what you found, not just what you wrote.
- After each task, append a short entry to docs/AI-LOG-adil.md: what was asked, what you did, what failed, how it was fixed.

TASK: build the match flow skeleton.

1. First inspect the repo and tell me in 5-8 lines what already exists (server, rooms, state, client scenes). Then continue unless it conflicts with the plan below.
2. Server (authoritative): phases LOBBY → BRIEFING → VOTE → ROOM (countdown, play, result) → ELIMINATION → back to VOTE, or FINAL → ENDED. Players are alive or eliminated.
3. Teams: each round, split alive players randomly into two equal teams. With an odd count, one random player gets a bye and advances.
4. Vote: alive players vote among 2-3 options drawn from a pool of placeholder game ids. 20-second server timer, no vote counts as abstain, ties broken randomly. Broadcast the result.
5. Placeholder minigame: 30 seconds where each team's score rises when its players press a key. The higher score wins. This only proves the loop.
6. Eliminated players become spectators and can watch. Players joining mid-match are rejected or become spectators.
7. HTTP endpoint GET /api/matches/:id/result returning JSON with the rounds, teams, elimination order and winner.
8. Client: simple readable DOM overlays for the phase banner, vote buttons with countdown, spectator label and winner screen. They must work with the keyboard and have good contrast. Premium styling comes later.
9. Test: write a script or test with bot clients that run a full match and check the winner and the endpoint output. Run it and report.

THINGS THAT MAY COME UP:

- The existing room or state code may not fit this structure. Adapt it and tell me what you changed.
- A player disconnecting mid-vote or mid-room should count as abstaining or eliminated.
- Timers must live on the server, not the client.
- Do not commit package-lock.json unless dependencies changed.

REPORT: files changed, how to run it, test results, what is not done, and any assumptions you made.
