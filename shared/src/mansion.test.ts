import { describe, expect, it } from "vitest";

import { CLUES } from "./clues.js";
import {
  findMansionZone,
  isInsideMansionWall,
  MANSION_DOORWAYS,
  MANSION_WALLS,
  MANSION_ZONES,
} from "./mansion.js";

const keyPoints = [
  ...CLUES.map((clue) => ({ id: clue.id, x: clue.x, z: clue.z })),
  { id: "spawn-a", x: -7, z: -6 },
  { id: "spawn-b", x: -3.5, z: -6 },
  { id: "spawn-c", x: -1, z: -6 },
  { id: "spawn-d", x: 2.5, z: -6 },
  { id: "spawn-e", x: 6, z: -6 },
];

describe("MANSION_ZONES", () => {
  it("uses unique zone identifiers", () => {
    expect(new Set(MANSION_ZONES.map((zone) => zone.id)).size).toBe(MANSION_ZONES.length);
  });

  it("resolves the key investigation points", () => {
    expect(findMansionZone(-6, -2.2)?.id).toBe("entrance-hall");
    expect(findMansionZone(-6.4, 8)?.id).toBe("library");
    expect(findMansionZone(0, 2.8)?.id).toBe("main-hall");
    expect(findMansionZone(5.5, 8.6)?.id).toBe("portrait-gallery");
    expect(findMansionZone(7, -5)?.id).toBe("lounge");
    expect(findMansionZone(-18, -5)?.id).toBe("dining-room");
    expect(findMansionZone(-19, 6)?.id).toBe("kitchen");
    expect(findMansionZone(-14.75, 6)?.id).toBe("north-hall");
    expect(findMansionZone(-11.8, 4.5)?.id).toBe("bedroom");
    expect(findMansionZone(-11.5, 8.5)?.id).toBe("bathroom");
    expect(findMansionZone(13, 5)?.id).toBe("office");
    expect(findMansionZone(19, 5)?.id).toBe("master-bedroom");
    expect(findMansionZone(31, -19)?.id).toBe("warehouse");
    expect(findMansionZone(-6, -30)?.id).toBe("island");
  });

  it("keeps an enlarged vestibule with wide exits", () => {
    const hall = MANSION_ZONES.find((zone) => zone.id === "entrance-hall");

    expect(hall).toMatchObject({ minX: -10, maxX: -2, minZ: -10, maxZ: 2 });
    expect((hall?.maxX ?? 0) - (hall?.minX ?? 0)).toBe(8);
    expect((hall?.maxZ ?? 0) - (hall?.minZ ?? 0)).toBe(12);

    for (const id of ["dining-door", "west-south-door", "west-north-door", "west-cross-door"]) {
      expect(MANSION_DOORWAYS.find((doorway) => doorway.id === id)?.width).toBeGreaterThanOrEqual(
        3,
      );
    }
  });

  it("places a near-double dining room west of the vestibule", () => {
    const dining = MANSION_ZONES.find((zone) => zone.id === "dining-room");
    const gallery = MANSION_ZONES.find((zone) => zone.id === "portrait-gallery");

    expect(dining).toMatchObject({ minX: -22, maxX: -10, minZ: -10, maxZ: 2 });
    expect((dining?.maxX ?? 0) - (dining?.minX ?? 0)).toBe(12);
    expect(
      MANSION_DOORWAYS.find((doorway) => doorway.id === "dining-door")?.width,
    ).toBeGreaterThanOrEqual(3);
    expect(gallery).toMatchObject({ minX: 4, maxX: 10, minZ: 0, maxZ: 10 });
  });

  it("adds the kitchen, north hall, bedroom, bathroom and office", () => {
    expect(findMansionZone(-20, 6)?.id).toBe("kitchen");
    expect(findMansionZone(-15, 6)?.id).toBe("north-hall");
    expect(findMansionZone(-12, 4)?.id).toBe("bedroom");
    expect(findMansionZone(-12, 9)?.id).toBe("bathroom");
    expect(findMansionZone(14, 5)?.id).toBe("office");

    for (const id of [
      "dining-north-door",
      "kitchen-door",
      "bedroom-door",
      "bathroom-door",
      "library-bedroom-door",
      "office-door",
      "office-bedroom-door",
      "warehouse-door",
    ]) {
      expect(MANSION_DOORWAYS.some((doorway) => doorway.id === id)).toBe(true);
    }
  });
});

describe("MANSION_WALLS", () => {
  it("uses unique wall identifiers and positive extents", () => {
    expect(new Set(MANSION_WALLS.map((wall) => wall.id)).size).toBe(MANSION_WALLS.length);

    for (const wall of MANSION_WALLS) {
      expect(wall.maxX).toBeGreaterThan(wall.minX);
      expect(wall.maxZ).toBeGreaterThan(wall.minZ);
    }
  });

  it("does not block clue or spawn points", () => {
    for (const point of keyPoints) {
      expect(isInsideMansionWall(point.x, point.z), point.id).toBe(false);
    }
  });

  it("keeps every doorway open", () => {
    expect(new Set(MANSION_DOORWAYS.map((doorway) => doorway.id)).size).toBe(
      MANSION_DOORWAYS.length,
    );

    for (const doorway of MANSION_DOORWAYS) {
      expect(isInsideMansionWall(doorway.x, doorway.z), doorway.id).toBe(false);
    }
  });

  it("covers exterior walls and interior partitions", () => {
    expect(isInsideMansionWall(0, 10)).toBe(true);
    expect(isInsideMansionWall(-22, 0)).toBe(true);
    expect(isInsideMansionWall(10, 0)).toBe(true);
    expect(isInsideMansionWall(-2, -8)).toBe(true);
    expect(isInsideMansionWall(-8, 2)).toBe(true);
  });
});
