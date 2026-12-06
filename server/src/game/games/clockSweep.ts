import { CLOCK, GAME_INFO, MAX_TEAMS } from "@island-cases/shared";

import { distance, steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, ringSpawn } from "./base.js";

const TAU = Math.PI * 2;
const DOWNED_SECONDS = 8;
const REVIVE_SECONDS = 1.6;
const REVIVE_RANGE = 1.8;
const SECOND_HAND_AT = 0.4;
export const CLOCK_REVIVES_PER_TEAM = 3;
const BOT_SPOT_MIN = 4.5;
const BOT_SPOT_RANGE = 3.5;
const GOLDEN_ANGLE = 2.399963;

interface Hand {
  angle: number;
  speed: number;
  direction: 1 | -1;
  active: boolean;
}

function wrap(angle: number): number {
  return ((angle % TAU) + TAU) % TAU;
}

export class ClockSweepGame extends BaseGame {
  readonly id = "clock-sweep" as const;
  private readonly hands: [Hand, Hand] = [
    { angle: 0, speed: 0.85, direction: 1, active: true },
    { angle: Math.PI, speed: 0.7, direction: -1, active: false },
  ];
  private readonly revivesUsed = new Map<number, number>();

  constructor(scale: number) {
    super(GAME_INFO["clock-sweep"].durationSeconds, scale);
  }

  override spawn(ctx: GameContext): void {
    ringSpawn(ctx, ctx.arena.centerX, ctx.arena.centerZ, 7.5);
    this.publish(ctx);
  }

  override update(ctx: GameContext, dt: number): void {
    const progress = Math.min(1, ctx.time / this.duration);
    const [first, second] = this.hands;
    first.speed = 0.8 + 1.15 * progress;
    second.speed = 0.7 + 0.95 * progress;

    if (!second.active && progress >= SECOND_HAND_AT) {
      second.active = true;
      second.angle = wrap(first.angle + Math.PI);
    }

    for (const hand of this.hands) {
      if (!hand.active) {
        continue;
      }

      const previous = hand.angle;
      hand.angle = wrap(hand.angle + hand.direction * hand.speed * dt);

      for (const player of ctx.alive()) {
        if (player.downed || player.immunity > 0 || player.y >= CLOCK.handHeight) {
          continue;
        }

        const r = distance(player, { x: ctx.arena.centerX, z: ctx.arena.centerZ });

        if (r < CLOCK.hubRadius || r > CLOCK.radius + 0.4) {
          continue;
        }

        const angle = this.angleOf(ctx, player);

        if (this.swept(previous, hand.angle, hand.direction, angle)) {
          this.hit(ctx, player);
        }
      }
    }

    this.updateDowned(ctx, dt);
    this.publish(ctx);
  }

  override finish(ctx: GameContext): void {
    const timeUp = ctx.time >= this.duration;

    for (const player of ctx.alive()) {
      if (player.downed && timeUp) {
        ctx.eliminate(player, "bled-out");
      } else if (player.downed) {
        player.downed = false;
        player.reviveProgress = 0;
      } else {
        ctx.award(player, 40);
      }
    }
  }

  override supported(ctx: GameContext, x: number, z: number): boolean {
    return Math.hypot(x - ctx.arena.centerX, z - ctx.arena.centerZ) <= CLOCK.radius;
  }

  override canMove(_ctx: GameContext, player: Contestant): boolean {
    return !player.downed;
  }

  override botIntent(ctx: GameContext, bot: Contestant): BotIntent {
    const partner = ctx.partnerOf(bot);
    let intent: BotIntent;

    if (partner?.alive && partner.downed && this.revivesLeft(bot.team) > 0) {
      intent = steerTo(bot, partner.x, partner.z, 1);
      bot.brain.hasTarget = false;
    } else {
      if (!bot.brain.hasTarget || bot.brain.timer >= bot.brain.reaction) {
        this.pickSpot(ctx, bot);
      }

      intent = steerTo(bot, bot.brain.targetX, bot.brain.targetZ, 0.6);
    }

    if (bot.y === 0 && bot.brain.jumpLock <= 0 && this.handIncoming(ctx, bot)) {
      bot.brain.jumpLock = 0.55;
      return { ...intent, jump: true };
    }

    return intent;
  }

  private pickSpot(ctx: GameContext, bot: Contestant): void {
    const shift = Math.floor(ctx.time / 9);
    const angle = (bot.team + 1) * GOLDEN_ANGLE + shift * 0.6;
    const radius = BOT_SPOT_MIN + ((bot.team * 0.37 + shift * 0.21) % 1) * BOT_SPOT_RANGE;
    const side = bot.joinOrder % 2 === 0 ? 0.55 : -0.55;
    const tangentX = -Math.sin(angle);
    const tangentZ = Math.cos(angle);

    bot.brain.targetX = ctx.arena.centerX + Math.cos(angle) * radius + tangentX * side;
    bot.brain.targetZ = ctx.arena.centerZ + Math.sin(angle) * radius + tangentZ * side;
    bot.brain.hasTarget = true;
    bot.brain.timer = 0;
    bot.brain.reaction = 9 - (ctx.time % 9);
  }

  private revivesLeft(team: number): number {
    return Math.max(0, CLOCK_REVIVES_PER_TEAM - (this.revivesUsed.get(team) ?? 0));
  }

  private handIncoming(ctx: GameContext, bot: Contestant): boolean {
    const angle = this.angleOf(ctx, bot);
    const skill = bot.brain.skill;

    for (const hand of this.hands) {
      if (!hand.active) {
        continue;
      }

      const ahead = wrap((angle - hand.angle) * hand.direction);
      const eta = ahead / hand.speed;
      const ideal = 0.3;
      const error = (ctx.rng() - 0.5) * (1 - skill) * 0.8;

      if (eta < ideal + error && eta > 0) {
        return true;
      }
    }

    return false;
  }

  private angleOf(ctx: GameContext, player: Contestant): number {
    return wrap(Math.atan2(player.z - ctx.arena.centerZ, player.x - ctx.arena.centerX));
  }

  private swept(from: number, to: number, direction: 1 | -1, target: number): boolean {
    const travelled = wrap((to - from) * direction);
    const offset = wrap((target - from) * direction);

    return offset > 0 && offset <= travelled;
  }

  private hit(ctx: GameContext, player: Contestant): void {
    const partner = ctx.partnerOf(player);

    if (partner?.alive && !partner.downed && this.revivesLeft(player.team) > 0) {
      player.downed = true;
      player.downedTimer = DOWNED_SECONDS;
      player.reviveProgress = 0;
      player.input = { moveX: 0, moveZ: 0, yaw: player.rotation, jump: false };
      ctx.fx("downed", player, { cause: "clock-hand" });
      return;
    }

    ctx.eliminate(player, "clock-hand");
  }

  private updateDowned(ctx: GameContext, dt: number): void {
    for (const player of ctx.alive()) {
      if (!player.downed) {
        continue;
      }

      const partner = ctx.partnerOf(player);
      const helping =
        partner?.alive === true && !partner.downed && distance(partner, player) <= REVIVE_RANGE;

      if (helping && partner) {
        player.reviveProgress += dt;

        if (player.reviveProgress >= REVIVE_SECONDS) {
          player.downed = false;
          player.reviveProgress = 0;
          player.immunity = 1.2;
          partner.stats.revives += 1;
          this.revivesUsed.set(player.team, (this.revivesUsed.get(player.team) ?? 0) + 1);
          ctx.award(partner, 25);
          ctx.fx("revived", player, { by: partner.id });
        }

        continue;
      }

      player.reviveProgress = Math.max(0, player.reviveProgress - dt * 0.5);
      player.downedTimer -= dt;

      if (player.downedTimer <= 0) {
        ctx.eliminate(player, "bled-out");
      }
    }
  }

  private publish(ctx: GameContext): void {
    const [first, second] = this.hands;
    ctx.sync.a = first.angle;
    ctx.sync.b = second.angle;
    ctx.sync.c = second.active ? 1 : 0;
    ctx.sync.tag = second.active ? "double" : "single";
    ctx.sync.tiles = Array.from({ length: MAX_TEAMS }, (_, team) => this.revivesLeft(team));
  }
}
