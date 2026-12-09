import {
  eliminationQuota,
  finishersNeeded,
  FRONT_DOOR_ID,
  getActiveMansionObstacles,
  MATCH_PHASES,
  THRONE,
  throneCircle,
  TILE_STATE,
  tileLayout,
  tileRing,
  throneStageSeconds,
  type GameId,
} from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { simulate } from "../tools/blackCardSim.js";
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

function aliveCount(director: MatchDirector): number {
  return [...director.contestants.values()].filter((player) => player.alive).length;
}

describe("room elimination quota", () => {
  it("cuts one player in five", () => {
    expect(eliminationQuota(20)).toBe(4);
    expect(eliminationQuota(10)).toBe(2);
    expect(eliminationQuota(4)).toBe(1);
    expect(finishersNeeded(20)).toBe(16);
  });

  for (const gameId of ["clock-sweep", "suit-memory", "black-card"] as const) {
    it(`${gameId} stops once the quota falls or at its time limit`, () => {
      const { director, playTime, startAlive } = playRoom(gameId, 7);
      const fallen = startAlive - aliveCount(director);

      expect(aliveCount(director)).toBeGreaterThan(0);

      if (playTime < 60) {
        expect(fallen).toBeGreaterThanOrEqual(eliminationQuota(startAlive));
      }
    });
  }
});

describe("La Última Baldosa", () => {
  for (const seed of [3, 11, 29]) {
    it(`ends when only one tile is left or at 90 s (seed ${seed})`, () => {
      const { director, playTime } = playRoom("last-tile", seed);

      expect(aliveCount(director)).toBeGreaterThan(0);
      expect(playTime).toBeLessThanOrEqual(91);

      if (playTime < 89) {
        expect(director.sync.n).toBeLessThanOrEqual(1);
      }
    });
  }

  it("leaves a different off-center tile standing from game to game", () => {
    const layout = tileLayout("last-tile");
    const survivors = [3, 11, 29, 41, 57].map((seed) => {
      const { director } = playRoom("last-tile", seed);
      return director.sync.tiles.findIndex((state) => state !== TILE_STATE.GONE);
    });

    expect(
      survivors.every((index) => {
        const ring = index >= 0 ? tileRing(layout, index) : -1;
        return ring >= 1 && ring <= 2;
      }),
    ).toBe(true);
    expect(new Set(survivors).size).toBeGreaterThan(1);
  });
});

describe("El Retrato Observa", () => {
  it("eliminates whoever has not crossed once enough players are through", () => {
    const { director, startAlive } = playRoom("red-light", 5);

    expect(aliveCount(director)).toBeLessThanOrEqual(finishersNeeded(startAlive) + 2);
    expect([...director.contestants.values()].every((player) => !player.alive || player.safe)).toBe(
      true,
    );
  });
});

describe("Las Agujas del Reloj", () => {
  it("lasts at most 70 s", () => {
    const { playTime } = playRoom("clock-sweep", 23);

    expect(playTime).toBeLessThanOrEqual(71);
  });
});

describe("La Carta Negra fairness", () => {
  it("deals the card fairly and lets a rule follower survive most rounds", () => {
    const runs = Array.from({ length: 80 }, (_, index) => simulate("human", index * 131 + 7));
    const dealt = runs.reduce((sum, run) => sum + run.startsWithCard, 0);
    const waves = runs.reduce((sum, run) => sum + run.waves, 0);
    const survival = runs.filter((run) => run.survived).length / runs.length;

    expect(dealt / waves).toBeLessThan(0.3);
    expect(survival).toBeGreaterThanOrEqual(0.5);
  }, 30_000);
});

describe("El Trono", () => {
  it("starts at 8 s and loses a second each circle", () => {
    expect([0, 1, 2, 3, 5, 9].map(throneStageSeconds)).toEqual([8, 7, 6, 5, 3, 3]);
  });

  it("moves the circle about 8 m each time and keeps it on the platform", () => {
    for (const seed of [1, 77, 4096]) {
      for (let stage = 1; stage < 12; stage += 1) {
        const previous = throneCircle(stage - 1, seed);
        const next = throneCircle(stage, seed);
        const hop = Math.hypot(next.x - previous.x, next.z - previous.z);

        expect(hop).toBeGreaterThanOrEqual(THRONE.hopMin - 0.01);
        expect(hop).toBeLessThanOrEqual(THRONE.hopMax + 0.01);
        expect(next.radius).toBeLessThanOrEqual(previous.radius);
        expect(Math.abs(next.x) + next.radius).toBeLessThan(THRONE.halfSize);
        expect(Math.abs(next.z) + next.radius).toBeLessThan(THRONE.halfSize);
      }
    }
  });

  it("ends when the quota falls", () => {
    const { director, playTime, startAlive } = playRoom("throne", 17);
    const fallen = startAlive - aliveCount(director);

    expect(director.results.rounds.at(-1)?.gameId).toBe("throne");
    expect(playTime).toBeLessThanOrEqual(61);

    if (playTime < 59) {
      expect(fallen).toBeGreaterThanOrEqual(eliminationQuota(startAlive));
    }
  });
});
