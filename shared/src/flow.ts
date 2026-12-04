import type { GameId } from "./games.js";

export const NO_TEAM = -1;

export const TEAM_NAMES: readonly string[] = [
  "Ases",
  "Reinas",
  "Reyes",
  "Jotas",
  "Comodines",
  "Dieces",
  "Nueves",
  "Ochos",
  "Sietes",
  "Treses",
];

export const TEAM_COLORS: readonly string[] = [
  "#D4AF37",
  "#D8485A",
  "#3FB47E",
  "#4F86E8",
  "#B07CE0",
  "#E0663F",
  "#2BB3B1",
  "#E06C9F",
  "#E8DCC2",
  "#A3C639",
];

export function teamName(team: number): string {
  return TEAM_NAMES[team] ?? "Sin pareja";
}

export function teamColor(team: number): string {
  return TEAM_COLORS[team] ?? "#8C857A";
}

export const PHASE_LABELS: Readonly<Record<string, string>> = {
  LOBBY: "Sala de espera",
  INTRO: "Llegada a la isla",
  BRIEFING: "El Anfitrión",
  VOTE: "Votación",
  ROOM_INTRO: "Preparados",
  ROOM_PLAY: "En juego",
  ROOM_RESULT: "Resultado",
  FINAL: "Fin de la noche",
};

export type FxKind =
  "eliminated" | "downed" | "revived" | "pass" | "shove" | "finish" | "shot" | "tile" | "spared";

export interface FxEvent {
  kind: FxKind;
  id: string;
  x: number;
  z: number;
  cause?: string;
  by?: string;
}

export interface ResultMember {
  id: string;
  name: string;
  slot: number;
  bot: boolean;
  alive: boolean;
  score: number;
  roomsSurvived: number;
  revives: number;
  distance: number;
  deathCause: string;
  eliminatedRound: number;
}

export interface ResultTeam {
  team: number;
  name: string;
  color: string;
  placement: number;
  score: number;
  alive: boolean;
  members: ResultMember[];
}

export interface RoundSummary {
  round: number;
  gameId: GameId;
  votes: Record<string, number>;
  eliminated: string[];
  survivors: number;
  durationSeconds: number;
}

export interface Highlight {
  label: string;
  name: string;
  value: string;
}

export interface MatchResults {
  matchId: string;
  status: "lobby" | "in_progress" | "ended";
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number;
  winnerTeam: number;
  rounds: RoundSummary[];
  teams: ResultTeam[];
  highlights: Highlight[];
}

export const DEATH_CAUSES: Readonly<Record<string, string>> = {
  fell: "Cayó al vacío",
  shot: "El retrato le vio moverse",
  "time-out": "No cruzó a tiempo",
  "clock-hand": "Le alcanzó la aguja",
  "bled-out": "Nadie llegó a reanimarle",
  "black-card": "Ardió con la carta negra",
  dethroned: "Perdió el trono",
  "wrong-suit": "Eligió el palo equivocado",
  left: "Abandonó la partida",
};

export function deathCauseLabel(cause: string): string {
  return DEATH_CAUSES[cause] ?? "Eliminado";
}
