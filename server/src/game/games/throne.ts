import {
  GAME_INFO,
  MAX_TEAMS,
  THRONE,
  throneCircle,
  throneStageSeconds,
  type ThroneCircle,
} from "@island-cases/shared";

import { distance, nearest, steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, ringSpawn } from "./base.js";

const SHOVE_RANGE = 2.4;
const SHOVE_FORCE = 13;
const SHOVE_COOLDOWN = 1.6;

export class ThroneGame extends BaseGame {
  readonly id = "throne" as const;
  private readonly points = new Map<number, number>();
  private readonly awarded = new Map<number, number>();
  private seed = 0;
  private stage = 0;
  private stageTimer: number = THRONE.firstSeconds;

  constructor(scale: number) {
    super(GAME_INFO.throne.durationSeconds, scale);
  }

  override spawn(ctx: GameContext): void {
    ringSpawn(ctx, ctx.arena.centerX, ctx.arena.centerZ, THRONE.halfSize - 2.5);
    this.publish(ctx, "empty", -1);
  }

  override start(ctx: GameContext): void {
    this.seed = Math.floor(ctx.rng() * 0xffff);
    this.stage = 0;
    this.stageTimer = throneStageSeconds(0);
    this.publish(ctx, "empty", -1);
  }

  override update(ctx: GameContext, dt: number): void {
    const onHill = ctx.alive().filter((player) => player.y > -0.3 && this.onHill(ctx, player));
    const teams = new Set(onHill.map((player) => player.team));
    const rate = teams.size === 1 ? 2 : 1;
    const holder = teams.size === 1 ? (onHill[0]?.team ?? -1) : -1;
    const state = teams.size === 0 ? "empty" : teams.size === 1 ? "held" : "contested";

    for (const team of teams) {
      const total = (this.points.get(team) ?? 0) + dt * rate;
      this.points.set(team, total);
      const whole = Math.floor(total);
      const already = this.awarded.get(team) ?? 0;

      if (whole > already) {
        this.awarded.set(team, whole);

        for (const player of onHill) {
          if (player.team === team) {
            ctx.award(player, whole - already);
          }
        }
      }
    }

    this.stageTimer -= dt;

    if (this.stageTimer <= 0) {
      this.closeCircle(ctx);
    }

    this.publish(ctx, state, holder);
  }

  override isFinished(ctx: GameContext): boolean {
    const teams = new Set(ctx.alive().map((player) => player.team));
    return ctx.time >= this.duration || teams.size <= 1;
  }

  override supported(ctx: GameContext, x: number, z: number): boolean {
    return (
      Math.abs(x - ctx.arena.centerX) <= THRONE.halfSize &&
      Math.abs(z - ctx.arena.centerZ) <= THRONE.halfSize
    );
  }

  override onAction(ctx: GameContext, player: Contestant): void {
    player.cooldown = SHOVE_COOLDOWN;
    let pushed = false;

    for (const other of ctx.alive()) {
      if (other === player || other.team === player.team) {
        continue;
      }

      const d = distance(player, other);

      if (d > SHOVE_RANGE) {
        continue;
      }

      const dx = (other.x - player.x) / (d || 1);
      const dz = (other.z - player.z) / (d || 1);
      const force = SHOVE_FORCE * (1 - (d / SHOVE_RANGE) * 0.5);
      other.knockX += dx * force;
      other.knockZ += dz * force;
      pushed = true;
    }

    ctx.fx("shove", player, pushed ? { cause: "hit" } : undefined);
  }

  override botIntent(ctx: GameContext, bot: Contestant): BotIntent {
    const current = this.circle(ctx, this.stage);
    const next = this.circle(ctx, this.stage + 1);
    const inside = distance(bot, current) <= current.radius - 0.4;
    const rivals = ctx
      .alive()
      .filter((player) => player.team !== bot.team && distance(player, bot) < SHOVE_RANGE * 0.9);
    const aggression = 0.04 + bot.brain.skill * 0.08;
    const action = bot.cooldown <= 0 && rivals.length > 0 && ctx.rng() < aggression;
    const closing = this.stageTimer < THRONE.warning;

    if (closing && inside) {
      const towardX = next.x - current.x;
      const towardZ = next.z - current.z;
      const length = Math.hypot(towardX, towardZ) || 1;
      const lean = Math.max(0, current.radius - 0.9) * bot.brain.skill;

      return {
        ...steerTo(
          bot,
          current.x + (towardX / length) * lean,
          current.z + (towardZ / length) * lean,
          0.4,
        ),
        action,
      };
    }

    const rival = nearest(bot, rivals);

    if (inside && rival && this.onHill(ctx, rival) && bot.brain.skill > 0.6) {
      return { ...steerTo(bot, rival.x, rival.z, 0.8), action };
    }

    const offset = (bot.joinOrder % 3) - 1;
    const spread = Math.min(0.9, current.radius * 0.35);

    return {
      ...steerTo(bot, current.x + offset * spread, current.z - offset * spread * 0.6, 0.5),
      action,
    };
  }

  private closeCircle(ctx: GameContext): void {
    for (const player of ctx.alive()) {
      if (!this.onHill(ctx, player)) {
        ctx.eliminate(player, "dethroned");
      }
    }

    this.stage += 1;
    this.stageTimer = throneStageSeconds(this.stage);
  }

  private circle(ctx: GameContext, stage: number): ThroneCircle {
    const local = throneCircle(stage, this.seed);
    return { x: ctx.arena.centerX + local.x, z: ctx.arena.centerZ + local.z, radius: local.radius };
  }

  private onHill(ctx: GameContext, player: Contestant): boolean {
    const circle = this.circle(ctx, this.stage);
    return distance(player, circle) <= circle.radius;
  }

  private publish(ctx: GameContext, state: string, holder: number): void {
    ctx.sync.tag = state;
    ctx.sync.n = holder + 1;
    ctx.sync.c = this.stage;
    ctx.sync.b = this.seed;
    ctx.sync.a = Math.max(0, this.stageTimer);
    ctx.sync.cue = this.stageTimer <= THRONE.warning ? "closing" : "";
    ctx.sync.tiles = Array.from({ length: MAX_TEAMS }, (_, team) =>
      Math.min(255, Math.floor(this.points.get(team) ?? 0)),
    );
  }
}
