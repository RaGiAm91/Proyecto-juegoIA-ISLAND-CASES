import { GAME_INFO, MAX_TEAMS, THRONE } from "@island-cases/shared";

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

  constructor(scale: number) {
    super(GAME_INFO.throne.durationSeconds, scale);
  }

  override spawn(ctx: GameContext): void {
    ringSpawn(ctx, ctx.arena.centerX, ctx.arena.centerZ, THRONE.halfSize - 2.5);
    this.publish(ctx, "empty", -1);
  }

  override update(ctx: GameContext, dt: number): void {
    const onHill = ctx.alive().filter((player) => player.y > -0.3 && this.onHill(ctx, player));
    const teams = new Set(onHill.map((player) => player.team));
    let state = teams.size === 0 ? "empty" : "contested";
    let holder = -1;

    if (teams.size === 1) {
      holder = onHill[0]?.team ?? -1;
      state = "held";
      const total = (this.points.get(holder) ?? 0) + dt;
      this.points.set(holder, total);
      const whole = Math.floor(total);
      const already = this.awarded.get(holder) ?? 0;

      if (whole > already) {
        this.awarded.set(holder, whole);

        for (const player of onHill) {
          ctx.award(player, (whole - already) * 2);
        }
      }
    }

    this.publish(ctx, state, holder);
  }

  override finish(ctx: GameContext): void {
    const aliveTeams = [...new Set(ctx.alive().map((player) => player.team))];

    if (aliveTeams.length < 2) {
      return;
    }

    const ranked = aliveTeams
      .map((team) => ({ team, points: this.points.get(team) ?? 0, tiebreak: ctx.rng() }))
      .sort((a, b) => a.points - b.points || a.tiebreak - b.tiebreak);
    const losers = new Set(
      ranked.slice(0, Math.floor(ranked.length / 2)).map((entry) => entry.team),
    );

    for (const player of ctx.alive()) {
      if (losers.has(player.team)) {
        ctx.eliminate(player, "dethroned");
      }
    }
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
    const center = { x: ctx.arena.centerX, z: ctx.arena.centerZ };
    const rivals = ctx
      .alive()
      .filter((player) => player.team !== bot.team && distance(player, bot) < SHOVE_RANGE * 0.9);
    const edge = Math.max(Math.abs(bot.x - center.x), Math.abs(bot.z - center.z));
    const offset = (bot.joinOrder % 3) - 1;
    const aggression = 0.04 + bot.brain.skill * 0.08;
    const action = bot.cooldown <= 0 && rivals.length > 0 && ctx.rng() < aggression;

    if (edge > THRONE.halfSize - 2) {
      return { ...steerTo(bot, center.x, center.z, 0.5), action };
    }

    const rival = nearest(bot, rivals);

    if (rival && this.onHill(ctx, rival) && bot.brain.skill > 0.6) {
      return { ...steerTo(bot, rival.x, rival.z, 0.8), action };
    }

    return {
      ...steerTo(bot, center.x + offset * 0.9, center.z + offset * 0.6, 0.6),
      action,
    };
  }

  private onHill(ctx: GameContext, player: Contestant): boolean {
    return distance(player, { x: ctx.arena.centerX, z: ctx.arena.centerZ }) <= THRONE.hillRadius;
  }

  private publish(ctx: GameContext, state: string, holder: number): void {
    ctx.sync.tag = state;
    ctx.sync.n = holder + 1;
    ctx.sync.tiles = Array.from({ length: MAX_TEAMS }, (_, team) =>
      Math.min(255, Math.floor(this.points.get(team) ?? 0)),
    );
  }
}
