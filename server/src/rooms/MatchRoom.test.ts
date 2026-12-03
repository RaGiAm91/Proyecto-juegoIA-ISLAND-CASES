import { ROOM_NAME } from "@island-cases/shared";
import type { MatchFlowView, MatchResult, MatchStateView } from "@island-cases/shared";
import { Client, type Room } from "@colyseus/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { server as appServer } from "../app.config.js";

const PORT = 25670 + Math.floor(Math.random() * 100);
const ENDPOINT = `http://localhost:${PORT}`;

let server: typeof appServer;

function view(room: Room): MatchFlowView & MatchStateView {
  return room.state as unknown as MatchFlowView & MatchStateView;
}

async function waitFor(check: () => boolean, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for match state");
    }

    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

beforeAll(async () => {
  process.env.MATCH_TIME_SCALE = "0.02";
  ({ server } = await import("../app.config.js"));
  await server.listen(PORT);
});

afterAll(async () => {
  await server.gracefullyShutdown(false);
});

describe("MatchRoom with bot clients", () => {
  it("plays a full networked match and exposes the result", async () => {
    const bots = await Promise.all(
      Array.from({ length: 4 }, (_, index) =>
        new Client(ENDPOINT).joinOrCreate(ROOM_NAME, { name: `Bot ${index}` }),
      ),
    );
    const [host] = bots;

    if (!host) {
      throw new Error("No host bot");
    }

    await waitFor(() => view(host).players?.size === 4);
    expect(view(host).flowPhase).toBe("LOBBY");

    const timers = bots.map((bot) =>
      setInterval(() => {
        const state = view(bot);
        const me = state.players?.get(bot.sessionId);

        if (me?.flowStatus !== "alive") {
          return;
        }

        if (state.flowPhase === "VOTE" && state.voteOptions.length > 0) {
          bot.send("match:vote", { gameId: state.voteOptions[0] });
        }

        if (state.flowPhase === "ROOM_PLAY") {
          bot.send("match:press");
        }
      }, 25),
    );

    host.send("match:start");
    await waitFor(() => view(host).flowPhase === "ENDED", 30000);
    timers.forEach(clearInterval);

    const state = view(host);
    const alive = [...state.players.values()].filter((player) => player.flowStatus === "alive");
    expect(alive).toHaveLength(1);
    expect(state.winnerName).toBe(alive[0]?.name);

    const response = await fetch(`${ENDPOINT}/api/matches/${state.matchId}/result`);
    expect(response.status).toBe(200);
    const result = (await response.json()) as MatchResult;
    expect(result.status).toBe("ended");
    expect(result.rounds).toHaveLength(2);
    expect(result.eliminationOrder).toHaveLength(3);
    expect(result.winner?.name).toBe(state.winnerName);

    const late = await new Client(ENDPOINT).joinOrCreate(ROOM_NAME, { name: "Late" });
    expect(late.roomId).not.toBe(host.roomId);
    await late.leave();

    const missing = await fetch(`${ENDPOINT}/api/matches/does-not-exist/result`);
    expect(missing.status).toBe(404);

    await Promise.all(bots.map((bot) => bot.leave()));
  }, 40000);

  it("makes players who join mid-match spectators", async () => {
    const first = await new Client(ENDPOINT).joinOrCreate(ROOM_NAME, { name: "A" });
    const second = await new Client(ENDPOINT).joinOrCreate(ROOM_NAME, { name: "B" });
    await waitFor(() => view(first).players?.size === 2);
    first.send("match:start");
    await waitFor(() => view(first).flowPhase !== "LOBBY");

    const late = await new Client(ENDPOINT).joinById(first.roomId, { name: "Late" });
    await waitFor(() => view(late).players?.get(late.sessionId)?.flowStatus === "spectator");

    await Promise.all([first.leave(), second.leave(), late.leave()]);
  }, 20000);
});
