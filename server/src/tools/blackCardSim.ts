import {
  ARENAS,
  BALLROOM,
  FRONT_DOOR_ID,
  getActiveMansionObstacles,
  MATCH_PHASES,
} from "@island-cases/shared";

import { MatchDirector } from "../game/MatchDirector.js";
import type { Contestant, ContestantInput } from "../game/types.js";

type Strategy = "rules" | "human" | "idle" | "wander" | "autopilot";

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = s;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

function dir(dx: number, dz: number): { moveX: number; moveZ: number } {
  const l = Math.hypot(dx, dz) || 1;
  return { moveX: dx / l, moveZ: dz / l };
}

type Snap = Map<Contestant, { x: number; z: number; carrying: boolean }>;
const history: Snap[] = [];

function humanInput(
  me: Contestant,
  all: Contestant[],
  strategy: Strategy,
  t: number,
  rng: () => number,
): ContestantInput {
  if (strategy === "human") {
    history.push(new Map(all.map((p) => [p, { x: p.x, z: p.z, carrying: p.carrying }])));
    if (history.length > 8) history.shift();
    const old = history[0] as Snap;
    const ghosts = all.map((p) => ({ ...p, ...(old.get(p) ?? {}) }) as Contestant);
    const self = ghosts[all.indexOf(me)] as Contestant;
    self.carrying = me.carrying;
    const base = humanInput(self, ghosts.filter((p) => p !== self).concat(self), "rules", t, rng);
    const noise = (rng() - 0.5) * 0.9;
    const c = Math.cos(noise);
    const s = Math.sin(noise);
    const mx = base.moveX * c - base.moveZ * s;
    const mz = base.moveX * s + base.moveZ * c;
    return { moveX: mx, moveZ: mz, yaw: Math.atan2(mx, mz), jump: false };
  }
  const arena = ARENAS["black-card"];
  const alive = all.filter((p) => p.alive && p !== me);
  let move = { moveX: 0, moveZ: 0 };

  if (strategy === "wander") {
    move = dir(Math.cos(t * 0.4 + me.joinOrder), Math.sin(t * 0.4 + me.joinOrder));
    const wall = Math.max(Math.abs(me.x - arena.centerX), Math.abs(me.z - arena.centerZ));
    if (wall > BALLROOM.halfSize - 2) move = dir(arena.centerX - me.x, arena.centerZ - me.z);
  } else if (strategy === "rules") {
    const nearestOf = (list: Contestant[]) =>
      list.sort(
        (a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z),
      )[0];
    if (me.carrying) {
      const prey = nearestOf(alive.filter((p) => !p.carrying && p.team !== me.team));
      if (prey) move = dir(prey.x - me.x, prey.z - me.z);
    } else {
      const hunter = nearestOf(alive.filter((p) => p.carrying && p.team !== me.team));
      if (hunter && Math.hypot(hunter.x - me.x, hunter.z - me.z) < 7) {
        const away = dir(me.x - hunter.x, me.z - hunter.z);
        const wall =
          Math.max(Math.abs(me.x - arena.centerX), Math.abs(me.z - arena.centerZ)) /
          BALLROOM.halfSize;
        const center = dir(arena.centerX - me.x, arena.centerZ - me.z);
        const w = Math.max(0, wall - 0.55) * 1.6;
        move = dir(
          away.moveX * (1 - w) + center.moveX * w,
          away.moveZ * (1 - w) + center.moveZ * w,
        );
      }
    }
  }

  const yaw = move.moveX || move.moveZ ? Math.atan2(move.moveX, move.moveZ) : me.rotation;
  return { ...move, yaw, jump: false };
}

export function simulate(strategy: Strategy, seed: number) {
  const d = new MatchDirector(`bc-${seed}`, {
    rng: seeded(seed),
    mansionObstacles: () => getActiveMansionObstacles([FRONT_DOOR_ID]),
    chooseGame: (o) => (o.includes("black-card") ? "black-card" : undefined),
  });
  d.addHuman("h", "h");
  d.setReady("h", true);
  d.setAutopilot("h", true);
  d.setFill("h", 10);
  d.requestStart("h");
  while (d.phase !== MATCH_PHASES.ROOM_PLAY) d.tick(0.05);
  const me = d.contestants.get("h") as Contestant;
  if (strategy !== "autopilot") d.setAutopilot("h", false);
  const all = [...d.contestants.values()];
  const start = all.filter((p) => p.alive).length;
  let t = 0;
  let carried = 0;
  let wasCarrying = false;
  let startsWithCard = 0;
  let waves = 0;
  let lastWave = 0;
  const rng = seeded(seed + 1);
  history.length = 0;
  while (d.phase === MATCH_PHASES.ROOM_PLAY && t < 300) {
    if (strategy !== "autopilot") d.setInput("h", humanInput(me, all, strategy, t, rng));
    const sync = (d as unknown as { sync: { n: number; tag: string } }).sync;
    if (sync.n !== lastWave && sync.tag === "wave") {
      lastWave = sync.n;
      waves += 1;
      if (me.alive && me.carrying) startsWithCard += 1;
    }
    if (me.carrying && !wasCarrying) carried += 1;
    wasCarrying = me.carrying;
    d.tick(0.05);
    t += 0.05;
  }
  return {
    survived: me.alive,
    startsWithCard,
    waves,
    carried,
    killed: start - all.filter((p) => p.alive).length,
    start,
    t,
  };
}

if (process.argv[1]?.endsWith("blackCardSim.ts")) {
  const runs = Number(process.argv[2] ?? 30);
  for (const strategy of ["rules", "human", "autopilot", "wander", "idle"] as Strategy[]) {
    let alive = 0;
    let carried = 0;
    let killed = 0;
    let time = 0;
    let gotCard = 0;
    let survivedWithCard = 0;
    let starts = 0;
    let waves = 0;
    for (let i = 1; i <= runs; i++) {
      const r = simulate(strategy, i * 131 + 7);
      alive += r.survived ? 1 : 0;
      carried += r.carried;
      killed += r.killed / r.start;
      time += r.t;
      starts += r.startsWithCard;
      waves += r.waves;
      if (r.carried > 0) {
        gotCard += 1;
        survivedWithCard += r.survived ? 1 : 0;
      }
    }
    console.log(
      `${strategy.padEnd(9)} survive ${((alive / runs) * 100).toFixed(0)}% | got card in ${gotCard}/${runs} rounds, survived ${survivedWithCard} of those | avg pickups ${(carried / runs).toFixed(1)} | room kill rate ${((killed / runs) * 100).toFixed(0)}% | dealt card at wave start ${starts}/${waves} waves (fair ≈ 20%) | ${(time / runs).toFixed(0)} s`,
    );
  }
}
