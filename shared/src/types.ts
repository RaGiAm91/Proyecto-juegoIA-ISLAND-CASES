import type { MATCH_PHASES } from "./constants.js";

export type MatchPhase = (typeof MATCH_PHASES)[keyof typeof MATCH_PHASES];

export interface MovementAxes {
  moveX: number;
  moveZ: number;
}

export interface PlayerInput extends MovementAxes {
  seq: number;
  yaw: number;
  jump?: boolean;
}

export interface JoinOptions {
  name: string;
}

export interface ReadyPayload {
  ready: boolean;
}

export interface JoinTeamPayload {
  team: number;
}

export interface FillTeamsPayload {
  teams: number;
}

export interface VotePayload {
  gameId: string;
}

export interface InspectPayload {
  clueId: string;
}

export interface HubInteractPayload {
  interactableId: string;
}

export interface DoorInteractPayload {
  doorId: string;
}

export interface DebugSetPositionPayload {
  x: number;
  z: number;
}

export interface PlayerView {
  x: number;
  y: number;
  z: number;
  rotation: number;
  name: string;
  slot: number;
  connected: boolean;
  team: number;
  ready: boolean;
  bot: boolean;
  alive: boolean;
  downed: boolean;
  carrying: boolean;
  safe: boolean;
  spectating: boolean;
  spectatorTarget: string;
  deathCause: string;
  arena: string;
  score: number;
  roundScore: number;
}

export interface TeamView {
  discoveredClues: readonly string[];
}

export interface GameSyncView {
  tag: string;
  cue: string;
  a: number;
  b: number;
  c: number;
  n: number;
  tiles: readonly number[];
}

export interface MatchStateView {
  matchId: string;
  phase: MatchPhase;
  timer: number;
  phaseDuration: number;
  round: number;
  hostId: string;
  fillTeams: number;
  gameId: string;
  playedGames: readonly string[];
  voteOptions: readonly string[];
  voteCounts: readonly number[];
  skips: number;
  humans: number;
  quota: number;
  fallen: number;
  winnerTeam: number;
  game: GameSyncView;
  players: ReadonlyMap<string, PlayerView>;
  teams: ReadonlyMap<string, TeamView>;
  eventLog: readonly string[];
  openDoors: readonly string[];
}
