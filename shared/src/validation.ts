import { z } from "zod";

import type { MatchVote } from "./flow.js";
import { MAX_PLAYER_NAME_LENGTH, MIN_PLAYER_NAME_LENGTH, ROOM_BOUNDS } from "./constants.js";
import type {
  DebugSetPositionPayload,
  DoorInteractPayload,
  HubInteractPayload,
  InspectPayload,
  JoinOptions,
  PlayerInput,
  ReadyPayload,
} from "./types.js";

export const playerInputSchema: z.ZodType<PlayerInput> = z.object({
  seq: z.number().int().nonnegative(),
  moveX: z.number().min(-1).max(1),
  moveZ: z.number().min(-1).max(1),
  yaw: z.number().finite(),
});

export const playerNameSchema = z
  .string()
  .trim()
  .min(MIN_PLAYER_NAME_LENGTH)
  .max(MAX_PLAYER_NAME_LENGTH)
  .transform((name) => name.replace(/\s+/g, " "));

export const readySchema: z.ZodType<ReadyPayload> = z.object({
  ready: z.boolean(),
});

export const inspectSchema: z.ZodType<InspectPayload> = z.object({
  clueId: z.string().min(1).max(64),
});

export const hubInteractSchema: z.ZodType<HubInteractPayload> = z.object({
  interactableId: z.string().min(1).max(64),
});

export const doorInteractSchema: z.ZodType<DoorInteractPayload> = z.object({
  doorId: z.string().min(1).max(64),
});

export const joinOptionsSchema: z.ZodType<JoinOptions> = z.object({
  name: playerNameSchema,
});

export const debugSetPositionSchema: z.ZodType<DebugSetPositionPayload> = z.object({
  x: z.number().finite().min(-ROOM_BOUNDS).max(ROOM_BOUNDS),
  z: z.number().finite().min(-ROOM_BOUNDS).max(ROOM_BOUNDS),
});

export const matchVoteSchema: z.ZodType<MatchVote> = z.object({
  gameId: z.string().min(1).max(32),
});

export const emptyPayloadSchema = z.union([z.undefined(), z.null(), z.object({}).strict()]);
