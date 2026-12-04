import { describe, expect, it } from "vitest";

import {
  canJoinTeam,
  canStartMatch,
  firstEmptyTeam,
  firstOpenTeam,
  planBots,
  type LobbyMember,
} from "./lobby.js";

function member(team: number, ready = true, bot = false, connected = true): LobbyMember {
  return { team, ready, connected, bot };
}

describe("team forming", () => {
  it("puts a newcomer next to a lone player first", () => {
    expect(firstOpenTeam([member(0), member(0), member(1)])).toBe(1);
  });

  it("opens a new team when every team is full", () => {
    expect(firstOpenTeam([member(0), member(0)])).toBe(1);
    expect(firstEmptyTeam([member(0), member(2)])).toBe(1);
  });

  it("rejects full teams and invalid indices", () => {
    expect(canJoinTeam([member(0), member(0)], 0)).toBe(false);
    expect(canJoinTeam([member(0)], 0)).toBe(true);
    expect(canJoinTeam([], 10)).toBe(false);
  });
});

describe("canStartMatch", () => {
  it("allows a single ready human (solo mode)", () => {
    expect(canStartMatch([member(0)])).toBe(true);
  });

  it("waits for every connected human", () => {
    expect(canStartMatch([member(0), member(0, false)])).toBe(false);
  });

  it("ignores bots and disconnected players", () => {
    expect(canStartMatch([member(0), member(0, false, true), member(1, false, false, false)])).toBe(
      true,
    );
  });

  it("needs at least one human", () => {
    expect(canStartMatch([member(0, true, true)])).toBe(false);
  });
});

describe("planBots", () => {
  it("gives lone players a partner and fills empty teams", () => {
    expect(planBots([member(0), member(1), member(1)], 4)).toEqual({
      partnerTeams: [0],
      newTeams: [2, 3],
    });
  });

  it("never exceeds ten teams", () => {
    const plan = planBots([member(0)], 99);

    expect(plan.newTeams).toHaveLength(9);
  });
});
