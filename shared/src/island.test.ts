import { describe, expect, it } from "vitest";

import { ISLAND_RADIUS, PLAYER_RADIUS } from "./constants.js";
import { hallSlot, ISLAND_ROCKS, ISLAND_TREES, isInStartRoom, islandSpawnPoint } from "./island.js";
import { isInsideMansionWall } from "./mansion.js";
import { applyMovement } from "./math.js";
import { MANSION_OBSTACLES } from "./world.js";

describe("island", () => {
  it("spawns players outside the mansion and the start room", () => {
    for (let index = 0; index < 20; index += 1) {
      const point = islandSpawnPoint(index);

      expect(isInStartRoom(point.x, point.z)).toBe(false);
      expect(Math.hypot(point.x, point.z)).toBeLessThan(ISLAND_RADIUS);
      expect(point.z).toBeLessThan(-12);
    }
  });

  it("keeps spawn points clear of island trees and rocks", () => {
    for (let index = 0; index < 20; index += 1) {
      const point = islandSpawnPoint(index);

      for (const prop of [...ISLAND_TREES, ...ISLAND_ROCKS]) {
        const overlaps =
          point.x > prop.minX - PLAYER_RADIUS &&
          point.x < prop.maxX + PLAYER_RADIUS &&
          point.z > prop.minZ - PLAYER_RADIUS &&
          point.z < prop.maxZ + PLAYER_RADIUS;

        expect(overlaps, `${prop.id} at spawn ${index}`).toBe(false);
      }
    }
  });

  it("detects the entrance hall as the gathering room", () => {
    expect(isInStartRoom(-6, -5)).toBe(true);
    expect(isInStartRoom(1, 0)).toBe(false);
  });

  it("places every hall slot inside the entrance hall and clear of furniture", () => {
    for (let index = 0; index < 20; index += 1) {
      const slot = hallSlot(index);
      const probe = { ...slot };

      applyMovement(probe, { moveX: 0, moveZ: 0 }, 4, 0.05, 39, MANSION_OBSTACLES);

      expect(isInStartRoom(slot.x, slot.z)).toBe(true);
      expect(probe).toEqual(slot);
    }
  });

  it("keeps players inside the island radius", () => {
    const player = { x: 30, z: 30 };

    applyMovement(player, { moveX: 1, moveZ: 1 }, 4, 1, 40, MANSION_OBSTACLES);

    expect(Math.hypot(player.x, player.z)).toBeLessThanOrEqual(ISLAND_RADIUS + 0.001);
  });

  it("lets players reach the warehouse shore beyond the island radius", () => {
    const player = { x: 34, z: -22 };

    applyMovement(player, { moveX: 0, moveZ: 0 }, 4, 0.05, 39);

    expect(player).toEqual({ x: 34, z: -22 });
    expect(Math.hypot(player.x, player.z)).toBeGreaterThan(ISLAND_RADIUS);
  });

  it("lets players walk through the front door", () => {
    expect(isInsideMansionWall(-7, -10)).toBe(false);
    expect(isInsideMansionWall(-3, -10)).toBe(true);
  });
});
