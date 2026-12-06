import {
  GAME_INFO,
  TILE_STATE,
  tileCenter,
  tileIndexAt,
  tileLayout,
  tileRing,
} from "@island-cases/shared";

import { steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, byTeam, place } from "./base.js";

const RING_WARNING = 3;
const LAST_TILE_HOLD = 1.5;
const PAIR_DROP_CHANCE = 0.6;

const RING_SCHEDULE = [
  { ring: 4, at: 0.18 },
  { ring: 3, at: 0.38 },
  { ring: 2, at: 0.58 },
  { ring: 1, at: 0.8 },
] as const;

export class LastTileGame extends BaseGame {
  readonly id = "last-tile" as const;
  private readonly layout = tileLayout("last-tile");
  private readonly tiles: number[];
  private readonly fallTimers: number[];
  private readonly rings: number[];
  private ringIndex = 0;
  private dropTimer = 2;
  private startAlive = 0;
  private lastTileTimer = 0;

  constructor(scale: number) {
    super(GAME_INFO["last-tile"].durationSeconds, scale);
    const count = this.layout.cols * this.layout.rows;
    this.tiles = Array.from({ length: count }, () => TILE_STATE.SOLID);
    this.fallTimers = Array.from({ length: count }, () => 0);
    this.rings = Array.from({ length: count }, (_, index) => tileRing(this.layout, index));
  }

  override spawn(ctx: GameContext): void {
    const candidates = this.rings
      .map((ring, index) => ({ ring, index }))
      .filter((tile) => tile.ring === 2 || tile.ring === 3)
      .map((tile) => tile.index);
    const players = byTeam(ctx.participants);
    const teams = [...new Set(players.map((player) => player.team))];
    const step = candidates.length / Math.max(teams.length, 1);

    for (const player of players) {
      const teamIndex = teams.indexOf(player.team);
      const tile = candidates[Math.floor(teamIndex * step) % candidates.length] ?? 0;
      const center = tileCenter(this.layout, tile);
      const offset = player.joinOrder % 2 === 0 ? 0.55 : -0.55;
      place(player, center.x + offset, center.z, 0);
    }

    this.publish(ctx);
  }

  override start(ctx: GameContext): void {
    this.dropTimer = 2.5;
    this.startAlive = ctx.alive().length;
    this.centerOn(this.pickFinalTile(ctx));
    this.publish(ctx);
  }

  private pickFinalTile(ctx: GameContext): number {
    const central = this.tiles
      .map((_, index) => index)
      .filter((index) => {
        const ring = tileRing(this.layout, index);
        return ring >= 1 && ring <= 2;
      });
    return central[Math.floor(ctx.rng() * central.length)] ?? 0;
  }

  private centerOn(finalTile: number): void {
    const cols = this.layout.cols;
    const finalCol = finalTile % cols;
    const finalRow = Math.floor(finalTile / cols);

    for (let index = 0; index < this.rings.length; index += 1) {
      const col = index % cols;
      const row = Math.floor(index / cols);
      this.rings[index] = Math.max(Math.abs(col - finalCol), Math.abs(row - finalRow));
    }
  }

  override isFinished(ctx: GameContext): boolean {
    return (
      ctx.time >= this.duration || ctx.alive().length === 0 || this.lastTileTimer >= LAST_TILE_HOLD
    );
  }

  override update(ctx: GameContext, dt: number): void {
    const progress = ctx.time / this.duration;

    for (let index = 0; index < this.tiles.length; index += 1) {
      if (this.tiles[index] !== TILE_STATE.WARNING) {
        continue;
      }

      this.fallTimers[index] = (this.fallTimers[index] ?? 0) - dt;

      if ((this.fallTimers[index] ?? 0) <= 0) {
        this.tiles[index] = TILE_STATE.GONE;
      }
    }

    const nextRing = RING_SCHEDULE[this.ringIndex];

    if (nextRing && progress >= nextRing.at) {
      this.ringIndex += 1;

      for (let index = 0; index < this.tiles.length; index += 1) {
        if ((this.rings[index] ?? 0) >= nextRing.ring) {
          this.warn(index, RING_WARNING);
        }
      }
    }

    if (this.tiles.filter((state) => state !== TILE_STATE.GONE).length <= 1) {
      this.lastTileTimer += dt;
    }

    this.dropTimer -= dt;

    if (this.dropTimer <= 0) {
      this.dropTimer = 1.3 - 0.95 * Math.min(1, progress);
      const count = ctx.rng() < PAIR_DROP_CHANCE ? 2 : 1;

      for (let drop = 0; drop < count; drop += 1) {
        this.dropRandomTile(ctx, 1.45 - 0.5 * Math.min(1, progress));
      }
    }

    this.publish(ctx);
  }

  override finish(ctx: GameContext): void {
    for (const player of ctx.alive()) {
      ctx.award(player, 40);
    }
  }

  override supported(_ctx: GameContext, x: number, z: number): boolean {
    const index = tileIndexAt(this.layout, x, z);
    return index >= 0 && this.tiles[index] !== TILE_STATE.GONE;
  }

  override botIntent(ctx: GameContext, bot: Contestant, dt: number): BotIntent {
    const brain = bot.brain;
    const safeRing = this.safeRing();
    const needsMove =
      !brain.hasTarget ||
      this.tiles[brain.memory] !== TILE_STATE.SOLID ||
      (this.rings[brain.memory] ?? 0) > safeRing;

    if (needsMove) {
      if (brain.hasTarget) {
        brain.hasTarget = false;
        brain.reaction = 0.1 + (1 - brain.skill) * 0.8 * ctx.rng();
      }

      brain.reaction -= dt;

      if (brain.reaction <= 0) {
        const target = this.pickTile(bot, safeRing, ctx);
        brain.memory = target;
        brain.hasTarget = target >= 0;
      }
    }

    if (!brain.hasTarget) {
      return { moveX: 0, moveZ: 0, jump: false, action: false };
    }

    const center = tileCenter(this.layout, brain.memory);
    const intent = steerTo(bot, center.x, center.z, 0.35);
    const length = Math.hypot(intent.moveX, intent.moveZ);

    if (length > 0 && bot.y === 0 && brain.jumpLock <= 0) {
      const aheadX = bot.x + (intent.moveX / length) * 1.1;
      const aheadZ = bot.z + (intent.moveZ / length) * 1.1;

      if (!this.supported(ctx, aheadX, aheadZ) && ctx.rng() < 0.4 + brain.skill * 0.6) {
        brain.jumpLock = 0.7;
        return { ...intent, jump: true };
      }
    }

    return intent;
  }

  private safeRing(): number {
    const next = RING_SCHEDULE[this.ringIndex];
    return next ? next.ring - 1 : 0;
  }

  private pickTile(bot: Contestant, safeRing: number, ctx: GameContext): number {
    let best = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let index = 0; index < this.tiles.length; index += 1) {
      if (this.tiles[index] !== TILE_STATE.SOLID || (this.rings[index] ?? 0) > safeRing) {
        continue;
      }

      const center = tileCenter(this.layout, index);
      const score =
        Math.hypot(center.x - bot.x, center.z - bot.z) +
        (this.rings[index] ?? 0) * 0.8 +
        ctx.rng() * (1.5 - bot.brain.skill);

      if (score < bestScore) {
        best = index;
        bestScore = score;
      }
    }

    return best;
  }

  private warn(index: number, seconds: number): void {
    if (this.tiles[index] !== TILE_STATE.SOLID) {
      return;
    }

    this.tiles[index] = TILE_STATE.WARNING;
    this.fallTimers[index] = seconds;
  }

  private dropRandomTile(ctx: GameContext, warning: number): void {
    const alive = ctx.alive();
    const targeted = ctx.rng() < 0.65 && alive.length > 0;

    if (targeted) {
      const victim = alive[Math.floor(ctx.rng() * alive.length)];
      const index = victim ? tileIndexAt(this.layout, victim.x, victim.z) : -1;

      if (index >= 0 && (this.rings[index] ?? 0) > 0 && this.tiles[index] === TILE_STATE.SOLID) {
        this.warn(index, warning);
        return;
      }
    }

    const solid = this.tiles
      .map((state, index) => ({ state, index }))
      .filter((tile) => tile.state === TILE_STATE.SOLID && (this.rings[tile.index] ?? 0) > 0);
    const pick = solid[Math.floor(ctx.rng() * solid.length)];

    if (pick) {
      this.warn(pick.index, warning);
    }
  }

  private publish(ctx: GameContext): void {
    ctx.sync.tiles = [...this.tiles];
    ctx.sync.n = this.tiles.filter((state) => state !== TILE_STATE.GONE).length;
    const next = RING_SCHEDULE[this.ringIndex];
    ctx.sync.a = next ? Math.max(0, next.at * this.duration - ctx.time) : 0;
    ctx.sync.b = this.startAlive - ctx.alive().length;
    ctx.sync.c = Math.max(0, this.duration - ctx.time);
    ctx.sync.tag = next ? "shrinking" : "final";
  }
}
