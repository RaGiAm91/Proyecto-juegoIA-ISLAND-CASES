import {
  encodeSuitTile,
  GAME_INFO,
  SUIT_ORDER,
  tileCenter,
  tileIndexNear,
  tileLayout,
} from "@island-cases/shared";

import { distance, steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext } from "../types.js";
import { BaseGame, byTeam, place } from "./base.js";

type Stage = "show" | "seek" | "drop" | "rest";

const ROUNDS = 7;
const DROP_SECONDS = 2.2;
const REST_SECONDS = 1.3;

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * Math.min(1, Math.max(0, amount));
}

export class SuitMemoryGame extends BaseGame {
  readonly id = "suit-memory" as const;
  private readonly layout = tileLayout("suit-memory");
  private suits: number[] = [];
  private stage: Stage = "rest";
  private stageTimer = 0;
  private roundIndex = 0;
  private cue = 0;
  private done = false;

  constructor(scale: number) {
    super(GAME_INFO["suit-memory"].durationSeconds, scale);
    this.suits = Array.from(
      { length: this.layout.cols * this.layout.rows },
      (_, index) => index % 4,
    );
  }

  override spawn(ctx: GameContext): void {
    const players = byTeam(ctx.participants);
    const count = this.suits.length;

    players.forEach((player, index) => {
      const tile = tileCenter(this.layout, index % count);
      const lap = Math.floor(index / count);
      place(player, tile.x + (lap === 0 ? -0.6 : 0.6), tile.z, 0);
    });

    this.publish(ctx);
  }

  override start(ctx: GameContext): void {
    this.beginRound(ctx);
  }

  override update(ctx: GameContext, dt: number): void {
    if (this.done) {
      return;
    }

    this.stageTimer -= dt;

    if (this.stageTimer > 0) {
      this.publish(ctx);
      return;
    }

    switch (this.stage) {
      case "show":
        this.stage = "seek";
        this.stageTimer = lerp(4.8, 3.2, this.roundIndex / (ROUNDS - 1));
        break;
      case "seek":
        this.stage = "drop";
        this.stageTimer = DROP_SECONDS;
        break;
      case "drop":
        this.stage = "rest";
        this.stageTimer = REST_SECONDS;
        this.roundIndex += 1;

        for (const player of ctx.alive()) {
          ctx.award(player, 5);
        }
        break;
      case "rest":
        if (this.roundIndex >= ROUNDS) {
          this.done = true;
        } else {
          this.beginRound(ctx);
        }
        break;
    }

    this.publish(ctx);
  }

  override isFinished(ctx: GameContext): boolean {
    return this.done || ctx.time >= this.duration || ctx.alive().length === 0;
  }

  override finish(ctx: GameContext): void {
    for (const player of ctx.alive()) {
      ctx.award(player, 30);
    }
  }

  override supported(_ctx: GameContext, x: number, z: number): boolean {
    const index = tileIndexNear(this.layout, x, z);
    return index >= 0 && !this.isGone(index);
  }

  override botIntent(ctx: GameContext, bot: Contestant, dt: number): BotIntent {
    const brain = bot.brain;

    if (this.stage === "seek" || this.stage === "drop") {
      if (!brain.hasTarget) {
        brain.hasTarget = true;
        brain.reaction = 0.2 + (1 - brain.skill) * 0.8 * ctx.rng();
        const recall = 0.84 + brain.skill * 0.14 - this.roundIndex * 0.015;
        brain.memory = ctx.rng() < recall ? this.nearestTile(bot, this.cue) : this.randomTile(ctx);
      }

      if (brain.reaction > 0) {
        brain.reaction -= dt;
        return { moveX: 0, moveZ: 0, jump: false, action: false };
      }

      const center = tileCenter(this.layout, brain.memory);
      return steerTo(bot, center.x, center.z, 0.45);
    }

    brain.hasTarget = false;
    const partner = ctx.partnerOf(bot);

    if (partner?.alive && distance(partner, bot) > 2.5) {
      return steerTo(bot, partner.x, partner.z, 1.2);
    }

    return { moveX: 0, moveZ: 0, jump: false, action: false };
  }

  private beginRound(ctx: GameContext): void {
    this.cue = Math.floor(ctx.rng() * 4);
    const cueCount = this.roundIndex < 4 ? 4 : Math.max(2, 7 - this.roundIndex);
    const others = SUIT_ORDER.map((_suit, index) => index).filter((suit) => suit !== this.cue);
    const pool: number[] = Array.from({ length: cueCount }, () => this.cue);

    while (pool.length < this.suits.length) {
      pool.push(others[pool.length % others.length] ?? 0);
    }

    for (let index = pool.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(ctx.rng() * (index + 1));
      const value = pool[index] ?? 0;
      pool[index] = pool[swap] ?? 0;
      pool[swap] = value;
    }

    this.suits = pool;
    this.stage = "show";
    this.stageTimer = lerp(5, 2.4, this.roundIndex / (ROUNDS - 1));

    for (const player of ctx.participants) {
      player.brain.hasTarget = false;
    }
  }

  private isGone(index: number): boolean {
    return this.stage === "drop" && this.suits[index] !== this.cue;
  }

  private nearestTile(bot: Contestant, suit: number): number {
    let best = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    this.suits.forEach((value, index) => {
      if (value !== suit) {
        return;
      }

      const d = distance(tileCenter(this.layout, index), bot);

      if (d < bestDistance) {
        best = index;
        bestDistance = d;
      }
    });

    return best;
  }

  private randomTile(ctx: GameContext): number {
    return Math.floor(ctx.rng() * this.suits.length);
  }

  private publish(ctx: GameContext): void {
    const revealed = this.stage === "show" || this.stage === "drop";
    ctx.sync.tiles = this.suits.map((suit, index) =>
      encodeSuitTile(suit, revealed, this.isGone(index)),
    );
    ctx.sync.tag = this.stage;
    ctx.sync.cue =
      this.stage === "seek" || this.stage === "drop" ? (SUIT_ORDER[this.cue] ?? "") : "";
    ctx.sync.a = Math.max(0, this.stageTimer);
    ctx.sync.n = Math.min(ROUNDS, this.roundIndex + 1);
    ctx.sync.c = ROUNDS;
  }
}
