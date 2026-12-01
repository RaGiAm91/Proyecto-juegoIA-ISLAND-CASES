import { findMansionZone } from "./mansion.js";

export const START_ROOM_ID = "main-hall";
export const START_ROOM_NAME = "Salón principal";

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
