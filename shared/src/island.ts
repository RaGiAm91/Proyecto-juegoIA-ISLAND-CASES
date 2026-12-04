import { findMansionZone, type MansionBounds } from "./mansion.js";

export const START_ROOM_ID = "entrance-hall";
export const START_ROOM_NAME = "Vestíbulo";

export const FRONT_DOOR_ID = "front-door";
export const FRONT_DOOR_POSITION = { x: -7, z: -10 } as const;
export const HOST_POSITION = { x: -6, z: 0.6 } as const;

export function hallSlot(index: number): { x: number; z: number } {
  const slot = index % 25;
  const col = slot % 5;
  const row = Math.floor(slot / 5);

  return { x: -8 + col * 1.1, z: -8.4 + row * 1.1 };
}

export const ISLAND_SPAWN_CENTER = { x: -7, z: -24 };
export const ISLAND_SPAWN_RADIUS = 5;

export function islandSpawnPoint(index: number): { x: number; z: number } {
  const ring = Math.floor(index / 8);
  const angle = ((index % 8) / 8) * Math.PI * 2 + ring * 0.4;
  const radius = 1.8 + ring * 1.8;

  return {
    x: ISLAND_SPAWN_CENTER.x + Math.cos(angle) * radius,
    z: ISLAND_SPAWN_CENTER.z + Math.sin(angle) * radius,
  };
}

export function isInStartRoom(x: number, z: number): boolean {
  return findMansionZone(x, z)?.id === START_ROOM_ID;
}

export type IslandPropKind = "tree" | "rock";

export interface IslandProp extends MansionBounds {
  id: string;
  kind: IslandPropKind;
  height: number;
}

function tree(id: string, x: number, z: number, height: number): IslandProp {
  return {
    id,
    kind: "tree",
    minX: x - 0.85,
    maxX: x + 0.85,
    minZ: z - 0.85,
    maxZ: z + 0.85,
    height,
  };
}

function rock(id: string, x: number, z: number, size: number): IslandProp {
  return {
    id,
    kind: "rock",
    minX: x - size,
    maxX: x + size,
    minZ: z - size,
    maxZ: z + size,
    height: size * 0.9,
  };
}

export const ISLAND_TREES: readonly IslandProp[] = [
  tree("island-tree-west-3", -27, -29, 5.9),
  tree("island-tree-west-5", -30, -23, 5.2),
  tree("island-tree-west-6", -25, -24, 5.8),
  tree("island-tree-west-8", -33, -14, 5.5),
  tree("island-tree-west-9", -28, -12, 6.4),
  tree("island-tree-west-10", -37, -6, 5.7),
  tree("island-tree-west-11", -32, -4, 6.3),
  tree("island-tree-west-12", -27, -6, 5.3),
  tree("island-tree-west-13", -35, 4, 6),
  tree("island-tree-west-14", -30, 6, 5.6),
  tree("island-tree-west-15", -26, 9, 6.2),
  tree("island-tree-west-17", -31, 16, 6.5),
  tree("island-tree-west-18", -26, 18, 5.4),
  tree("island-tree-east-1", 18, 16, 6.1),
  tree("island-tree-east-2", 24, 18, 5.7),
  tree("island-tree-east-3", 30, 20, 6.4),
  tree("island-tree-east-6", 20, 26, 5.5),
  tree("island-tree-east-7", 27, 28, 6.3),
  tree("island-tree-south-1", -20, -34, 5.6),
  tree("island-tree-south-3", 2, -36, 5.9),
  tree("island-tree-south-4", 10, -34, 6.4),
];

export const ISLAND_ROCKS: readonly IslandProp[] = [
  rock("island-rock-1", -24, -16, 1.2),
  rock("island-rock-2", -17, -28, 1.5),
  rock("island-rock-3", 4, -26, 1.3),
  rock("island-rock-4", 14, -30, 1.6),
  rock("island-rock-5", 24, -28, 1.4),
  rock("island-rock-6", 38, -8, 1.5),
  rock("island-rock-7", 24, 6, 1.2),
  rock("island-rock-8", 12, 24, 1.4),
  rock("island-rock-9", -12, 26, 1.6),
  rock("island-rock-10", -26, 24, 1.3),
];
