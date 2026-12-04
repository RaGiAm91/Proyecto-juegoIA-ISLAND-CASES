import {
  FRONT_DOOR_ID,
  getActiveMansionObstacles,
  MATCH_PHASES,
  throneCircle,
  type GameId,
} from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { simulate } from "../tools/blackCardSim.js";
import { lastTileFallCap } from "./games/lastTile.js";
import { MatchDirector } from "./MatchDirector.js";

const DT = 1 / 20;

function seeded(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function playRoom(
  gameId: GameId,
  seed: number,
  pairs = 10,
): { director: MatchDirector; playTime: number; startAlive: number } {
  const director = new MatchDirector(`playtest-${seed}`, {
    rng: seeded(seed),
    mansionObstacles: () => getActiveMansionObstacles([FRONT_DOOR_ID]),
    chooseGame: (options) => (options.includes(gameId) ? gameId : undefined),
  });
  const ids = ["human-0", "human-1"];

  for (const id of ids) {
    director.addHuman(id, id);
    director.setReady(id, true);
    director.setAutopilot(id, true);
  }

  director.setFill("human-0", pairs);
  director.requestStart("human-0");
  let guard = 0;

  while (director.phase !== MATCH_PHASES.ROOM_PLAY && guard < 4000) {
    director.tick(DT);
    guard += 1;
  }

  const startAlive = [...director.contestants.values()].filter((player) => player.alive).length;
  let playTime = 0;

  while (director.phase === MATCH_PHASES.ROOM_PLAY && playTime < 400) {
    director.tick(DT);
    playTime += DT;
  }

  return { director, playTime, startAlive };
}

describe("La Última Baldosa cap", () => {
  it("scales the fall cap with the player count", () => {
    expect(lastTileFallCap(2)).toBe(1);
    expect(lastTileFallCap(6)).toBe(3);
    expect(lastTileFallCap(12)).toBe(5);
    expect(lastTileFallCap(20)).toBe(8);
  });

  for (const seed of [3, 11, 29]) {
    it(`ends by the cap or within 90 s (seed ${seed})`, () => {
      const { director, playTime, startAlive } = playRoom("last-tile", seed);
      const alive = [...director.contestants.values()].filter((player) => player.alive).length;

      expect(playTime).toBeLessThanOrEqual(91);
      expect(startAlive - alive).toBeLessThanOrEqual(lastTileFallCap(startAlive) + 3);
      expect(alive).toBeGreaterThan(0);
    });
  }
});

describe("La Carta Negra fairness", () => {
  it("deals the card fairly and lets a rule follower survive most rounds", () => {
    const runs = Array.from({ length: 24 }, (_, index) => simulate("human", index * 131 + 7));
    const dealt = runs.reduce((sum, run) => sum + run.startsWithCard, 0);
    const waves = runs.reduce((sum, run) => sum + run.waves, 0);
    const survival = runs.filter((run) => run.survived).length / runs.length;

    expect(dealt / waves).toBeLessThan(0.3);
    expect(survival).toBeGreaterThanOrEqual(0.5);
  }, 30_000);
});

describe("El Trono pacing", () => {
  it("lasts about 70 s", () => {
    const { director, playTime } = playRoom("throne", 17);
    const round = director.latestResults?.rounds ?? director.results.rounds;

    expect(playTime).toBeGreaterThan(60);
    expect(playTime).toBeLessThanOrEqual(76);
    expect(round.at(-1)?.gameId).toBe("throne");
  });

  it("shrinks and relocates the circle in three stages", () => {
    const stages = [0, 1, 2].map((stage) => throneCircle(stage, 1));

    expect(stages[0]?.radius).toBeGreaterThan(stages[1]?.radius ?? 0);
    expect(stages[1]?.radius).toBeGreaterThan(stages[2]?.radius ?? 0);
    expect(Math.hypot(stages[1]?.x ?? 0, stages[1]?.z ?? 0)).toBeGreaterThan(3);
  });
});
