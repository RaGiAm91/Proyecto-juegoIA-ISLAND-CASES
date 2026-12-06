import type { ArenaDefinition, FxKind, GameId } from "@island-cases/shared";

export interface ContestantInput {
  moveX: number;
  moveZ: number;
  yaw: number;
  jump: boolean;
}

export interface ContestantStats {
  roomsSurvived: number;
  revives: number;
  distance: number;
  eliminatedRound: number;
}

export interface BotBrain {
  skill: number;
  timer: number;
  reaction: number;
  targetX: number;
  targetZ: number;
  hasTarget: boolean;
  jumpLock: number;
  voteAt: number;
  memory: number;
  stuck: number;
}

export interface Contestant {
  id: string;
  name: string;
  bot: boolean;
  autopilot: boolean;
  connected: boolean;
  joinOrder: number;
  slot: number;
  team: number;
  ready: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  rotation: number;
  input: ContestantInput;
  actionQueued: boolean;
  alive: boolean;
  downed: boolean;
  downedTimer: number;
  reviveProgress: number;
  carrying: boolean;
  safe: boolean;
  deathCause: string;
  deathOrder: number;
  arena: GameId | "";
  score: number;
  roundScore: number;
  knockX: number;
  knockZ: number;
  cooldown: number;
  immunity: number;
  vote: string | null;
  skipped: boolean;
  stats: ContestantStats;
  brain: BotBrain;
}

export interface GameSync {
  tag: string;
  cue: string;
  a: number;
  b: number;
  c: number;
  n: number;
  tiles: number[];
}

export interface BotIntent {
  moveX: number;
  moveZ: number;
  jump: boolean;
  action: boolean;
}

export interface GameContext {
  readonly rng: () => number;
  readonly arena: ArenaDefinition;
  readonly finalRound: boolean;
  readonly participants: readonly Contestant[];
  readonly time: number;
  readonly sync: GameSync;
  readonly startAlive: number;
  readonly quota: number;
  alive(): Contestant[];
  partnerOf(player: Contestant): Contestant | undefined;
  eliminate(player: Contestant, cause: string): void;
  fx(kind: FxKind, player: Contestant, extra?: { cause?: string; by?: string }): void;
  award(player: Contestant, points: number): void;
}

export interface MiniGame {
  readonly id: GameId;
  readonly duration: number;
  readonly quotaEnds: boolean;
  spawn(ctx: GameContext): void;
  start(ctx: GameContext): void;
  update(ctx: GameContext, dt: number): void;
  isFinished(ctx: GameContext): boolean;
  finish(ctx: GameContext): void;
  supported(ctx: GameContext, x: number, z: number): boolean;
  speedFactor(ctx: GameContext, player: Contestant): number;
  canMove(ctx: GameContext, player: Contestant): boolean;
  onAction(ctx: GameContext, player: Contestant): void;
  botIntent(ctx: GameContext, bot: Contestant, dt: number): BotIntent;
}

export const IDLE_INTENT: BotIntent = { moveX: 0, moveZ: 0, jump: false, action: false };

export function emptySync(): GameSync {
  return { tag: "", cue: "", a: 0, b: 0, c: 0, n: 0, tiles: [] };
}
