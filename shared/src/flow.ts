export const MAX_MATCH_PLAYERS = 16;
export const MIN_MATCH_PLAYERS = 2;

export const FLOW_PHASES = [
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

export type FlowPhase = (typeof FLOW_PHASES)[number];

export type PlayerStatus = "alive" | "eliminated" | "spectator";

export const MINIGAME_IDS = ["ledger-dash", "lamp-relay", "key-sprint", "bell-rush"] as const;

export type MinigameId = (typeof MINIGAME_IDS)[number];

export const NO_TEAM = -1;

export interface MatchVote {
  gameId: string;
}

export interface MatchFlowView {
  matchId: string;
  flowPhase: string;
  flowSeconds: number;
  round: number;
  gameId: string;
  voteOptions: ArrayLike<string>;
  voteCounts: ArrayLike<number>;
  scoreA: number;
  scoreB: number;
  winnerTeam: number;
  winnerName: string;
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
