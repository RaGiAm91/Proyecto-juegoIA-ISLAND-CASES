import { INTERACTION_RADIUS } from "./constants.js";
import { MANSION_DOORWAYS, type MansionDoor, type MansionDoorway } from "./mansion.js";

const DOOR_LABELS: Readonly<Record<string, string>> = {
  "front-door": "Exterior",
  "dining-door": "Comedor",
  "west-south-door": "Sala de juegos",
  "west-north-door": "Biblioteca",
  "east-south-door": "Salón de estar",
  "east-north-door": "Galería",
  "west-cross-door": "Biblioteca",
  "east-cross-door": "Galería",
  "dining-north-door": "Cocina",
  "kitchen-door": "Cocina",
  "bedroom-door": "Dormitorio",
  "bathroom-door": "Baño",
  "library-bedroom-door": "Dormitorio",
  "office-door": "Despacho",
  "office-bedroom-door": "Dormitorio principal",
  "warehouse-door": "Almacén",
};

const DOOR_LEAF_THICKNESS = 0.16;

export interface DoorObstacle {
  id: string;
  doorId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function createDoor(doorway: MansionDoorway): MansionDoor {
  return { ...doorway, label: DOOR_LABELS[doorway.id] ?? "Puerta" };
}

export const MANSION_DOORS: readonly MansionDoor[] = MANSION_DOORWAYS.map(createDoor);

export const DOOR_BY_ID: ReadonlyMap<string, MansionDoor> = new Map(
  MANSION_DOORS.map((door) => [door.id, door]),
);

export const CLOSED_DOOR_OBSTACLES: readonly DoorObstacle[] = MANSION_DOORS.map((door) => ({
  id: `closed-door-${door.id}`,
  doorId: door.id,
  minX: door.axis === "z" ? door.x - DOOR_LEAF_THICKNESS / 2 : door.x - door.width / 2,
  maxX: door.axis === "z" ? door.x + DOOR_LEAF_THICKNESS / 2 : door.x + door.width / 2,
  minZ: door.axis === "z" ? door.z - door.width / 2 : door.z - DOOR_LEAF_THICKNESS / 2,
  maxZ: door.axis === "z" ? door.z + door.width / 2 : door.z + DOOR_LEAF_THICKNESS / 2,
}));

export function isDoorInRange(door: MansionDoor, x: number, z: number): boolean {
  const deltaX = x - door.x;
  const deltaZ = z - door.z;

  return deltaX * deltaX + deltaZ * deltaZ <= INTERACTION_RADIUS * INTERACTION_RADIUS;
}

export function findNearbyClosedDoor(
  x: number,
  z: number,
  openDoorIds: readonly string[],
): MansionDoor | null {
  const openDoors = new Set(openDoorIds);

  for (const door of MANSION_DOORS) {
    if (!openDoors.has(door.id) && isDoorInRange(door, x, z)) {
      return door;
    }
  }

  return null;
}
