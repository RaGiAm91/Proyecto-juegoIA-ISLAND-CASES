import { GRAVITY, ISLAND_RADIUS, JUMP_SPEED, PLAYER_RADIUS, WAREHOUSE_SHORE } from "./constants.js";
import type { ArenaRect } from "./games.js";
import type { MovementAxes } from "./types.js";
import { resolveCollisions, type Obstacle } from "./world.js";

export interface MutablePosition {
  x: number;
  z: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeAxes(axes: MovementAxes): MovementAxes {
  const length = Math.hypot(axes.moveX, axes.moveZ);

  if (length <= 1) {
    return { moveX: axes.moveX, moveZ: axes.moveZ };
  }

  const scale = 1 / length;

  return {
    moveX: axes.moveX * scale,
    moveZ: axes.moveZ * scale,
  };
}

const WALKABLE_AREAS = [{ x: 0, z: 0, radius: ISLAND_RADIUS }, WAREHOUSE_SHORE] as const;

function clampToIsland(player: MutablePosition): void {
  let nearest: (typeof WALKABLE_AREAS)[number] | null = null;
  let nearestOvershoot = Number.POSITIVE_INFINITY;

  for (const area of WALKABLE_AREAS) {
    const overshoot = Math.hypot(player.x - area.x, player.z - area.z) - area.radius;

    if (overshoot <= 0) {
      return;
    }

    if (overshoot < nearestOvershoot) {
      nearest = area;
      nearestOvershoot = overshoot;
    }
  }

  if (!nearest) {
    return;
  }

  const dx = player.x - nearest.x;
  const dz = player.z - nearest.z;
  const factor = nearest.radius / Math.hypot(dx, dz);
  player.x = nearest.x + dx * factor;
  player.z = nearest.z + dz * factor;
}

export function applyMovement(
  player: MutablePosition,
  axes: MovementAxes,
  speed: number,
  dt: number,
  bounds: number,
  obstacles: readonly Obstacle[] = [],
  area: ArenaRect | null = null,
): void {
  const normalized = normalizeAxes(axes);
  const nextX = player.x + normalized.moveX * speed * dt;
  const nextZ = player.z + normalized.moveZ * speed * dt;

  if (area) {
    player.x = clamp(nextX, area.minX + PLAYER_RADIUS, area.maxX - PLAYER_RADIUS);
    player.z = clamp(nextZ, area.minZ + PLAYER_RADIUS, area.maxZ - PLAYER_RADIUS);
  } else {
    player.x = clamp(nextX, -bounds, bounds);
    player.z = clamp(nextZ, -bounds, bounds);
    clampToIsland(player);
  }

  if (obstacles.length > 0) {
    resolveCollisions(player, obstacles);
  }
}

export function lerpAngle(from: number, to: number, amount: number): number {
  let difference = (to - from) % (Math.PI * 2);

  if (difference > Math.PI) {
    difference -= Math.PI * 2;
  }

  if (difference < -Math.PI) {
    difference += Math.PI * 2;
  }

  return from + difference * amount;
}

export function smoothingFactor(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}

export interface VerticalBody {
  y: number;
  vy: number;
}

const GROUND_SNAP_DEPTH = 0.5;

export function isGrounded(body: VerticalBody, supported: boolean): boolean {
  return supported && body.vy <= 0 && body.y <= 0.001 && body.y > -GROUND_SNAP_DEPTH;
}

export function stepVertical(
  body: VerticalBody,
  jump: boolean,
  supported: boolean,
  dt: number,
): boolean {
  let jumped = false;

  if (isGrounded(body, supported)) {
    body.y = 0;
    body.vy = 0;

    if (!jump) {
      return false;
    }

    body.vy = JUMP_SPEED;
    jumped = true;
  }

  body.vy -= GRAVITY * dt;
  body.y += body.vy * dt;

  if (supported && body.vy < 0 && body.y < 0 && body.y > -GROUND_SNAP_DEPTH) {
    body.y = 0;
    body.vy = 0;
  }

  return jumped;
}
