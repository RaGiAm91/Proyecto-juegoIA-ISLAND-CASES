import { ROOM_QUOTA_GAMES, type GameId } from "@island-cases/shared";

import { steerTo } from "../bots.js";
import type { BotIntent, Contestant, GameContext, MiniGame } from "../types.js";

export function byTeam(players: readonly Contestant[]): Contestant[] {
  return [...players].sort((a, b) => a.team - b.team || a.joinOrder - b.joinOrder);
}

export function place(player: Contestant, x: number, z: number, rotation = 0): void {
  player.x = x;
  player.z = z;
  player.y = 0;
  player.vy = 0;
  player.knockX = 0;
  player.knockZ = 0;
  player.rotation = rotation;
}

export function lineSpawn(
  ctx: GameContext,
  centerX: number,
  centerZ: number,
  width: number,
  rotation: number,
  rowSpacing = 1.6,
): void {
  const players = byTeam(ctx.participants);
  const perRow = Math.max(2, Math.floor(width / 1.3));
  const rows = Math.ceil(players.length / perRow);

  players.forEach((player, index) => {
    const row = Math.floor(index / perRow);
    const inRow = Math.min(perRow, players.length - row * perRow);
    const col = index % perRow;
    const offset = (col - (inRow - 1) / 2) * (width / Math.max(perRow, 2));
    const depth = (row - (rows - 1) / 2) * rowSpacing;
    const forwardX = Math.sin(rotation);
    const forwardZ = Math.cos(rotation);

    place(
      player,
      centerX + offset * forwardZ - depth * forwardX,
      centerZ - offset * forwardX - depth * forwardZ,
      rotation,
    );
  });
}

export function ringSpawn(
  ctx: GameContext,
  centerX: number,
  centerZ: number,
  radius: number,
): void {
  const players = byTeam(ctx.participants);

  players.forEach((player, index) => {
    const angle = (index / Math.max(players.length, 1)) * Math.PI * 2;
    place(
      player,
      centerX + Math.cos(angle) * radius,
      centerZ + Math.sin(angle) * radius,
      Math.atan2(-Math.cos(angle), -Math.sin(angle)),
    );
  });
}

export abstract class BaseGame implements MiniGame {
  abstract readonly id: GameId;
  readonly duration: number;

  constructor(baseDuration: number, scale: number) {
    this.duration = baseDuration * scale;
  }

  get quotaEnds(): boolean {
    return ROOM_QUOTA_GAMES.includes(this.id);
  }

  abstract spawn(ctx: GameContext): void;

  start(_ctx: GameContext): void {}

  update(_ctx: GameContext, _dt: number): void {}

  isFinished(ctx: GameContext): boolean {
    return ctx.time >= this.duration || ctx.alive().length === 0;
  }

  finish(_ctx: GameContext): void {}

  supported(_ctx: GameContext, _x: number, _z: number): boolean {
    return true;
  }

  speedFactor(_ctx: GameContext, _player: Contestant): number {
    return 1;
  }

  canMove(_ctx: GameContext, player: Contestant): boolean {
    return !player.downed;
  }

  onAction(_ctx: GameContext, _player: Contestant): void {}

  botIntent(ctx: GameContext, bot: Contestant, _dt: number): BotIntent {
    return steerTo(bot, ctx.arena.centerX, ctx.arena.centerZ, 2);
  }
}
