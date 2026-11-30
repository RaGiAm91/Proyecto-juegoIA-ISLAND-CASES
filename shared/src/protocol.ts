export const PROTOCOL_VERSION = "0.1.0";
export const ROOM_NAME = "match";
export const DEFAULT_SERVER_PORT = 2567;

export const TICK_RATE = 20;
export const INPUT_SEND_RATE = 30;

export const PLAYER_SPEED = 4;
export const ROOM_BOUNDS = 9;
export const PLAYER_HEIGHT = 1.8;

export interface PlayerInput {
  seq: number;
  moveX: number;
  moveZ: number;
  yaw: number;
}

export interface JoinOptions {
  name: string;
}

export interface PlayerView {
  x: number;
  y: number;
  z: number;
  rotation: number;
  name: string;
  connected: boolean;
}

export interface MatchStateView {
  phase: string;
  players: Map<string, PlayerView>;
}

export const MAX_MATCH_PLAYERS = 16;
export const MIN_MATCH_PLAYERS = 2;

export const MATCH_PHASES = [
  "LOBBY",
  "BRIEFING",
  "VOTE",
  "ROOM_COUNTDOWN",
  "ROOM_PLAY",
  "ROOM_RESULT",
  "ELIMINATION",
  "FINAL",
  "ENDED",
] as const;

export type MatchPhase = (typeof MATCH_PHASES)[number];

export type PlayerStatus = "alive" | "eliminated" | "spectator";

export const MINIGAME_IDS = ["ledger-dash", "lamp-relay", "key-sprint", "bell-rush"] as const;

export type MinigameId = (typeof MINIGAME_IDS)[number];

export const NO_TEAM = -1;

export interface MatchVote {
  gameId: string;
}

export interface MatchPlayerView extends PlayerView {
  status: PlayerStatus;
  team: number;
}

export interface MatchFlowView {
  matchId: string;
  phase: string;
  secondsLeft: number;
  round: number;
  gameId: string;
  voteOptions: ArrayLike<string>;
  voteCounts: ArrayLike<number>;
  scoreA: number;
  scoreB: number;
  winnerTeam: number;
  winnerName: string;
  players: Map<string, MatchPlayerView>;
}

export interface RoundRecord {
  round: number;
  gameId: string;
  votes: Record<string, number>;
  teams: [string[], string[]];
  bye: string | null;
  scores: [number, number];
  winnerTeam: 0 | 1 | null;
  eliminated: string[];
}

export interface EliminationRecord {
  sessionId: string;
  name: string;
  round: number;
  reason: "lost" | "left";
}

export interface MatchResult {
  matchId: string;
  status: "lobby" | "in_progress" | "ended";
  startedAt: string | null;
  endedAt: string | null;
  players: Array<{ sessionId: string; name: string }>;
  rounds: RoundRecord[];
  eliminationOrder: EliminationRecord[];
  winner: { sessionId: string; name: string } | null;
}
