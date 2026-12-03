import { describe, expect, it } from "vitest";

import { ROOM_BOUNDS } from "./constants.js";
import { findNearbyClue } from "./clues.js";
import { applyMovement } from "./math.js";
import { ISLAND_ROCKS, ISLAND_TREES } from "./island.js";
import { findMansionZone } from "./mansion.js";
import {
  BATHROOM_PROPS,
  BEDROOM_PROPS,
  DINING_ROOM_PROPS,
  ENTRANCE_HALL_PROPS,
  GAME_ROOM_PROPS,
  KITCHEN_PROPS,
  LOUNGE_PROPS,
  MASTER_BEDROOM_PROPS,
  NORTH_HALL_PROPS,
  OFFICE_PROPS,
  WAREHOUSE_PROPS,
} from "./props.js";
import { MANSION_OBSTACLES } from "./world.js";

describe("ENTRANCE_HALL_PROPS", () => {
  it("usa identificadores únicos y permanece dentro del vestíbulo", () => {
    const ids = ENTRANCE_HALL_PROPS.map((prop) => prop.id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const prop of ENTRANCE_HALL_PROPS) {
      const centerX = (prop.minX + prop.maxX) / 2;
      const centerZ = (prop.minZ + prop.maxZ) / 2;

      expect(findMansionZone(centerX, centerZ)?.id).toBe("entrance-hall");
    }
  });

  it("registra cada mueble como obstáculo compartido", () => {
    for (const prop of ENTRANCE_HALL_PROPS) {
      const obstacle = MANSION_OBSTACLES.find((entry) => entry.id === prop.id);

      expect(obstacle).toMatchObject({
        minX: prop.minX,
        maxX: prop.maxX,
        minZ: prop.minZ,
        maxZ: prop.maxZ,
      });
    }
  });

  it("coloca los muebles del comedor, sala de juegos y salón en sus zonas", () => {
    for (const prop of DINING_ROOM_PROPS) {
      const centerX = (prop.minX + prop.maxX) / 2;
      const centerZ = (prop.minZ + prop.maxZ) / 2;

      expect(findMansionZone(centerX, centerZ)?.id).toBe("dining-room");
    }

    for (const prop of GAME_ROOM_PROPS) {
      const centerX = (prop.minX + prop.maxX) / 2;
      const centerZ = (prop.minZ + prop.maxZ) / 2;

      expect(findMansionZone(centerX, centerZ)?.id).toBe("main-hall");
    }

    for (const prop of LOUNGE_PROPS) {
      const centerX = (prop.minX + prop.maxX) / 2;
      const centerZ = (prop.minZ + prop.maxZ) / 2;

      expect(findMansionZone(centerX, centerZ)?.id).toBe("lounge");
    }
  });

  it("coloca los muebles de las habitaciones nuevas en sus zonas y como obstáculos", () => {
    const rooms = [
      { zoneId: "kitchen", props: KITCHEN_PROPS },
      { zoneId: "north-hall", props: NORTH_HALL_PROPS },
      { zoneId: "bedroom", props: BEDROOM_PROPS },
      { zoneId: "bathroom", props: BATHROOM_PROPS },
      { zoneId: "office", props: OFFICE_PROPS },
      { zoneId: "master-bedroom", props: MASTER_BEDROOM_PROPS },
      { zoneId: "warehouse", props: WAREHOUSE_PROPS },
    ];

    for (const room of rooms) {
      for (const prop of room.props) {
        const centerX = (prop.minX + prop.maxX) / 2;
        const centerZ = (prop.minZ + prop.maxZ) / 2;

        expect(findMansionZone(centerX, centerZ)?.id).toBe(room.zoneId);
        expect(MANSION_OBSTACLES.find((entry) => entry.id === prop.id)).toMatchObject({
          minX: prop.minX,
          maxX: prop.maxX,
          minZ: prop.minZ,
          maxZ: prop.maxZ,
        });
      }
    }
  });

  it("gira la mesa del comedor y deja sillas solo en los lados largos", () => {
    const table = DINING_ROOM_PROPS.find((prop) => prop.id === "dining-table");
    expect(table).toMatchObject({ minX: -18, maxX: -14, minZ: -7.5, maxZ: -1.5 });

    const chairs = DINING_ROOM_PROPS.filter((prop) => prop.kind === "dining-chair");
    expect(chairs).toHaveLength(6);

    for (const chair of chairs) {
      const centerX = (chair.minX + chair.maxX) / 2;
      expect(Math.abs(centerX + 16)).toBeGreaterThan(2);
    }
  });

  it("elimina el perchero y la máquina recreativa, y conserva el porta-dardos", () => {
    expect(ENTRANCE_HALL_PROPS.map((prop) => prop.id)).not.toContain("entrance-coat-rack");
    expect(GAME_ROOM_PROPS.map((prop) => prop.id)).not.toContain("game-arcade-cabinet");
    expect(GAME_ROOM_PROPS.map((prop) => prop.id)).toContain("game-dart-stand");
  });

  it("amplía la consola del vestíbulo y elimina el mueble de la esquina del comedor", () => {
    expect(ENTRANCE_HALL_PROPS.find((prop) => prop.id === "entrance-console")).toMatchObject({
      minX: -9.7,
      maxX: -8.5,
      minZ: -4.2,
      maxZ: -1,
      height: 1.15,
    });
    expect(DINING_ROOM_PROPS.map((prop) => prop.id)).not.toContain("dining-sideboard");
    expect(DINING_ROOM_PROPS.find((prop) => prop.id === "dining-tv-console")).toMatchObject({
      minX: -21.7,
      maxX: -20.3,
      minZ: -6.2,
      maxZ: -2.8,
    });
  });

  it("coloca la vegetación y las rocas de la isla como obstáculos", () => {
    for (const prop of [...ISLAND_TREES, ...ISLAND_ROCKS]) {
      const centerX = (prop.minX + prop.maxX) / 2;
      const centerZ = (prop.minZ + prop.maxZ) / 2;

      expect(findMansionZone(centerX, centerZ)?.id).toBe("island");
      expect(MANSION_OBSTACLES.find((entry) => entry.id === prop.id)).toMatchObject({
        minX: prop.minX,
        maxX: prop.maxX,
        minZ: prop.minZ,
        maxZ: prop.maxZ,
      });
    }
  });

  it("deja accesible el libro de visitas desde el spawn", () => {
    const player = { x: -6, z: -4 };

    for (let step = 0; step < 6; step += 1) {
      applyMovement(player, { moveX: 0, moveZ: 1 }, 4, 0.05, ROOM_BOUNDS, MANSION_OBSTACLES);
    }

    expect(findNearbyClue(player.x, player.z)?.id).toBe("guest-book");
  });
});
