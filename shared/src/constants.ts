export const PROTOCOL_VERSION = "0.1.0";
export const ROOM_NAME = "match";
export const DEFAULT_SERVER_PORT = 2567;

export const MAX_PLAYERS = 20;
export const TEAM_SIZE = 2;
export const MAX_TEAMS = 10;
export const TICK_RATE = 20;
export const INPUT_SEND_RATE = 30;

export const PLAYER_SPEED = 4.8;
export const ROOM_BOUNDS = 39;
export const ISLAND_RADIUS = 38;
export const WAREHOUSE_SHORE = { x: 31, z: -19, radius: 9 } as const;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.35;
export const INTERACTION_RADIUS = 1.6;

export const MIN_PLAYER_NAME_LENGTH = 1;
export const MAX_PLAYER_NAME_LENGTH = 20;
export const DEFAULT_PLAYER_NAME = "Investigador";

export const LOCAL_CORRECTION_THRESHOLD = 0.75;
export const LOCAL_CORRECTION_RATE = 8;
export const REMOTE_INTERPOLATION_RATE = 12;

export const MATCH_PHASES = {
  LOBBY: "LOBBY",
  INTRO: "INTRO",
  BRIEFING: "BRIEFING",
  VOTE: "VOTE",
  ROOM_INTRO: "ROOM_INTRO",
  ROOM_PLAY: "ROOM_PLAY",
  ROOM_RESULT: "ROOM_RESULT",
  FINAL: "FINAL",
} as const;

export const MAX_ROUNDS = 4;

export function roundLabel(round: number): string {
  return round > MAX_ROUNDS
    ? `Ronda extra ${round - MAX_ROUNDS}`
    : `Ronda ${round} de ${MAX_ROUNDS}`;
}
export const DEFAULT_FILL_TEAMS = 8;
export const LOBBY_COUNTDOWN_SECONDS = 4;
export const INTRO_CARDS_SECONDS = 6;
export const INTRO_WALK_SECONDS = 6;
export const INTRO_FADE_SECONDS = 0.9;

export const GRAVITY = 24;
export const JUMP_SPEED = 8;
export const FALL_DEATH_Y = -9;
export const SNAP_DISTANCE = 4;
