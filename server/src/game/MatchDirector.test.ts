import {
  FRONT_DOOR_ID,
  GAME_IDS,
  getActiveMansionObstacles,
  MATCH_PHASES,
  type GameId,
} from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { MatchDirector, type DirectorOptions } from "./MatchDirector.js";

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

function createDirector(seed: number, options: DirectorOptions = {}): MatchDirector {
  return new MatchDirector(`test-${seed}`, {
    rng: seeded(seed),
    mansionObstacles: () => getActiveMansionObstacles([FRONT_DOOR_ID]),
    ...options,
  });
}

function runUntil(director: MatchDirector, done: () => boolean, maxSeconds: number): number {
  let elapsed = 0;

  while (!done()) {
    director.tick(DT);
    elapsed += DT;

    if (elapsed > maxSeconds) {
      throw new Error(`Timed out in phase ${director.phase} after ${Math.round(elapsed)} s`);
    }
  }

  return elapsed;
}

function startSolo(director: MatchDirector, fill: number, humans = 1): string[] {
  const ids = Array.from({ length: humans }, (_, index) => `human-${index}`);

  for (const id of ids) {
    director.addHuman(id, id);
    director.setReady(id, true);
    director.setAutopilot(id, true);
  }

  director.setFill(ids[0] ?? "", fill);
  expect(director.requestStart(ids[0] ?? "")).toBe(true);
  return ids;
}

describe("MatchDirector lobby", () => {
  it("pairs newcomers and lets players switch teams", () => {
    const director = createDirector(1);
    const a = director.addHuman("a", "Ana");
    const b = director.addHuman("b", "Beto");
    const c = director.addHuman("c", "Cris");

    expect(a.team).toBe(0);
    expect(b.team).toBe(0);
    expect(c.team).toBe(1);
    expect(director.joinTeam("c", 0)).toBe(false);
    expect(director.joinTeam("b", 1)).toBe(true);
    expect(b.team).toBe(1);
    expect(director.hostId).toBe("a");
  });

  it("hands the host role to a connected player when the host drops", () => {
    const director = createDirector(11);
    director.addHuman("a", "Ana");
    director.addHuman("b", "Beto");

    director.setConnected("a", false);
    expect(director.hostId).toBe("b");

    director.setConnected("a", true);
    expect(director.hostId).toBe("b");

    director.setConnected("a", false);
    director.setReady("b", true);
    expect(director.requestStart("b")).toBe(true);
  });

  it("only lets the host start once every human is ready", () => {
    const director = createDirector(2);
    director.addHuman("a", "Ana");
    director.addHuman("b", "Beto");
    director.setReady("a", true);

    expect(director.requestStart("a")).toBe(false);
    director.setReady("b", true);
    expect(director.requestStart("b")).toBe(false);
    expect(director.requestStart("a")).toBe(true);
  });

  it("gives a lone human a bot partner and fills bot teams", () => {
    const director = createDirector(3);
    startSolo(director, 4);
    runUntil(director, () => director.phase === MATCH_PHASES.INTRO, 10);

    const players = [...director.contestants.values()];
    const human = director.contestants.get("human-0");

    expect(players).toHaveLength(8);
    expect(players.filter((player) => player.team === human?.team)).toHaveLength(2);
    expect(new Set(players.map((player) => player.team)).size).toBe(4);
  });

  it("turns late joiners into spectators", () => {
    const director = createDirector(4);
    startSolo(director, 2);
    runUntil(director, () => director.phase === MATCH_PHASES.INTRO, 10);

    const late = director.addHuman("late", "Tarde");

    expect(late.alive).toBe(false);
    expect(late.team).toBe(-1);
  });

  it("hands a disconnected player to the AI so the partner is not punished", () => {
    const director = createDirector(5);
    director.addHuman("a", "Ana");
    director.setReady("a", true);
    director.requestStart("a");
    runUntil(director, () => director.phase === MATCH_PHASES.INTRO, 10);

    director.removePlayer("a");
    const player = director.contestants.get("a");

    expect(player?.bot).toBe(true);
    expect(player?.alive).toBe(true);
  });

  it("keeps a fixed slot per player through leaves, deaths and bot takeovers", () => {
    const director = createDirector(6);
    const a = director.addHuman("a", "Ana");
    const b = director.addHuman("b", "Beto");
    const c = director.addHuman("c", "Cris");

    expect([a.slot, b.slot, c.slot]).toEqual([1, 2, 3]);

    director.removePlayer("b");
    expect(director.addHuman("d", "Dani").slot).toBe(2);

    for (const id of ["a", "c", "d"]) {
      director.setReady(id, true);
    }

    expect(director.requestStart("a")).toBe(true);
    runUntil(director, () => director.phase === MATCH_PHASES.INTRO, 10);

    const before = new Map([...director.contestants].map(([id, player]) => [id, player.slot]));
    const slots = [...before.values()];

    expect(new Set(slots).size).toBe(slots.length);
    expect(slots.every((slot) => slot >= 1 && slot <= 20)).toBe(true);

    director.removePlayer("a");
    c.alive = false;
    director.tick(DT);

    for (const [id, player] of director.contestants) {
      expect(player.slot).toBe(before.get(id));
    }

    expect(director.contestants.get("a")?.bot).toBe(true);
  });
});

describe("MatchDirector full match", () => {
  for (const seed of [11, 12, 13]) {
    it(`plays a full solo match with bots to the results (seed ${seed})`, () => {
      const director = createDirector(seed);
      startSolo(director, 8);
      const elapsed = runUntil(director, () => director.phase === MATCH_PHASES.FINAL, 25 * 60);
      const results = director.latestResults;

      expect(results?.status).toBe("ended");
      expect(results?.rounds.length).toBeGreaterThanOrEqual(1);
      expect(results?.rounds.length).toBeLessThanOrEqual(GAME_IDS.length);

      if ((results?.rounds.length ?? 0) < GAME_IDS.length) {
        expect(results?.teams.filter((team) => team.alive)).toHaveLength(1);
      }
      expect(new Set(results?.rounds.map((round) => round.gameId)).size).toBe(
        results?.rounds.length,
      );
      expect(results?.teams[0]?.team).toBe(director.winnerTeam);
      expect(results?.teams[0]?.alive).toBe(true);
      expect(results?.teams.map((team) => team.placement)).toEqual(
        results?.teams.map((_team, index) => index + 1),
      );
      expect(elapsed).toBeLessThan(25 * 60);
    });
  }

  it("plays the briefing and votes faster when everyone skips and votes", () => {
    const director = createDirector(21);
    startSolo(director, 2);
    runUntil(director, () => director.phase === MATCH_PHASES.BRIEFING, 120);
    director.skip("human-0");
    director.tick(DT);
    expect(director.phase).toBe(MATCH_PHASES.VOTE);
    expect(director.voteOptions).toHaveLength(6);
  });
});

describe("each game runs end to end with 20 players", () => {
  for (const gameId of GAME_IDS) {
    it(`${gameId}`, () => {
      const director = createDirector(gameId.length * 7 + 3, {
        chooseGame: (options) => (options.includes(gameId) ? gameId : undefined),
      });
      startSolo(director, 10, 2);
      runUntil(director, () => director.phase === MATCH_PHASES.ROOM_PLAY, 200);

      expect(director.gameId).toBe(gameId);
      const participants = [...director.contestants.values()].filter((player) => player.alive);
      expect(participants).toHaveLength(20);
      expect(participants.every((player) => player.arena === gameId)).toBe(true);

      const playTime = runUntil(director, () => director.phase === MATCH_PHASES.ROOM_RESULT, 400);
      const survivors = [...director.contestants.values()].filter((player) => player.alive);
      const round = director.latestResults?.rounds ?? director.results.rounds;

      expect(playTime).toBeLessThanOrEqual(300);
      expect(survivors.length).toBeGreaterThan(0);
      expect(round.at(-1)?.gameId).toBe(gameId);
      expect(survivors.every((player) => !player.downed && !player.carrying)).toBe(true);
    });
  }
});

describe("team rules", () => {
  it("spares the last team standing when everyone fails a room", () => {
    const director = createDirector(31, {
      chooseGame: (options): GameId | undefined =>
        options.includes("red-light") ? "red-light" : undefined,
    });

    for (const id of ["a", "b", "c", "d"]) {
      director.addHuman(id, id);
      director.setReady(id, true);
    }

    director.joinTeam("c", 1);
    director.joinTeam("d", 1);
    director.setFill("a", 0);
    director.requestStart("a");
    runUntil(director, () => director.phase === MATCH_PHASES.ROOM_RESULT, 600);

    const alive = [...director.contestants.values()].filter((player) => player.alive);

    expect(alive).toHaveLength(2);
    expect(alive[0]?.team).toBe(alive[1]?.team);
  });
});
