import { schema, t, type SchemaType } from "@colyseus/schema";

export const PlayerState = schema(
  {
    x: t.number().default(0),
    y: t.number().default(0),
    z: t.number().default(0),
    rotation: t.number().default(0),
    name: t.string().default("Investigador"),
    connected: t.boolean().default(true),
    status: t.string().default("alive"),
    team: t.int8().default(-1),
  },
  "PlayerState",
);

export type PlayerState = SchemaType<typeof PlayerState>;

export const MatchState = schema(
  {
    matchId: t.string().default(""),
    phase: t.string().default("LOBBY"),
    secondsLeft: t.uint8().default(0),
    round: t.uint8().default(0),
    gameId: t.string().default(""),
    voteOptions: t.array("string"),
    voteCounts: t.array("uint8"),
    scoreA: t.uint16().default(0),
    scoreB: t.uint16().default(0),
    winnerTeam: t.int8().default(-1),
    winnerName: t.string().default(""),
    players: t.map(PlayerState),
  },
  "MatchState",
);

export type MatchState = SchemaType<typeof MatchState>;
