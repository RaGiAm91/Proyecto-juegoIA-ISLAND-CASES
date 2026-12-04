import { BALLROOM, GAME_INFO, gameSpeedFactor } from "@island-cases/shared";

import { blend, distance, nearest, steerAway, steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, ringSpawn } from "./base.js";

type Stage = "pause" | "wave";

const TAG_RANGE = 1.05;
const SACRIFICE_RANGE = 1.8;
const PASS_IMMUNITY = 1.2;
const MAX_WAVES = 5;

export class BlackCardGame extends BaseGame {
  readonly id = "black-card" as const;
  private stage: Stage = "pause";
  private stageTimer = 3;
  private wave = 0;
  private startCount = 0;
  private readonly dealt = new Map<string, number>();

  constructor(scale: number) {
    super(GAME_INFO["black-card"].durationSeconds, scale);
  }

  override spawn(ctx: GameContext): void {
    ringSpawn(ctx, ctx.arena.centerX, ctx.arena.centerZ, 8.5);
    this.publish(ctx);
  }

  override start(ctx: GameContext): void {
    this.startCount = ctx.alive().length;
    this.stage = "pause";
    this.stageTimer = 3;
    this.publish(ctx);
  }

  override update(ctx: GameContext, dt: number): void {
    this.stageTimer -= dt;

    if (this.stage === "pause") {
      if (this.stageTimer <= 0 && !this.enoughLosses(ctx)) {
        this.beginWave(ctx);
      }
    } else {
      this.passCards(ctx);

      if (this.stageTimer <= 0) {
        this.burn(ctx);
        this.stage = "pause";
        this.stageTimer = 4;
      }
    }

    this.publish(ctx);
  }

  override isFinished(ctx: GameContext): boolean {
    if (ctx.alive().length === 0) {
      return true;
    }

    if (this.stage === "pause" && this.stageTimer <= 0 && this.enoughLosses(ctx)) {
      return true;
    }

    return ctx.time >= this.duration;
  }

  override finish(ctx: GameContext): void {
    if (this.stage === "wave") {
      this.burn(ctx);
    }

    for (const player of ctx.alive()) {
      ctx.award(player, 40);
    }
  }

  override speedFactor(ctx: GameContext, player: Contestant): number {
    return gameSpeedFactor(this.id, player, ctx.partnerOf(player));
  }

  override onAction(ctx: GameContext, player: Contestant): void {
    const partner = ctx.partnerOf(player);

    if (
      this.stage !== "wave" ||
      player.carrying ||
      !partner?.alive ||
      !partner.carrying ||
      distance(partner, player) > SACRIFICE_RANGE
    ) {
      return;
    }

    partner.carrying = false;
    partner.immunity = PASS_IMMUNITY;
    player.carrying = true;
    player.cooldown = 0.6;
    ctx.award(player, 30);
    ctx.fx("pass", player, { by: partner.id, cause: "sacrifice" });
  }

  override botIntent(ctx: GameContext, bot: Contestant): BotIntent {
    const alive = ctx.alive();
    const partner = ctx.partnerOf(bot);
    const center = { x: ctx.arena.centerX, z: ctx.arena.centerZ };

    if (this.stage === "wave" && bot.carrying) {
      const prey = nearest(
        bot,
        alive.filter(
          (player) => !player.carrying && player.team !== bot.team && player.immunity <= 0,
        ),
      );

      return prey ? steerTo(bot, prey.x, prey.z, 0) : steerTo(bot, center.x, center.z, 1);
    }

    if (
      this.stage === "wave" &&
      partner?.alive &&
      partner.carrying &&
      !partner.bot &&
      this.stageTimer < 4 &&
      bot.brain.skill > 0.7
    ) {
      const near = distance(partner, bot) <= SACRIFICE_RANGE * 0.8;
      return { ...steerTo(bot, partner.x, partner.z, 0.5), action: near };
    }

    const hunter = nearest(
      bot,
      alive.filter((player) => player.carrying && player.team !== bot.team),
    );

    if (this.stage === "wave" && hunter && distance(hunter, bot) < 6 + bot.brain.skill * 3) {
      const away = steerAway(bot, hunter.x, hunter.z);
      const wall =
        Math.max(Math.abs(bot.x - center.x), Math.abs(bot.z - center.z)) / BALLROOM.halfSize;
      const toCenter = steerTo(bot, center.x, center.z, 0);
      const jitter = { moveX: ctx.rng() - 0.5, moveZ: ctx.rng() - 0.5, jump: false, action: false };

      return blend(blend(away, toCenter, Math.max(0, wall - 0.55) * 1.6), jitter, 0.15);
    }

    const angle = bot.brain.timer * 0.3 + bot.joinOrder;
    return steerTo(bot, center.x + Math.cos(angle) * 6, center.z + Math.sin(angle) * 6, 0.8);
  }

  private enoughLosses(ctx: GameContext): boolean {
    const alive = ctx.alive();
    const teams = new Set(alive.map((player) => player.team));

    return (
      this.wave >= MAX_WAVES ||
      teams.size <= 1 ||
      alive.length <= Math.max(2, Math.ceil(this.startCount * 0.6))
    );
  }

  private beginWave(ctx: GameContext): void {
    this.wave += 1;
    this.stage = "wave";
    this.stageTimer = Math.max(10, 23 - this.wave * 3);
    const alive = ctx.alive();
    const holders = Math.max(1, Math.round(alive.length * 0.2));
    const shuffled = [...alive];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(ctx.rng() * (index + 1));
      [shuffled[index], shuffled[swap]] = [
        shuffled[swap] as Contestant,
        shuffled[index] as Contestant,
      ];
    }

    shuffled.sort((a, b) => (this.dealt.get(a.id) ?? 0) - (this.dealt.get(b.id) ?? 0));
    const chosenTeams = new Set<number>();
    let given = 0;

    for (const player of shuffled) {
      player.carrying = false;
      player.immunity = 0;
    }

    for (const player of shuffled) {
      if (given >= holders) {
        break;
      }

      if (chosenTeams.has(player.team)) {
        continue;
      }

      chosenTeams.add(player.team);
      this.dealt.set(player.id, (this.dealt.get(player.id) ?? 0) + 1);
      player.carrying = true;
      given += 1;
    }
  }

  private passCards(ctx: GameContext): void {
    const alive = ctx.alive();

    for (const holder of alive) {
      if (!holder.carrying || holder.cooldown > 0) {
        continue;
      }

      const target = alive.find(
        (other) =>
          other !== holder &&
          !other.carrying &&
          other.team !== holder.team &&
          other.immunity <= 0 &&
          distance(holder, other) <= TAG_RANGE,
      );

      if (!target) {
        continue;
      }

      holder.carrying = false;
      holder.immunity = PASS_IMMUNITY;
      target.carrying = true;
      target.cooldown = 0.5;
      ctx.award(holder, 5);
      ctx.fx("pass", target, { by: holder.id });
    }
  }

  private burn(ctx: GameContext): void {
    for (const player of ctx.alive()) {
      if (player.carrying) {
        ctx.eliminate(player, "black-card");
      }
    }
  }

  private publish(ctx: GameContext): void {
    ctx.sync.tag = this.stage;
    ctx.sync.a = Math.max(0, this.stageTimer);
    ctx.sync.n = this.wave;
    ctx.sync.c = MAX_WAVES;
    ctx.sync.b = ctx.time;
  }
}
