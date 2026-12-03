import { normalizeAxes } from "@island-cases/shared";

import type { BotBrain, BotIntent, Contestant } from "./types.js";

export const BOT_NAMES: readonly string[] = [
  "Elena Vidal",
  "Tomás Rey",
  "Clara Montes",
  "Julián Sáez",
  "Irene Castro",
  "Víctor Lara",
  "Marta Ibáñez",
  "Hugo Ferrer",
  "Lucía Prado",
  "Andrés Soler",
  "Rosa Medina",
  "Emilio Navas",
  "Inés Calvo",
  "Bruno Ortega",
  "Alba Quintana",
  "Mateo Vera",
  "Noelia Ruiz",
  "Óscar Peña",
  "Carmen Vela",
  "Pablo Arenas",
];

export function createBrain(rng: () => number): BotBrain {
  return {
    skill: 0.45 + rng() * 0.5,
    timer: 0,
    reaction: 0,
    targetX: 0,
    targetZ: 0,
    hasTarget: false,
    jumpLock: 0,
    voteAt: 0,
    memory: -1,
    stuck: 0,
  };
}

export function steerTo(bot: Contestant, x: number, z: number, arrive = 0.25): BotIntent {
  const dx = x - bot.x;
  const dz = z - bot.z;
  const distance = Math.hypot(dx, dz);

  if (distance < arrive) {
    return { moveX: 0, moveZ: 0, jump: false, action: false };
  }

  const scale = distance < 1 ? Math.max(0.35, distance) : 1;
  const axes = normalizeAxes({ moveX: (dx / distance) * scale, moveZ: (dz / distance) * scale });

  return { moveX: axes.moveX, moveZ: axes.moveZ, jump: false, action: false };
}

export function steerAway(bot: Contestant, x: number, z: number): BotIntent {
  const dx = bot.x - x;
  const dz = bot.z - z;
  const distance = Math.hypot(dx, dz) || 1;

  return { moveX: dx / distance, moveZ: dz / distance, jump: false, action: false };
}

export function blend(a: BotIntent, b: BotIntent, weight: number): BotIntent {
  const axes = normalizeAxes({
    moveX: a.moveX * (1 - weight) + b.moveX * weight,
    moveZ: a.moveZ * (1 - weight) + b.moveZ * weight,
  });

  return { ...axes, jump: a.jump || b.jump, action: a.action || b.action };
}

export function distance(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function nearest<T extends { x: number; z: number }>(
  from: { x: number; z: number },
  candidates: readonly T[],
): T | undefined {
  let best: T | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const d = distance(from, candidate);

    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }

  return best;
}
