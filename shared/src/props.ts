import type { MansionBounds } from "./mansion.js";

export type MansionPropKind =
  | "console"
  | "lectern"
  | "dining-table"
  | "dining-chair"
  | "tv-console"
  | "bookshelf"
  | "sofa"
  | "coffee-table"
  | "billiards-table"
  | "chess-table"
  | "dart-stand"
  | "kitchen-counter"
  | "kitchen-island"
  | "stove"
  | "sink"
  | "hall-console"
  | "bed"
  | "wardrobe"
  | "nightstand"
  | "bathtub"
  | "toilet"
  | "washbasin"
  | "desk"
  | "office-chair"
  | "crate"
  | "warehouse-shelf";

export interface MansionProp extends MansionBounds {
  id: string;
  kind: MansionPropKind;
  height: number;
}

export const ENTRANCE_HALL_PROPS: readonly MansionProp[] = [
  {
    id: "entrance-console",
    kind: "console",
    minX: -9.7,
    maxX: -8.5,
    minZ: -4.2,
    maxZ: -1,
    height: 1.15,
  },
  {
    id: "guest-book-lectern",
    kind: "lectern",
    minX: -6.35,
    maxX: -5.65,
    minZ: -1.9,
    maxZ: -1.2,
    height: 0.95,
  },
];

export const DINING_ROOM_PROPS: readonly MansionProp[] = [
  {
    id: "dining-table",
    kind: "dining-table",
    minX: -18,
    maxX: -14,
    minZ: -7.5,
    maxZ: -1.5,
    height: 0.95,
  },
  {
    id: "dining-chair-1",
    kind: "dining-chair",
    minX: -19,
    maxX: -18.4,
    minZ: -7,
    maxZ: -6.4,
    height: 0.95,
  },
  {
    id: "dining-chair-2",
    kind: "dining-chair",
    minX: -19,
    maxX: -18.4,
    minZ: -4.8,
    maxZ: -4.2,
    height: 0.95,
  },
  {
    id: "dining-chair-3",
    kind: "dining-chair",
    minX: -19,
    maxX: -18.4,
    minZ: -2.6,
    maxZ: -2,
    height: 0.95,
  },
  {
    id: "dining-chair-4",
    kind: "dining-chair",
    minX: -13.6,
    maxX: -13,
    minZ: -7,
    maxZ: -6.4,
    height: 0.95,
  },
  {
    id: "dining-chair-5",
    kind: "dining-chair",
    minX: -13.6,
    maxX: -13,
    minZ: -4.8,
    maxZ: -4.2,
    height: 0.95,
  },
  {
    id: "dining-chair-6",
    kind: "dining-chair",
    minX: -13.6,
    maxX: -13,
    minZ: -2.6,
    maxZ: -2,
    height: 0.95,
  },
  {
    id: "dining-tv-console",
    kind: "tv-console",
    minX: -21.7,
    maxX: -20.3,
    minZ: -6.2,
    maxZ: -2.8,
    height: 0.82,
  },
  {
    id: "dining-bookshelf-west",
    kind: "bookshelf",
    minX: -21.7,
    maxX: -20.5,
    minZ: 1.2,
    maxZ: 1.7,
    height: 2.1,
  },
  {
    id: "dining-bookshelf-east",
    kind: "bookshelf",
    minX: -14,
    maxX: -12.8,
    minZ: 1.2,
    maxZ: 1.7,
    height: 2.1,
  },
];

export const GAME_ROOM_PROPS: readonly MansionProp[] = [
  {
    id: "game-billiards-table",
    kind: "billiards-table",
    minX: -0.8,
    maxX: 1.8,
    minZ: -8.4,
    maxZ: -6.4,
    height: 0.85,
  },
  {
    id: "game-chess-table",
    kind: "chess-table",
    minX: -0.4,
    maxX: 2,
    minZ: 5.6,
    maxZ: 7.6,
    height: 0.78,
  },
  {
    id: "game-dart-stand",
    kind: "dart-stand",
    minX: 2.95,
    maxX: 3.55,
    minZ: 8.7,
    maxZ: 9.4,
    height: 0.95,
  },
];

export const KITCHEN_PROPS: readonly MansionProp[] = [
  {
    id: "kitchen-counter-south",
    kind: "kitchen-counter",
    minX: -21.7,
    maxX: -20.7,
    minZ: 3,
    maxZ: 5.2,
    height: 0.95,
  },
  {
    id: "kitchen-stove",
    kind: "stove",
    minX: -20.6,
    maxX: -19.8,
    minZ: 3,
    maxZ: 4.2,
    height: 0.95,
  },
  {
    id: "kitchen-counter-north",
    kind: "kitchen-counter",
    minX: -21.7,
    maxX: -20.7,
    minZ: 6.8,
    maxZ: 9.3,
    height: 0.95,
  },
  {
    id: "kitchen-sink",
    kind: "sink",
    minX: -20.6,
    maxX: -19.8,
    minZ: 7.8,
    maxZ: 9,
    height: 0.95,
  },
  {
    id: "kitchen-island",
    kind: "kitchen-island",
    minX: -18.8,
    maxX: -17.2,
    minZ: 5.2,
    maxZ: 7,
    height: 0.9,
  },
];

export const NORTH_HALL_PROPS: readonly MansionProp[] = [
  {
    id: "north-hall-bookshelf",
    kind: "bookshelf",
    minX: -15.7,
    maxX: -15.3,
    minZ: 2.4,
    maxZ: 3.2,
    height: 2.1,
  },
  {
    id: "north-hall-console",
    kind: "hall-console",
    minX: -15.65,
    maxX: -15.25,
    minZ: 7.2,
    maxZ: 8.5,
    height: 0.95,
  },
];

export const BEDROOM_PROPS: readonly MansionProp[] = [
  {
    id: "bedroom-wardrobe",
    kind: "wardrobe",
    minX: -13.25,
    maxX: -12.55,
    minZ: 2.4,
    maxZ: 3.6,
    height: 2.2,
  },
  {
    id: "bedroom-bed",
    kind: "bed",
    minX: -12.6,
    maxX: -11,
    minZ: 5.45,
    maxZ: 6.75,
    height: 0.72,
  },
  {
    id: "bedroom-nightstand",
    kind: "nightstand",
    minX: -13.3,
    maxX: -12.8,
    minZ: 5.4,
    maxZ: 6.1,
    height: 0.7,
  },
];

export const BATHROOM_PROPS: readonly MansionProp[] = [
  {
    id: "bathroom-washbasin",
    kind: "washbasin",
    minX: -12.8,
    maxX: -12.1,
    minZ: 7.2,
    maxZ: 7.8,
    height: 0.9,
  },
  {
    id: "bathroom-toilet",
    kind: "toilet",
    minX: -10.8,
    maxX: -10.3,
    minZ: 8,
    maxZ: 8.8,
    height: 0.8,
  },
  {
    id: "bathroom-bathtub",
    kind: "bathtub",
    minX: -12.9,
    maxX: -11.4,
    minZ: 9,
    maxZ: 9.8,
    height: 0.65,
  },
];

export const OFFICE_PROPS: readonly MansionProp[] = [
  {
    id: "office-desk",
    kind: "desk",
    minX: 12,
    maxX: 15,
    minZ: 4,
    maxZ: 5.5,
    height: 0.8,
  },
  {
    id: "office-chair",
    kind: "office-chair",
    minX: 13,
    maxX: 14,
    minZ: 5.9,
    maxZ: 6.8,
    height: 1.1,
  },
  {
    id: "office-bookshelf",
    kind: "bookshelf",
    minX: 15.25,
    maxX: 15.75,
    minZ: 7,
    maxZ: 9.4,
    height: 2.2,
  },
  {
    id: "office-cabinet",
    kind: "wardrobe",
    minX: 10.3,
    maxX: 11.2,
    minZ: 7,
    maxZ: 8.5,
    height: 1.8,
  },
];

export const MASTER_BEDROOM_PROPS: readonly MansionProp[] = [
  {
    id: "master-bed",
    kind: "bed",
    minX: 17,
    maxX: 21.2,
    minZ: 4.2,
    maxZ: 8.8,
    height: 0.85,
  },
  {
    id: "master-wardrobe",
    kind: "wardrobe",
    minX: 21.1,
    maxX: 21.8,
    minZ: 0.8,
    maxZ: 3.6,
    height: 2.4,
  },
  {
    id: "master-dresser",
    kind: "wardrobe",
    minX: 16.3,
    maxX: 17.4,
    minZ: 6.2,
    maxZ: 8.6,
    height: 1.35,
  },
  {
    id: "master-nightstand",
    kind: "nightstand",
    minX: 16.1,
    maxX: 16.8,
    minZ: 9,
    maxZ: 9.7,
    height: 0.75,
  },
];

export const WAREHOUSE_PROPS: readonly MansionProp[] = [
  {
    id: "warehouse-shelf-west",
    kind: "warehouse-shelf",
    minX: 26.5,
    maxX: 27.3,
    minZ: -23,
    maxZ: -19.5,
    height: 2.6,
  },
  {
    id: "warehouse-shelf-east",
    kind: "warehouse-shelf",
    minX: 34.7,
    maxX: 35.5,
    minZ: -23,
    maxZ: -19.5,
    height: 2.6,
  },
  {
    id: "warehouse-crate-1",
    kind: "crate",
    minX: 29,
    maxX: 30.2,
    minZ: -22.4,
    maxZ: -21.2,
    height: 1,
  },
  {
    id: "warehouse-crate-2",
    kind: "crate",
    minX: 30.5,
    maxX: 31.7,
    minZ: -22.4,
    maxZ: -21.2,
    height: 1,
  },
  {
    id: "warehouse-crate-3",
    kind: "crate",
    minX: 29,
    maxX: 30.2,
    minZ: -20.8,
    maxZ: -19.6,
    height: 1,
  },
  {
    id: "warehouse-crate-4",
    kind: "crate",
    minX: 33.4,
    maxX: 34.6,
    minZ: -17.5,
    maxZ: -16.3,
    height: 1,
  },
  {
    id: "warehouse-crate-5",
    kind: "crate",
    minX: 31.8,
    maxX: 33,
    minZ: -15.6,
    maxZ: -14.4,
    height: 1,
  },
];

export const LOUNGE_PROPS: readonly MansionProp[] = [
  {
    id: "lounge-sofa-south",
    kind: "sofa",
    minX: 5,
    maxX: 7.6,
    minZ: -9.7,
    maxZ: -9,
    height: 0.9,
  },
  {
    id: "lounge-sofa-east",
    kind: "sofa",
    minX: 9.2,
    maxX: 9.7,
    minZ: -7.6,
    maxZ: -5.2,
    height: 0.9,
  },
  {
    id: "lounge-coffee-table",
    kind: "coffee-table",
    minX: 6.1,
    maxX: 8.1,
    minZ: -7.6,
    maxZ: -5.6,
    height: 0.45,
  },
];
