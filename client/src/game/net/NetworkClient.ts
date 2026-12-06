import {
  CLIENT_MESSAGES,
  DEFAULT_SERVER_PORT,
  MATCH_PHASES,
  ROOM_NAME,
  SERVER_MESSAGES,
} from "@island-cases/shared";
import type {
  FxEvent,
  HubPanelPayload,
  MatchPhase,
  MatchResults,
  MatchStateView,
  PlayerInput,
  PlayerView,
  TeamView,
} from "@island-cases/shared";
import { Callbacks, Client, CloseCode, type Room } from "@colyseus/sdk";

export type ConnectionStatus =
  "idle" | "connecting" | "connected" | "reconnecting" | "disconnected" | "error";

export interface NetworkEvents {
  onStatus: (status: ConnectionStatus, message?: string) => void;
  onPlayerAdd: (sessionId: string, player: PlayerView) => void;
  onPlayerRemove: (sessionId: string) => void;
  onMatchState: (state: MatchStateView) => void;
  onHubPanel: (panel: HubPanelPayload) => void;
  onFx: (event: FxEvent) => void;
  onResults: (results: MatchResults) => void;
}

type LiveState = MatchStateView & {
  players: Map<string, PlayerView>;
  teams: Map<string, TeamView>;
};

function snapshotState(state: LiveState): MatchStateView {
  const players = new Map<string, PlayerView>();
  const teams = new Map<string, TeamView>();

  for (const [sessionId, player] of state.players) {
    players.set(sessionId, { ...player });
  }

  for (const [teamId, team] of state.teams) {
    teams.set(teamId, { discoveredClues: [...team.discoveredClues] });
  }

  return {
    matchId: state.matchId,
    phase: state.phase as MatchPhase,
    timer: state.timer,
    phaseDuration: state.phaseDuration,
    round: state.round,
    hostId: state.hostId,
    fillTeams: state.fillTeams,
    gameId: state.gameId,
    playedGames: [...state.playedGames],
    voteOptions: [...state.voteOptions],
    voteCounts: [...state.voteCounts],
    skips: state.skips,
    humans: state.humans,
    quota: state.quota,
    fallen: state.fallen,
    winnerTeam: state.winnerTeam,
    game: {
      tag: state.game.tag,
      cue: state.game.cue,
      a: state.game.a,
      b: state.game.b,
      c: state.game.c,
      n: state.game.n,
      tiles: [...state.game.tiles],
    },
    players,
    teams,
    eventLog: [...state.eventLog],
    openDoors: [...state.openDoors],
  };
}

export interface PageLocation {
  protocol: string;
  hostname: string;
  port: string;
  origin: string;
}

export function serverUrlFor(location: PageLocation): string {
  const servedByGameServer = location.port === "" || location.port === String(DEFAULT_SERVER_PORT);

  if (servedByGameServer && location.origin.startsWith("http")) {
    return location.origin;
  }

  const host = location.hostname || "localhost";
  const protocol = location.protocol === "https:" ? "https:" : "http:";

  return `${protocol}//${host}:${DEFAULT_SERVER_PORT}`;
}

export function resolveServerUrl(): string {
  const configuredUrl = import.meta.env.VITE_SERVER_URL;

  if (configuredUrl) {
    return configuredUrl;
  }

  return serverUrlFor(window.location);
}

export class NetworkClient {
  private room: Room | null = null;
  private sequence = 0;

  get sessionId(): string | null {
    return this.room?.sessionId ?? null;
  }

  get state(): MatchStateView | null {
    const state = this.room?.state as Partial<LiveState> | undefined;

    if (!state?.players || !state.game || !state.phase) {
      return null;
    }

    return state as MatchStateView;
  }

  get phase(): MatchPhase {
    return this.state?.phase ?? MATCH_PHASES.LOBBY;
  }

  get resultUrl(): string | null {
    const matchId = this.state?.matchId;
    return matchId ? `${resolveServerUrl()}/api/matches/${matchId}/result` : null;
  }

  async connect(name: string, events: NetworkEvents): Promise<void> {
    events.onStatus("connecting");

    const client = new Client(resolveServerUrl());

    try {
      const room = await client.joinOrCreate(ROOM_NAME, { name });
      this.room = room;

      const callbacks = Callbacks.get(room);

      callbacks.onAdd("players", (player: unknown, key: unknown) => {
        events.onPlayerAdd(String(key), player as PlayerView);
      });

      callbacks.onRemove("players", (_player: unknown, key: unknown) => {
        events.onPlayerRemove(String(key));
      });

      room.onMessage(SERVER_MESSAGES.HUB_PANEL, (payload: HubPanelPayload) => {
        events.onHubPanel(payload);
      });

      room.onMessage(SERVER_MESSAGES.MATCH_FX, (payload: FxEvent) => {
        events.onFx(payload);
      });

      room.onMessage(SERVER_MESSAGES.MATCH_RESULTS, (payload: MatchResults) => {
        events.onResults(payload);
      });

      room.onStateChange((state) => {
        const live = state as Partial<LiveState>;

        if (live.players && live.game && live.teams && live.phase) {
          events.onMatchState(snapshotState(live as LiveState));
        }
      });

      room.onDrop(() => {
        events.onStatus("reconnecting");
      });

      room.onReconnect(() => {
        events.onStatus("connected");
      });

      room.onLeave((code) => {
        if (code === CloseCode.FAILED_TO_RECONNECT) {
          events.onStatus("disconnected", "No se pudo reconectar. Recarga la página.");
          return;
        }

        events.onStatus("disconnected");
      });

      events.onStatus("connected");
      const current = room.state as Partial<LiveState>;

      if (current.players && current.game && current.teams && current.phase) {
        events.onMatchState(snapshotState(current as LiveState));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo conectar";
      events.onStatus("error", message);
      this.room = null;
      throw error;
    }
  }

  sendInput(input: Omit<PlayerInput, "seq">): void {
    if (!this.room) {
      return;
    }

    this.sequence += 1;
    this.room.send(CLIENT_MESSAGES.PLAYER_INPUT, { ...input, seq: this.sequence });
  }

  sendAction(): void {
    this.room?.send(CLIENT_MESSAGES.PLAYER_ACTION);
  }

  sendReady(ready: boolean): void {
    this.room?.send(CLIENT_MESSAGES.LOBBY_READY, { ready });
  }

  sendJoinTeam(team: number): void {
    this.room?.send(CLIENT_MESSAGES.LOBBY_JOIN_TEAM, { team });
  }

  sendFill(teams: number): void {
    this.room?.send(CLIENT_MESSAGES.LOBBY_FILL, { teams });
  }

  sendStart(): void {
    this.room?.send(CLIENT_MESSAGES.LOBBY_START);
  }

  sendSkip(): void {
    this.room?.send(CLIENT_MESSAGES.MATCH_SKIP);
  }

  sendVote(gameId: string): void {
    this.room?.send(CLIENT_MESSAGES.MATCH_VOTE, { gameId });
  }

  sendAgain(): void {
    this.room?.send(CLIENT_MESSAGES.MATCH_AGAIN);
  }

  sendInspect(clueId: string): void {
    this.room?.send(CLIENT_MESSAGES.CLUE_INSPECT, { clueId });
  }

  sendHubInteract(interactableId: string): void {
    this.room?.send(CLIENT_MESSAGES.HUB_INTERACT, { interactableId });
  }

  sendDoorInteract(doorId: string): void {
    this.room?.send(CLIENT_MESSAGES.DOOR_INTERACT, { doorId });
  }

  sendDebugSetPosition(x: number, z: number): void {
    this.room?.send(CLIENT_MESSAGES.DEBUG_SET_POSITION, { x, z });
  }

  leave(): void {
    this.room?.leave();
    this.room = null;
  }
}
