import {
  FRONT_DOOR_ID,
  GAME_IDS,
  getActiveMansionObstacles,
  MATCH_PHASES,
} from "@island-cases/shared";
import { MatchDirector } from "../game/MatchDirector.js";
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = s;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
function make(seed: number, game?: string) {
  const d = new MatchDirector("s" + seed, {
    rng: seeded(seed),
    mansionObstacles: () => getActiveMansionObstacles([FRONT_DOOR_ID]),
    chooseGame: game ? (o) => (o.includes(game as never) ? (game as never) : undefined) : undefined,
  });
  d.addHuman("h", "h");
  d.setReady("h", true);
  d.setAutopilot("h", true);
  d.setFill("h", 10);
  d.requestStart("h");
  return d;
}
for (const g of GAME_IDS) {
  const rates: number[] = [];
  const times: number[] = [];
  const causes: Record<string, number> = {};
  for (let seed = 1; seed <= 8; seed++) {
    const d = make(seed * 97, g);
    let t = 0;
    while (d.phase !== MATCH_PHASES.ROOM_PLAY) {
      d.tick(0.05);
    }
    while (d.phase === MATCH_PHASES.ROOM_PLAY) {
      d.tick(0.05);
      t += 0.05;
    }
    const all = [...d.contestants.values()];
    rates.push(all.filter((p) => p.alive).length / all.length);
    times.push(t);
    for (const p of all) if (!p.alive) causes[p.deathCause] = (causes[p.deathCause] ?? 0) + 1;
  }
  console.log(
    g.padEnd(12),
    "survival",
    rates.map((r) => r.toFixed(2)).join(" "),
    "time",
    times.map((t) => t.toFixed(0)).join(" "),
    JSON.stringify(causes),
  );
}
for (let seed = 1; seed <= 6; seed++) {
  const d = make(seed * 31);
  let t = 0;
  while (d.phase !== MATCH_PHASES.FINAL) {
    d.tick(0.05);
    t += 0.05;
  }
  const r = d.latestResults!;
  console.log(
    "match",
    seed,
    "minutes",
    (t / 60).toFixed(1),
    "rounds",
    r.rounds.map((x) => `${x.gameId}:${x.survivors}`).join(" "),
    "aliveTeams",
    r.teams.filter((x) => x.alive).length,
  );
}
