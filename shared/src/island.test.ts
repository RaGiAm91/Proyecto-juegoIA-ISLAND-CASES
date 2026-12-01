import { describe, expect, it } from "vitest";

import { ISLAND_RADIUS } from "./constants.js";
import { isInStartRoom, islandSpawnPoint } from "./island.js";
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

  it("detects the main hall as the start room", () => {
    expect(isInStartRoom(1, 0)).toBe(true);
    expect(isInStartRoom(-6, 0)).toBe(false);
  });

  it("keeps players inside the island radius", () => {
    const player = { x: 30, z: 30 };

    applyMovement(player, { moveX: 1, moveZ: 1 }, 4, 1, 40, MANSION_OBSTACLES);

    expect(Math.hypot(player.x, player.z)).toBeLessThanOrEqual(ISLAND_RADIUS + 0.001);
  });

  it("lets players walk through the front door", () => {
    expect(isInsideMansionWall(-7, -10)).toBe(false);
    expect(isInsideMansionWall(-3, -10)).toBe(true);
  });
});
