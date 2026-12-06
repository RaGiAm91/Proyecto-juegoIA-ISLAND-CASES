import { DEFAULT_FILL_TEAMS, DEFAULT_PLAYER_NAME, MATCH_PHASES } from "@island-cases/shared";
import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerState = schema(
  {
    x: t.float32().default(0),
    y: t.float32().default(0),
    z: t.float32().default(0),
    rotation: t.float32().default(0),
    name: t.string().default(DEFAULT_PLAYER_NAME),
    slot: t.uint8().default(0),
    connected: t.boolean().default(true),
    team: t.int8().default(-1),
    ready: t.boolean().default(false),
    bot: t.boolean().default(false),
    alive: t.boolean().default(true),
    downed: t.boolean().default(false),
    carrying: t.boolean().default(false),
    safe: t.boolean().default(false),
    spectating: t.boolean().default(false),
    spectatorTarget: t.string().default(""),
    deathCause: t.string().default(""),
    arena: t.string().default(""),
    score: t.uint16().default(0),
    roundScore: t.uint16().default(0),
  },
  "PlayerState",
);

export type PlayerState = SchemaType<typeof PlayerState>;

export const TeamState = schema(
  {
    discoveredClues: t.array("string"),
  },
  "TeamState",
);

export type TeamState = SchemaType<typeof TeamState>;

export const GameSyncState = schema(
  {
    tag: t.string().default(""),
    cue: t.string().default(""),
    a: t.float32().default(0),
    b: t.float32().default(0),
    c: t.float32().default(0),
    n: t.uint8().default(0),
    tiles: t.array("uint8"),
  },
  "GameSyncState",
);

export type GameSyncState = SchemaType<typeof GameSyncState>;

export const MatchState = schema(
  {
    matchId: t.string().default(""),
    phase: t.string().default(MATCH_PHASES.LOBBY),
    timer: t.float32().default(0),
    phaseDuration: t.float32().default(0),
    round: t.uint8().default(0),
    hostId: t.string().default(""),
    fillTeams: t.uint8().default(DEFAULT_FILL_TEAMS),
    gameId: t.string().default(""),
    playedGames: t.array("string"),
    voteOptions: t.array("string"),
    voteCounts: t.array("uint8"),
    skips: t.uint8().default(0),
    humans: t.uint8().default(0),
    quota: t.uint8().default(0),
    fallen: t.uint8().default(0),
    winnerTeam: t.int8().default(-1),
    game: GameSyncState,
    players: t.map(PlayerState),
    teams: t.map(TeamState),
    eventLog: t.array("string"),
    openDoors: t.array("string"),
  },
  "MatchState",
);

export type MatchState = SchemaType<typeof MatchState>;
