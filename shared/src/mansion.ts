export interface MansionBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MansionZone extends MansionBounds {
  id: string;
  name: string;
}

export interface MansionWall extends MansionBounds {
  id: string;
  kind: "exterior" | "partition";
}

export interface MansionDoorway {
  id: string;
  x: number;
  z: number;
  width: number;
  axis: "x" | "z";
}

export interface MansionDoor extends MansionDoorway {
  label: string;
}

export const MANSION_ZONES: readonly MansionZone[] = [
  { id: "entrance-hall", name: "Vestíbulo", minX: -10, maxX: -2, minZ: -10, maxZ: 2 },
  { id: "library", name: "Biblioteca", minX: -10, maxX: -2, minZ: 2, maxZ: 10 },
  { id: "main-hall", name: "Sala de juegos", minX: -2, maxX: 4, minZ: -10, maxZ: 10 },
  { id: "dining-room", name: "Comedor", minX: -22, maxX: -10, minZ: -10, maxZ: 2 },
  { id: "kitchen", name: "Cocina", minX: -22, maxX: -16, minZ: 2, maxZ: 10 },
  { id: "north-hall", name: "Pasillo norte", minX: -16, maxX: -13.5, minZ: 2, maxZ: 10 },
  { id: "bedroom", name: "Dormitorio", minX: -13.5, maxX: -10, minZ: 2, maxZ: 7 },
  { id: "bathroom", name: "Baño", minX: -13.5, maxX: -10, minZ: 7, maxZ: 10 },
  { id: "lounge", name: "Salón de estar", minX: 4, maxX: 10, minZ: -10, maxZ: 0 },
  { id: "portrait-gallery", name: "Galería", minX: 4, maxX: 10, minZ: 0, maxZ: 10 },
  { id: "office", name: "Despacho", minX: 10, maxX: 16, minZ: 0, maxZ: 10 },
  { id: "master-bedroom", name: "Dormitorio principal", minX: 16, maxX: 22, minZ: 0, maxZ: 10 },
  { id: "warehouse", name: "Almacén", minX: 26, maxX: 36, minZ: -24, maxZ: -14 },
  { id: "island", name: "Isla", minX: -39, maxX: 39, minZ: -39, maxZ: 39 },
];

export const MANSION_WALLS: readonly MansionWall[] = [
  { id: "exterior-north", kind: "exterior", minX: -22, maxX: 22, minZ: 9.75, maxZ: 10.25 },
  {
    id: "exterior-south-left",
    kind: "exterior",
    minX: -22,
    maxX: -9,
    minZ: -10.25,
    maxZ: -9.75,
  },
  {
    id: "exterior-south-right",
    kind: "exterior",
    minX: -5,
    maxX: 10,
    minZ: -10.25,
    maxZ: -9.75,
  },
  { id: "exterior-west", kind: "exterior", minX: -22.25, maxX: -21.75, minZ: -10, maxZ: 10 },
  { id: "exterior-east", kind: "exterior", minX: 9.75, maxX: 10.25, minZ: -10, maxZ: 0 },
  {
    id: "dining-partition-south",
    kind: "partition",
    minX: -10.25,
    maxX: -9.75,
    minZ: -10,
    maxZ: -7.6,
  },
  {
    id: "dining-partition-north",
    kind: "partition",
    minX: -10.25,
    maxX: -9.75,
    minZ: -4.4,
    maxZ: 2,
  },
  {
    id: "dining-north-partition-west",
    kind: "partition",
    minX: -22,
    maxX: -15.85,
    minZ: 1.85,
    maxZ: 2.15,
  },
  {
    id: "dining-north-partition-east",
    kind: "partition",
    minX: -13.65,
    maxX: -10,
    minZ: 1.85,
    maxZ: 2.15,
  },
  {
    id: "kitchen-hall-partition-south",
    kind: "partition",
    minX: -16.15,
    maxX: -15.85,
    minZ: 2,
    maxZ: 5,
  },
  {
    id: "kitchen-hall-partition-north",
    kind: "partition",
    minX: -16.15,
    maxX: -15.85,
    minZ: 7,
    maxZ: 10,
  },
  {
    id: "hall-bedroom-partition-south",
    kind: "partition",
    minX: -13.65,
    maxX: -13.35,
    minZ: 2,
    maxZ: 3.5,
  },
  {
    id: "hall-bedroom-partition-north",
    kind: "partition",
    minX: -13.65,
    maxX: -13.35,
    minZ: 5.5,
    maxZ: 7,
  },
  {
    id: "hall-bathroom-partition-south",
    kind: "partition",
    minX: -13.65,
    maxX: -13.35,
    minZ: 7,
    maxZ: 7.5,
  },
  {
    id: "hall-bathroom-partition-north",
    kind: "partition",
    minX: -13.65,
    maxX: -13.35,
    minZ: 9.5,
    maxZ: 10,
  },
  {
    id: "bedroom-bathroom-partition",
    kind: "partition",
    minX: -13.5,
    maxX: -10,
    minZ: 6.85,
    maxZ: 7.15,
  },
  {
    id: "library-west-partition-south",
    kind: "partition",
    minX: -10.15,
    maxX: -9.85,
    minZ: 2,
    maxZ: 3.5,
  },
  {
    id: "library-west-partition-north",
    kind: "partition",
    minX: -10.15,
    maxX: -9.85,
    minZ: 5.5,
    maxZ: 10,
  },
  {
    id: "west-partition-south",
    kind: "partition",
    minX: -2.15,
    maxX: -1.85,
    minZ: -10,
    maxZ: -7.6,
  },
  {
    id: "west-partition-mid",
    kind: "partition",
    minX: -2.15,
    maxX: -1.85,
    minZ: -4.4,
    maxZ: 3.4,
  },
  {
    id: "west-partition-north",
    kind: "partition",
    minX: -2.15,
    maxX: -1.85,
    minZ: 6.6,
    maxZ: 10,
  },
  {
    id: "east-partition-south",
    kind: "partition",
    minX: 3.85,
    maxX: 4.15,
    minZ: -10,
    maxZ: -7,
  },
  {
    id: "east-partition-mid",
    kind: "partition",
    minX: 3.85,
    maxX: 4.15,
    minZ: -5,
    maxZ: 2,
  },
  {
    id: "east-partition-north",
    kind: "partition",
    minX: 3.85,
    maxX: 4.15,
    minZ: 4,
    maxZ: 10,
  },
  {
    id: "west-cross-west",
    kind: "partition",
    minX: -10,
    maxX: -7.6,
    minZ: 1.85,
    maxZ: 2.15,
  },
  {
    id: "west-cross-east",
    kind: "partition",
    minX: -4.4,
    maxX: -2,
    minZ: 1.85,
    maxZ: 2.15,
  },
  {
    id: "east-cross-west",
    kind: "partition",
    minX: 4,
    maxX: 6,
    minZ: -0.15,
    maxZ: 0.15,
  },
  {
    id: "east-cross-east",
    kind: "partition",
    minX: 8,
    maxX: 10,
    minZ: -0.15,
    maxZ: 0.15,
  },
  {
    id: "office-partition-south",
    kind: "partition",
    minX: 9.75,
    maxX: 10.25,
    minZ: 0,
    maxZ: 2,
  },
  {
    id: "office-partition-north",
    kind: "partition",
    minX: 9.75,
    maxX: 10.25,
    minZ: 4,
    maxZ: 10,
  },
  { id: "office-south", kind: "exterior", minX: 10, maxX: 22, minZ: -0.25, maxZ: 0.25 },
  {
    id: "office-bedroom-partition-south",
    kind: "partition",
    minX: 15.75,
    maxX: 16.25,
    minZ: 0,
    maxZ: 2,
  },
  {
    id: "office-bedroom-partition-north",
    kind: "partition",
    minX: 15.75,
    maxX: 16.25,
    minZ: 4,
    maxZ: 10,
  },
  {
    id: "exterior-bedroom-east",
    kind: "exterior",
    minX: 21.75,
    maxX: 22.25,
    minZ: 0,
    maxZ: 10,
  },
  {
    id: "warehouse-west-south",
    kind: "exterior",
    minX: 25.75,
    maxX: 26.25,
    minZ: -24,
    maxZ: -20,
  },
  {
    id: "warehouse-west-north",
    kind: "exterior",
    minX: 25.75,
    maxX: 26.25,
    minZ: -18,
    maxZ: -14,
  },
  {
    id: "warehouse-east",
    kind: "exterior",
    minX: 35.75,
    maxX: 36.25,
    minZ: -24,
    maxZ: -14,
  },
  {
    id: "warehouse-north",
    kind: "exterior",
    minX: 26,
    maxX: 36,
    minZ: -24.25,
    maxZ: -23.75,
  },
  {
    id: "warehouse-south",
    kind: "exterior",
    minX: 26,
    maxX: 36,
    minZ: -14.25,
    maxZ: -13.75,
  },
];

export const MANSION_DOORWAYS: readonly MansionDoorway[] = [
  { id: "front-door", x: -7, z: -10, width: 4, axis: "x" },
  { id: "dining-door", x: -10, z: -6, width: 3.2, axis: "z" },
  { id: "west-south-door", x: -2, z: -6, width: 3.2, axis: "z" },
  { id: "west-north-door", x: -2, z: 5, width: 3.2, axis: "z" },
  { id: "east-south-door", x: 4, z: -6, width: 2, axis: "z" },
  { id: "east-north-door", x: 4, z: 3, width: 2, axis: "z" },
  { id: "west-cross-door", x: -6, z: 2, width: 3.2, axis: "x" },
  { id: "east-cross-door", x: 7, z: 0, width: 2, axis: "x" },
  { id: "dining-north-door", x: -14.75, z: 2, width: 2.2, axis: "x" },
  { id: "kitchen-door", x: -16, z: 6, width: 2, axis: "z" },
  { id: "bedroom-door", x: -13.5, z: 4.5, width: 2, axis: "z" },
  { id: "bathroom-door", x: -13.5, z: 8.5, width: 2, axis: "z" },
  { id: "library-bedroom-door", x: -10, z: 4.5, width: 2, axis: "z" },
  { id: "office-door", x: 10, z: 3, width: 2, axis: "z" },
  { id: "office-bedroom-door", x: 16, z: 3, width: 2, axis: "z" },
  { id: "warehouse-door", x: 26, z: -19, width: 2, axis: "z" },
];

export function isInsideMansionBounds(bounds: MansionBounds, x: number, z: number): boolean {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
}

export function findMansionZone(x: number, z: number): MansionZone | null {
  for (const zone of MANSION_ZONES) {
    if (isInsideMansionBounds(zone, x, z)) {
      return zone;
    }
  }

  return null;
}

export function isInsideMansionWall(x: number, z: number): boolean {
  return MANSION_WALLS.some((wall) => isInsideMansionBounds(wall, x, z));
}
