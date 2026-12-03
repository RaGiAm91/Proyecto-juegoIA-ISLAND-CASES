import { MAX_MATCH_PLAYERS } from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { DEFAULT_TIMINGS, MatchFlow } from "./matchFlow.js";

function seeded(seed: number): () => number {
  let value = seed >>> 0;

  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

function createMatch(count: number, seed = 1): MatchFlow {
  const flow = new MatchFlow("test-match", { random: seeded(seed) });

  for (let index = 0; index < count; index += 1) {
    flow.addPlayer(`bot-${index}`, `Bot ${index}`);
  }

  return flow;
}

function runUntil(flow: MatchFlow, phase: string, maxSeconds = 120): void {
  for (let elapsed = 0; elapsed < maxSeconds && flow.phase !== phase; elapsed += 0.05) {
    flow.update(0.05);
  }

  expect(flow.phase).toBe(phase);
}

function playBots(flow: MatchFlow, favoredTeam: 0 | 1 | null): void {
  for (const player of flow.alivePlayers) {
    const option = flow.voteOptions[0];

    if (option && player.id !== "bot-0") {
      flow.vote(player.id, option);
    }
  }

  runUntil(flow, "ROOM_PLAY");

  for (
    let tick = 0;
    tick < (DEFAULT_TIMINGS.play / 0.05) * 1.1 && flow.phase === "ROOM_PLAY";
    tick += 1
  ) {
    for (const player of flow.alivePlayers) {
      if (favoredTeam === null || player.team === favoredTeam) {
        flow.press(player.id);
      }
    }

    flow.update(0.05);
  }
}

describe("MatchFlow with bot players", () => {
  it("plays a full 16-player match down to a single winner", () => {
    const flow = createMatch(MAX_MATCH_PLAYERS, 7);

    expect(flow.start("bot-3")).toBe(true);
    expect(flow.phase).toBe("BRIEFING");

    const aliveByRound: number[] = [];

    while (flow.phase !== "FINAL") {
      runUntil(flow, "VOTE");
      aliveByRound.push(flow.alivePlayers.length);
      playBots(flow, 1);
      expect(flow.phase).toBe("ROOM_RESULT");
      expect(flow.winnerTeam).toBe(1);
      runUntil(flow, "ELIMINATION");
      flow.update(DEFAULT_TIMINGS.elimination + 0.01);
    }

    expect(aliveByRound).toEqual([16, 8, 4, 2]);
    runUntil(flow, "ENDED");

    const { result } = flow;
    expect(result.status).toBe("ended");
    expect(result.rounds).toHaveLength(4);
    expect(result.eliminationOrder).toHaveLength(15);
    expect(result.winner).not.toBeNull();
    expect(result.eliminationOrder.map((entry) => entry.sessionId)).not.toContain(
      result.winner?.sessionId,
    );
    expect(result.rounds[0]?.teams[0]).toHaveLength(8);
    expect(result.rounds[0]?.teams[1]).toHaveLength(8);
    expect(result.rounds[0]?.votes[result.rounds[0].gameId]).toBe(15);
  });

  it("gives one random bye when the alive count is odd", () => {
    const flow = createMatch(5, 3);
    flow.start("bot-0");
    runUntil(flow, "VOTE");

    const round = flow.result.rounds[0];
    expect(round?.teams[0]).toHaveLength(2);
    expect(round?.teams[1]).toHaveLength(2);
    expect(round?.bye).not.toBeNull();
    expect(flow.alivePlayers.filter((player) => player.team === -1)).toHaveLength(1);
  });

  it("treats missing votes as abstentions and breaks ties randomly", () => {
    const flow = createMatch(4, 11);
    flow.start("bot-0");
    runUntil(flow, "VOTE");
    expect(flow.vote("bot-1", "not-a-game")).toBe(false);
    runUntil(flow, "ROOM_COUNTDOWN", DEFAULT_TIMINGS.vote + 1);
    expect(flow.voteOptions).toContain(flow.gameId);
    expect(Object.values(flow.result.rounds[0]?.votes ?? {})).toEqual([0, 0, 0]);
  });

  it("closes the vote early once every alive player has voted", () => {
    const flow = createMatch(2);
    flow.start("bot-0");
    runUntil(flow, "VOTE");
    const [first, second] = flow.voteOptions;
    flow.vote("bot-0", first ?? "");
    flow.vote("bot-1", second ?? "");
    flow.update(0.05);
    expect(flow.phase).toBe("ROOM_COUNTDOWN");
    expect([first, second]).toContain(flow.gameId);
  });

  it("only counts presses from alive team members during play and rate-limits them", () => {
    const flow = createMatch(2);
    flow.start("bot-0");
    expect(flow.press("bot-0")).toBe(false);
    runUntil(flow, "ROOM_PLAY");
    expect(flow.press("bot-0")).toBe(true);
    expect(flow.press("bot-0")).toBe(false);
    flow.update(0.06);
    expect(flow.press("bot-0")).toBe(true);
    expect(flow.scores[0] + flow.scores[1]).toBe(2);
  });

  it("refuses to start alone and makes late joiners spectators", () => {
    const flow = createMatch(1);
    expect(flow.start("bot-0")).toBe(false);
    flow.addPlayer("bot-1", "Bot 1");
    expect(flow.start("bot-0")).toBe(true);
    expect(flow.addPlayer("late", "Late").status).toBe("spectator");
    expect(flow.start("late")).toBe(false);
  });

  it("caps contestants at 16 and spectates the rest", () => {
    const flow = createMatch(MAX_MATCH_PLAYERS + 2);
    expect(flow.alivePlayers).toHaveLength(MAX_MATCH_PLAYERS);
    expect(flow.players.get("bot-17")?.status).toBe("spectator");
  });

  it("ends with the remaining player when opponents leave", () => {
    const flow = createMatch(2);
    flow.start("bot-0");
    runUntil(flow, "VOTE");
    flow.removePlayer("bot-1");
    expect(flow.phase).toBe("FINAL");
    expect(flow.result.winner?.sessionId).toBe("bot-0");
    expect(flow.result.eliminationOrder[0]?.reason).toBe("left");
  });
});
