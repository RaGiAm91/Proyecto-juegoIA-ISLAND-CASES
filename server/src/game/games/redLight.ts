import { finishersNeeded, GAME_INFO, gameSpeedFactor, RED_LIGHT } from "@island-cases/shared";

import { distance, steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, lineSpawn } from "./base.js";

type Light = "green" | "warn" | "red";

const WARN_SECONDS = 0.75;
const RED_GRACE = 0.3;
const MOVE_TOLERANCE = 0.12;

export class RedLightGame extends BaseGame {
  readonly id = "red-light" as const;
  private light: Light = "green";
  private lightTimer = 3;
  private redElapsed = 0;
  private finishers = 0;
  private readonly anchors = new Map<string, { x: number; z: number }>();
  private readonly reactions = new Map<string, number>();

  constructor(scale: number) {
    super(GAME_INFO["red-light"].durationSeconds, scale);
  }

  override spawn(ctx: GameContext): void {
    lineSpawn(
      ctx,
      ctx.arena.centerX,
      ctx.arena.centerZ + RED_LIGHT.startZ - 1.5,
      RED_LIGHT.halfWidth * 1.7,
      0,
      1.4,
    );
    this.publish(ctx);
  }

  override start(ctx: GameContext): void {
    this.setLight(ctx, "green", 3 + ctx.rng() * 2);
  }

  override update(ctx: GameContext, dt: number): void {
    this.lightTimer -= dt;

    if (this.lightTimer <= 0) {
      if (this.light === "green") {
        this.setLight(ctx, "warn", WARN_SECONDS);
      } else if (this.light === "warn") {
        this.setLight(ctx, "red", 1.8 + ctx.rng() * 1.8);
      } else {
        const progress = ctx.time / this.duration;
        this.setLight(ctx, "green", 1.2 + ctx.rng() * (3.4 - 1.6 * progress));
      }
    }

    const finishZ = ctx.arena.centerZ + RED_LIGHT.finishZ;

    if (this.light === "red") {
      this.redElapsed += dt;

      if (this.redElapsed >= RED_GRACE) {
        for (const player of ctx.alive()) {
          if (player.safe) {
            continue;
          }

          const anchor = this.anchors.get(player.id);

          if (!anchor) {
            this.anchors.set(player.id, { x: player.x, z: player.z });
            continue;
          }

          if (distance(anchor, player) > MOVE_TOLERANCE || player.y > 0.05) {
            ctx.fx("shot", player);
            ctx.eliminate(player, "shot");
          }
        }
      }
    }

    for (const player of ctx.alive()) {
      if (!player.safe && player.z >= finishZ) {
        player.safe = true;
        this.finishers += 1;
        ctx.award(player, Math.max(10, 70 - this.finishers * 5));
        ctx.fx("finish", player);
      }
    }

    this.publish(ctx);
  }

  override isFinished(ctx: GameContext): boolean {
    const alive = ctx.alive();
    return (
      ctx.time >= this.duration ||
      alive.length === 0 ||
      alive.every((player) => player.safe) ||
      this.finishers >= finishersNeeded(ctx.startAlive)
    );
  }

  override finish(ctx: GameContext): void {
    for (const player of ctx.alive()) {
      if (!player.safe) {
        ctx.eliminate(player, "time-out");
      }
    }
  }

  override speedFactor(ctx: GameContext, player: Contestant): number {
    return gameSpeedFactor(this.id, player, ctx.partnerOf(player));
  }

  override botIntent(ctx: GameContext, bot: Contestant): BotIntent {
    const finishZ = ctx.arena.centerZ + RED_LIGHT.finishZ;

    if (bot.safe) {
      return steerTo(bot, bot.x, finishZ + 2.5, 0.4);
    }

    if (this.light !== "green") {
      const reaction = this.reactions.get(bot.id) ?? 0;
      const elapsed =
        this.light === "warn" ? WARN_SECONDS - this.lightTimer : WARN_SECONDS + this.redElapsed;

      if (elapsed < reaction) {
        return this.advance(ctx, bot, finishZ);
      }

      return { moveX: 0, moveZ: 0, jump: false, action: false };
    }

    return this.advance(ctx, bot, finishZ);
  }

  private advance(ctx: GameContext, bot: Contestant, finishZ: number): BotIntent {
    const partner = ctx.partnerOf(bot);
    const targetX =
      partner?.alive && !partner.safe ? partner.x + (bot.joinOrder % 2 === 0 ? 0.9 : -0.9) : bot.x;

    return steerTo(bot, targetX, finishZ + 2, 0.3);
  }

  private setLight(ctx: GameContext, light: Light, seconds: number): void {
    this.light = light;
    this.lightTimer = seconds;

    if (light === "red") {
      this.redElapsed = 0;
      this.anchors.clear();
    }

    if (light === "warn") {
      for (const player of ctx.participants) {
        if (player.bot) {
          const skill = player.brain.skill;
          const slip = ctx.rng() < 0.035 + 0.07 * (1 - skill);
          this.reactions.set(player.id, 0.2 + (1 - skill) * 0.4 + (slip ? 0.95 : ctx.rng() * 0.3));
        }
      }
    }

    this.publish(ctx);
  }

  private publish(ctx: GameContext): void {
    ctx.sync.tag = this.light;
    ctx.sync.a = Math.max(0, this.lightTimer);
    ctx.sync.n = this.finishers;
    ctx.sync.c = finishersNeeded(ctx.startAlive);
  }
}
