import {
  emptyPayloadSchema,
  joinOptionsSchema,
  matchVoteSchema,
  playerInputSchema,
  PLAYER_SPEED,
  ROOM_BOUNDS,
  TICK_RATE,
} from "@island-cases/shared";
import type { JoinOptions, MatchVote, PlayerInput } from "@island-cases/shared";
import { Room, type Client, type CloseCode, validate } from "colyseus";

import { DEFAULT_TIMINGS, MatchFlow, type MatchTimings } from "../gameplay/matchFlow.js";
import { storeMatchResult } from "../gameplay/matchResults.js";
import { applyMovement } from "../gameplay/movement.js";
import { MatchState, PlayerState } from "./schema/MatchState.js";

const SPAWN_POINTS = Array.from({ length: 20 }, (_, index) => ({
  x: -6 + (index % 5) * 3,
  z: -4 + Math.floor(index / 5) * 3,
}));

function scaledTimings(): MatchTimings {
  const scale = Number(process.env.MATCH_TIME_SCALE ?? "1");
  const factor = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const entries = Object.entries(DEFAULT_TIMINGS).map(([key, value]) => [key, value * factor]);

  return Object.fromEntries(entries) as unknown as MatchTimings;
}

function sameValues(current: ArrayLike<unknown>, next: readonly unknown[]): boolean {
  return current.length === next.length && next.every((value, index) => current[index] === value);
}

export class MatchRoom extends Room {
  override maxClients = 20;
  override state = new MatchState();

  private readonly lastInputs = new Map<string, PlayerInput>();
  private readonly lastSequences = new Map<string, number>();
  private flow = new MatchFlow("pending");

  override messages = {
    "player:input": validate(playerInputSchema, (client: Client, input: PlayerInput) => {
      const previousSequence = this.lastSequences.get(client.sessionId) ?? -1;

      if (input.seq <= previousSequence) {
        return;
      }

      this.lastSequences.set(client.sessionId, input.seq);
      this.lastInputs.set(client.sessionId, input);
    }),
    "match:start": validate(emptyPayloadSchema, (client: Client) => {
      this.flow.start(client.sessionId);
    }),
    "match:vote": validate(matchVoteSchema, (client: Client, vote: MatchVote) => {
      this.flow.vote(client.sessionId, vote.gameId);
    }),
    "match:press": validate(emptyPayloadSchema, (client: Client) => {
      this.flow.press(client.sessionId);
    }),
  };

  override onCreate(): void {
    this.flow = new MatchFlow(this.roomId, { timings: scaledTimings() });
    this.state.matchId = this.roomId;
    storeMatchResult(this.flow.result);
    this.setFixedTimestep((context) => this.step(context.dt), TICK_RATE);
  }

  override onJoin(client: Client, options: unknown): void {
    const parsed = joinOptionsSchema.safeParse(options);
    const name = parsed.success ? parsed.data.name : "Investigador";
    const spawn = SPAWN_POINTS[this.state.players.size % SPAWN_POINTS.length] ?? SPAWN_POINTS[0];

    const player = new PlayerState();
    player.name = name;
    player.x = spawn?.x ?? 0;
    player.z = spawn?.z ?? 0;

    const flowPlayer = this.flow.addPlayer(client.sessionId, name);
    player.status = flowPlayer.status;
    player.team = flowPlayer.team;

    this.state.players.set(client.sessionId, player);
    this.lastInputs.set(client.sessionId, { seq: 0, moveX: 0, moveZ: 0, yaw: 0 });
  }

  override onDrop(client: Client, _code: CloseCode): void {
    const player = this.state.players.get(client.sessionId);

    if (player) {
      player.connected = false;
    }

    this.allowReconnection(client, 30);
  }

  override onReconnect(client: Client): void {
    const player = this.state.players.get(client.sessionId);

    if (player) {
      player.connected = true;
    }
  }

  override onLeave(client: Client, _code: CloseCode): void {
    this.state.players.delete(client.sessionId);
    this.lastInputs.delete(client.sessionId);
    this.lastSequences.delete(client.sessionId);
    this.flow.removePlayer(client.sessionId);
    this.syncFlow();
  }

  override onDispose(): void {
    this.lastInputs.clear();
    this.lastSequences.clear();
  }

  private step(dt: number): void {
    for (const [sessionId, player] of this.state.players) {
      if (!player.connected || player.status !== "alive") {
        continue;
      }

      const input = this.lastInputs.get(sessionId);

      if (!input) {
        continue;
      }

      applyMovement(player, input, PLAYER_SPEED, dt, ROOM_BOUNDS);
      player.rotation = input.yaw;
    }

    this.flow.update(dt);
    this.syncFlow();
  }

  private syncFlow(): void {
    const flow = this.flow;
    const state = this.state;
    const counts = flow.voteCounts;

    state.phase = flow.phase;
    state.secondsLeft = Math.min(255, Math.ceil(flow.timeLeft));
    state.round = flow.round;
    state.gameId = flow.gameId;
    state.scoreA = flow.scores[0];
    state.scoreB = flow.scores[1];
    state.winnerTeam = flow.winnerTeam;
    state.winnerName = flow.result.winner?.name ?? "";

    if (!sameValues(state.voteOptions, flow.voteOptions)) {
      state.voteOptions.clear();
      state.voteOptions.push(...flow.voteOptions);
    }

    if (!sameValues(state.voteCounts, counts)) {
      state.voteCounts.clear();
      state.voteCounts.push(...counts);
    }

    for (const [sessionId, player] of state.players) {
      const flowPlayer = flow.players.get(sessionId);

      if (flowPlayer) {
        player.status = flowPlayer.status;
        player.team = flowPlayer.team;
      }
    }

    if (flow.phase === "ENDED" && !this.locked) {
      void this.lock();
    }
  }
}

export type { JoinOptions };
