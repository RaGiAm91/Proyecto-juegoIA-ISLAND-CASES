import {
  buildHubPanelPayload,
  CLIENT_MESSAGES,
  CLUE_BY_ID,
  DEFAULT_PLAYER_NAME,
  debugSetPositionSchema,
  DOOR_BY_ID,
  doorInteractSchema,
  emptyPayloadSchema,
  fillTeamsSchema,
  FRONT_DOOR_ID,
  GAME_EVENT_BY_CLUE,
  getActiveMansionObstacles,
  HUB_INTERACTABLE_BY_ID,
  hubInteractSchema,
  inspectSchema,
  isClueInRange,
  isGameId,
  isDoorInRange,
  isHubInteractableInRange,
  joinOptionsSchema,
  joinTeamSchema,
  MATCH_PHASES,
  MAX_PLAYERS,
  playerInputSchema,
  readySchema,
  SERVER_MESSAGES,
  TICK_RATE,
  voteSchema,
} from "@island-cases/shared";
import type {
  DebugSetPositionPayload,
  GameId,
  DoorInteractPayload,
  FillTeamsPayload,
  HubInteractPayload,
  InspectPayload,
  JoinOptions,
  JoinTeamPayload,
  PlayerInput,
  ReadyPayload,
  VotePayload,
} from "@island-cases/shared";
import { Room, type Client, type CloseCode, validate } from "colyseus";

import { DEFAULT_TIMINGS, MatchDirector, type DirectorTimings } from "../game/MatchDirector.js";
import { storeMatchResult } from "../gameplay/matchResults.js";
import { MatchState, PlayerState, TeamState } from "./schema/MatchState.js";

const DOOR_AUTO_CLOSE_SECONDS = 1.1;
const DOOR_CLOSE_DELAY_SECONDS = 0.35;
const DOOR_CLEARANCE = 1.2;
const MANSION_PHASES: ReadonlySet<string> = new Set([
  MATCH_PHASES.LOBBY,
  MATCH_PHASES.INTRO,
  MATCH_PHASES.BRIEFING,
  MATCH_PHASES.VOTE,
  MATCH_PHASES.FINAL,
]);

function isPlayerInDoorway(
  door: { axis: "x" | "z"; x: number; z: number; width: number },
  x: number,
  z: number,
): boolean {
  const halfSpan = door.width / 2 + 0.35;

  return door.axis === "z"
    ? Math.abs(x - door.x) <= DOOR_CLEARANCE && Math.abs(z - door.z) <= halfSpan
    : Math.abs(z - door.z) <= DOOR_CLEARANCE && Math.abs(x - door.x) <= halfSpan;
}

function forcedGame(): ((options: readonly GameId[]) => GameId | undefined) | undefined {
  const forced = (process.env.FORCE_GAME ?? "").split(",").filter(isGameId);

  if (process.env.NODE_ENV === "production" || forced.length === 0) {
    return undefined;
  }

  return (options) => forced.find((id) => options.includes(id));
}

export function scaledTimings(): DirectorTimings {
  const scale = Number(process.env.MATCH_TIME_SCALE ?? "1");
  const factor = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const entries = Object.entries(DEFAULT_TIMINGS).map(([key, value]) => [key, value * factor]);

  return Object.fromEntries(entries) as unknown as DirectorTimings;
}

function sameValues(current: ArrayLike<unknown>, next: readonly unknown[]): boolean {
  return current.length === next.length && next.every((value, index) => current[index] === value);
}

function replaceArray<T>(
  target: { clear(): void; push(...items: T[]): number } & ArrayLike<T>,
  next: readonly T[],
): void {
  if (!sameValues(target, next)) {
    target.clear();
    target.push(...next);
  }
}

export class MatchRoom extends Room {
  override maxClients = MAX_PLAYERS;
  override state = new MatchState();

  private readonly lastSequences = new Map<string, number>();
  private readonly doorCloseTimers = new Map<string, number>();
  private director = new MatchDirector("pending");
  private resultsSent = false;
  private lastPhase = "";

  override messages = {
    [CLIENT_MESSAGES.PLAYER_INPUT]: validate(
      playerInputSchema,
      (client: Client, input: PlayerInput) => {
        const previous = this.lastSequences.get(client.sessionId) ?? -1;

        if (input.seq <= previous) {
          return;
        }

        this.lastSequences.set(client.sessionId, input.seq);
        this.director.setInput(client.sessionId, {
          moveX: input.moveX,
          moveZ: input.moveZ,
          yaw: input.yaw,
          jump: input.jump === true,
        });
      },
    ),
    [CLIENT_MESSAGES.PLAYER_ACTION]: validate(emptyPayloadSchema, (client: Client) => {
      this.director.queueAction(client.sessionId);
    }),
    [CLIENT_MESSAGES.LOBBY_READY]: validate(
      readySchema,
      (client: Client, payload: ReadyPayload) => {
        this.director.setReady(client.sessionId, payload.ready);
      },
    ),
    [CLIENT_MESSAGES.LOBBY_JOIN_TEAM]: validate(
      joinTeamSchema,
      (client: Client, payload: JoinTeamPayload) => {
        this.director.joinTeam(client.sessionId, payload.team);
      },
    ),
    [CLIENT_MESSAGES.LOBBY_FILL]: validate(
      fillTeamsSchema,
      (client: Client, payload: FillTeamsPayload) => {
        this.director.setFill(client.sessionId, payload.teams);
      },
    ),
    [CLIENT_MESSAGES.LOBBY_START]: validate(emptyPayloadSchema, (client: Client) => {
      this.director.requestStart(client.sessionId);
    }),
    [CLIENT_MESSAGES.MATCH_SKIP]: validate(emptyPayloadSchema, (client: Client) => {
      this.director.skip(client.sessionId);
    }),
    [CLIENT_MESSAGES.MATCH_VOTE]: validate(voteSchema, (client: Client, payload: VotePayload) => {
      this.director.vote(client.sessionId, payload.gameId);
    }),
    [CLIENT_MESSAGES.MATCH_AGAIN]: validate(emptyPayloadSchema, (client: Client) => {
      this.director.playAgain(client.sessionId);
    }),
    [CLIENT_MESSAGES.CLUE_INSPECT]: validate(
      inspectSchema,
      (client: Client, payload: InspectPayload) => {
        const player = this.state.players.get(client.sessionId);
        const clue = CLUE_BY_ID.get(payload.clueId);

        if (
          !MANSION_PHASES.has(this.state.phase) ||
          !player?.connected ||
          !player.alive ||
          player.team < 0 ||
          !clue ||
          !isClueInRange(clue, player.x, player.z)
        ) {
          return;
        }

        const team = this.ensureTeam(player.team);

        if (!team.discoveredClues.includes(payload.clueId)) {
          team.discoveredClues.push(payload.clueId);
        }

        const event = GAME_EVENT_BY_CLUE.get(payload.clueId);

        if (event && !this.state.eventLog.includes(event.id)) {
          this.state.eventLog.push(event.id);
        }
      },
    ),
    [CLIENT_MESSAGES.HUB_INTERACT]: validate(
      hubInteractSchema,
      (client: Client, payload: HubInteractPayload) => {
        const player = this.state.players.get(client.sessionId);
        const interactable = HUB_INTERACTABLE_BY_ID.get(payload.interactableId);

        if (
          !MANSION_PHASES.has(this.state.phase) ||
          !player?.connected ||
          !player.alive ||
          !interactable ||
          !isHubInteractableInRange(interactable, player.x, player.z)
        ) {
          return;
        }

        const team = player.team >= 0 ? this.state.teams.get(String(player.team)) : undefined;
        client.send(
          SERVER_MESSAGES.HUB_PANEL,
          buildHubPanelPayload(
            interactable,
            team?.discoveredClues ?? [],
            this.state.eventLog.length,
          ),
        );
      },
    ),
    [CLIENT_MESSAGES.DOOR_INTERACT]: validate(
      doorInteractSchema,
      (client: Client, payload: DoorInteractPayload) => {
        const player = this.state.players.get(client.sessionId);
        const door = DOOR_BY_ID.get(payload.doorId);

        if (
          !player?.connected ||
          !player.alive ||
          player.arena !== "" ||
          !door ||
          this.state.openDoors.includes(payload.doorId) ||
          !isDoorInRange(door, player.x, player.z)
        ) {
          return;
        }

        this.state.openDoors.push(payload.doorId);
        this.doorCloseTimers.set(payload.doorId, DOOR_AUTO_CLOSE_SECONDS);
      },
    ),
    [CLIENT_MESSAGES.DEBUG_SET_POSITION]: validate(
      debugSetPositionSchema,
      (client: Client, payload: DebugSetPositionPayload) => {
        if (process.env.NODE_ENV === "production") {
          return;
        }

        const contestant = this.director.contestants.get(client.sessionId);

        if (contestant?.alive && contestant.arena === "") {
          contestant.x = payload.x;
          contestant.z = payload.z;
        }
      },
    ),
  };

  override onCreate(): void {
    this.seatReservationTimeout = 60;
    this.director = new MatchDirector(this.roomId, {
      timings: scaledTimings(),
      mansionObstacles: () => getActiveMansionObstacles([...this.state.openDoors]),
      spawnInMansion: process.env.SPAWN_IN_MANSION === "1",
      chooseGame: forcedGame(),
    });
    this.state.matchId = this.roomId;
    this.state.openDoors.push(FRONT_DOOR_ID);
    storeMatchResult(this.director.results);
    this.setFixedTimestep((context) => this.step(context.dt), TICK_RATE);
  }

  override onJoin(client: Client, options: unknown): void {
    const parsed = joinOptionsSchema.safeParse(options);
    const name = parsed.success ? parsed.data.name : DEFAULT_PLAYER_NAME;

    this.director.addHuman(client.sessionId, name);
    this.syncState();
  }

  override onDrop(client: Client, _code: CloseCode): void {
    this.director.setConnected(client.sessionId, false);
    this.allowReconnection(client, 30).catch(() => undefined);
    this.syncState();
  }

  override onReconnect(client: Client): void {
    this.director.setConnected(client.sessionId, true);
    this.syncState();
  }

  override onLeave(client: Client, _code: CloseCode): void {
    this.lastSequences.delete(client.sessionId);
    this.director.removePlayer(client.sessionId);
    this.syncState();
  }

  override onDispose(): void {
    this.lastSequences.clear();
    this.doorCloseTimers.clear();
  }

  private ensureTeam(team: number): TeamState {
    const key = String(team);
    let entry = this.state.teams.get(key);

    if (!entry) {
      entry = new TeamState();
      this.state.teams.set(key, entry);
    }

    return entry;
  }

  private step(dt: number): void {
    this.updateDoorTimers(dt);
    this.director.tick(dt);
    this.syncState();

    for (const fx of this.director.drainFx()) {
      this.broadcast(SERVER_MESSAGES.MATCH_FX, fx);
    }

    const results = this.director.latestResults;

    if (this.state.phase === MATCH_PHASES.FINAL && results && !this.resultsSent) {
      this.resultsSent = true;
      storeMatchResult(results);
      this.broadcast(SERVER_MESSAGES.MATCH_RESULTS, results);
    }

    if (this.lastPhase !== this.state.phase) {
      if (this.lastPhase === MATCH_PHASES.LOBBY && !this.locked) {
        void this.lock();
      }

      if (this.state.phase === MATCH_PHASES.LOBBY) {
        this.resultsSent = false;
        this.state.eventLog.clear();
        this.state.teams.clear();

        if (this.locked) {
          void this.unlock();
        }
      }

      this.lastPhase = this.state.phase;
    }
  }

  private updateDoorTimers(dt: number): void {
    for (const [doorId, remaining] of this.doorCloseTimers) {
      const door = DOOR_BY_ID.get(doorId);

      if (!door || doorId === FRONT_DOOR_ID || !this.state.openDoors.includes(doorId)) {
        this.doorCloseTimers.delete(doorId);
        continue;
      }

      const occupied = [...this.director.contestants.values()].some(
        (player) =>
          player.alive && player.arena === "" && isPlayerInDoorway(door, player.x, player.z),
      );

      if (occupied) {
        this.doorCloseTimers.set(doorId, DOOR_CLOSE_DELAY_SECONDS);
        continue;
      }

      const next = remaining - dt;

      if (next > 0) {
        this.doorCloseTimers.set(doorId, next);
        continue;
      }

      const index = this.state.openDoors.indexOf(doorId);

      if (index >= 0) {
        this.state.openDoors.splice(index, 1);
      }

      this.doorCloseTimers.delete(doorId);
    }
  }

  private syncState(): void {
    const director = this.director;
    const state = this.state;

    state.phase = director.phase;
    state.timer = director.timer;
    state.phaseDuration = director.phaseDuration;
    state.round = director.round;
    state.hostId = director.hostId;
    state.fillTeams = director.fillTeams;
    state.gameId = director.gameId;
    state.skips = director.skips;
    state.humans = director.humans.length;
    state.quota = director.quota;
    state.fallen = director.fallen;
    state.winnerTeam = director.winnerTeam;
    replaceArray(state.playedGames, director.playedGames);
    replaceArray(state.voteOptions, director.voteOptions);
    replaceArray(state.voteCounts, director.voteCounts);

    const sync = director.sync;
    state.game.tag = sync.tag;
    state.game.cue = sync.cue;
    state.game.a = sync.a;
    state.game.b = sync.b;
    state.game.c = sync.c;
    state.game.n = sync.n;
    replaceArray(state.game.tiles, sync.tiles);

    for (const key of [...state.players.keys()]) {
      if (!director.contestants.has(key)) {
        state.players.delete(key);
      }
    }

    for (const [id, contestant] of director.contestants) {
      let player = state.players.get(id);

      if (!player) {
        player = new PlayerState();
        state.players.set(id, player);
      }

      player.x = contestant.x;
      player.y = contestant.y;
      player.z = contestant.z;
      player.rotation = contestant.rotation;
      player.name = contestant.name;
      player.slot = contestant.slot;
      player.connected = contestant.connected || contestant.bot;
      player.team = contestant.team;
      player.ready = contestant.ready;
      player.bot = contestant.bot;
      player.alive = contestant.alive;
      player.downed = contestant.downed;
      player.carrying = contestant.carrying;
      player.safe = contestant.safe;
      player.spectating = !contestant.alive;
      player.spectatorTarget = director.spectatorTargets.get(id) ?? "";
      player.deathCause = contestant.deathCause;
      player.arena = contestant.arena;
      player.score = Math.min(65535, Math.round(contestant.score));
      player.roundScore = Math.min(65535, Math.round(contestant.roundScore));

      if (contestant.team >= 0) {
        this.ensureTeam(contestant.team);
      }
    }
  }
}

export type { JoinOptions };
