import type { Obstacle } from "./world.js";

export const GAME_IDS = [
  "last-tile",
  "red-light",
  "suit-memory",
  "clock-sweep",
  "throne",
  "black-card",
] as const;

export type GameId = (typeof GAME_IDS)[number];

export type CardSuit = "spades" | "hearts" | "diamonds" | "clubs";

export const SUIT_SYMBOLS: Readonly<Record<CardSuit, string>> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export const SUIT_NAMES: Readonly<Record<CardSuit, string>> = {
  spades: "Picas",
  hearts: "Corazones",
  diamonds: "Diamantes",
  clubs: "Tréboles",
};

export const SUIT_ORDER: readonly CardSuit[] = ["spades", "hearts", "diamonds", "clubs"];

export interface HowToCard {
  art: string;
  text: string;
}

export interface GameInfo {
  id: GameId;
  suit: CardSuit;
  rank: string;
  title: string;
  room: string;
  tagline: string;
  description: string;
  rules: readonly string[];
  teamRule: string;
  accent: string;
  durationSeconds: number;
  howTo: readonly [HowToCard, HowToCard, HowToCard];
}

export const GAME_INFO: Readonly<Record<GameId, GameInfo>> = {
  "last-tile": {
    id: "last-tile",
    suit: "spades",
    rank: "7",
    title: "La Última Baldosa",
    room: "Salón de Baile Hundido",
    tagline: "El suelo se rinde. Tú no.",
    description: "Las baldosas crujen y caen al vacío. Salta los huecos y llega al centro.",
    rules: [
      "Las baldosas rojas caen en segundos.",
      "Salta con ESPACIO para cruzar huecos.",
      "La sala dura 90 s pase lo que pase.",
    ],
    teamRule: "Sigue en pie cuando se cierre la sala.",
    accent: "#C9A45C",
    durationSeconds: 90,
    howTo: [
      { art: "tile-red", text: "Las baldosas rojas caen" },
      { art: "jump", text: "ESPACIO para saltar huecos" },
      { art: "center", text: "Aguanta en pie 90 s" },
    ],
  },
  "red-light": {
    id: "red-light",
    suit: "clubs",
    rank: "9",
    title: "El Retrato Observa",
    room: "Galería de Retratos",
    tagline: "No te muevas cuando te mire.",
    description: "Cruza la galería mientras el retrato da la espalda. Si te ve moverte, disparo.",
    rules: [
      "Avanza cuando la luz es verde.",
      "Con la campana, frena: el retrato se gira.",
      "Cruza la línea dorada antes de que acabe el tiempo.",
    ],
    teamRule: "Junto a tu pareja corres un 20 % más rápido.",
    accent: "#3FB47E",
    durationSeconds: 120,
    howTo: [
      { art: "light-green", text: "Verde: corre" },
      { art: "light-red", text: "Rojo: quieto o disparo" },
      { art: "finish-line", text: "Los últimos en cruzar caen" },
    ],
  },
  "suit-memory": {
    id: "suit-memory",
    suit: "diamonds",
    rank: "J",
    title: "Memoria de Palos",
    room: "Salón de Naipes",
    tagline: "Recuerda el palo. O cae con él.",
    description: "Cada baldosa muestra un palo y luego se apaga. Colócate en el palo anunciado.",
    rules: [
      "Memoriza los palos mientras brillan.",
      "Cuando se anuncie un palo, súbete a una baldosa de ese palo.",
      "Las demás baldosas caen. Cada ronda hay menos tiempo.",
    ],
    teamRule: "Sigue a tu pareja si no te acuerdas.",
    accent: "#4F86E8",
    durationSeconds: 140,
    howTo: [
      { art: "suits", text: "Memoriza los palos" },
      { art: "suit-call", text: "Súbete al palo anunciado" },
      { art: "tile-fall", text: "Las demás baldosas caen" },
    ],
  },
  "clock-sweep": {
    id: "clock-sweep",
    suit: "hearts",
    rank: "Q",
    title: "Las Agujas del Reloj",
    room: "Torre del Reloj",
    tagline: "El tiempo barre a los lentos.",
    description: "Las agujas de un reloj gigante barren el suelo. Sáltalas o caerás herido.",
    rules: [
      "Salta con ESPACIO cuando llegue la aguja.",
      "Si te golpea, quedas herido 8 segundos.",
      "Las agujas aceleran y aparece una segunda.",
    ],
    teamRule: "Cada pareja tiene 3 reanimaciones.",
    accent: "#D8485A",
    durationSeconds: 70,
    howTo: [
      { art: "clock-jump", text: "ESPACIO para saltar la aguja" },
      { art: "revive", text: "Reanima a tu pareja: 3 vidas" },
      { art: "quota", text: "Cuando caen bastantes, se acaba" },
    ],
  },
  throne: {
    id: "throne",
    suit: "spades",
    rank: "K",
    title: "El Trono",
    room: "Sala del Trono",
    tagline: "Solo una pareja reina.",
    description: "Métete en el círculo dorado antes de que se cierre. Empuja con E a los rivales.",
    rules: [
      "El círculo dura 8 s: quien esté fuera al cerrarse, muere.",
      "Después reaparece a unos 8 m y dura un segundo menos.",
      "Empuja con E para sacar a los rivales.",
    ],
    teamRule: "Cubríos: dos cuerpos ocupan más círculo.",
    accent: "#B07CE0",
    durationSeconds: 60,
    howTo: [
      { art: "circle", text: "Dentro del círculo al cerrarse" },
      { art: "shove", text: "E para empujar rivales" },
      { art: "circle-move", text: "Reaparece a 8 m y dura menos" },
    ],
  },
  "black-card": {
    id: "black-card",
    suit: "hearts",
    rank: "A",
    title: "La Carta Negra",
    room: "Salón de los Espejos",
    tagline: "Pásala. O arde con ella.",
    description: "Algunos jugadores llevan la carta negra. Cuando se consume, arde quien la tenga.",
    rules: [
      "Si llevas la carta, toca a otro jugador para pasársela.",
      "No puedes pasársela a tu pareja.",
      "Cada oleada la mecha es más corta.",
    ],
    teamRule: "Pulsa E junto a tu pareja para quitarle la carta y sacrificarte.",
    accent: "#E0663F",
    durationSeconds: 150,
    howTo: [
      { art: "card-carry", text: "La carta negra va sobre tu cabeza" },
      { art: "card-pass", text: "Toca a un rival para pasarla" },
      { art: "card-burn", text: "Al consumirse, arde quien la lleva" },
    ],
  },
};

export const HOW_TO_PLAY: readonly [HowToCard, HowToCard, HowToCard] = [
  { art: "pair", text: "Juegas en pareja" },
  { art: "vote", text: "Votad la sala: 4 rondas, más si nadie gana" },
  { art: "crown", text: "Sobrevive. La última pareja gana" },
];

export const ELIMINATION_SHARE = 0.2;

export function eliminationQuota(startAlive: number): number {
  return Math.max(1, Math.round(startAlive * ELIMINATION_SHARE));
}

export function finishersNeeded(startAlive: number): number {
  return Math.max(1, startAlive - eliminationQuota(startAlive));
}

export const ROOM_QUOTA_GAMES: readonly GameId[] = [
  "suit-memory",
  "clock-sweep",
  "throne",
  "black-card",
];

export interface ArenaRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ArenaDefinition {
  id: GameId;
  centerX: number;
  centerZ: number;
  area: ArenaRect;
  obstacles: readonly Obstacle[];
}

export const ARENA_SPACING = 100;
export const ARENA_ORIGIN_X = 300;

function arenaCenter(id: GameId): number {
  return ARENA_ORIGIN_X + GAME_IDS.indexOf(id) * ARENA_SPACING;
}

function rect(cx: number, cz: number, halfX: number, halfZ: number): ArenaRect {
  return { minX: cx - halfX, maxX: cx + halfX, minZ: cz - halfZ, maxZ: cz + halfZ };
}

function box(id: string, x: number, z: number, halfX: number, halfZ = halfX): Obstacle {
  return { id, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
}

export const TILE_GRID = {
  "last-tile": { cols: 9, rows: 9, size: 2.6, gap: 0.12 },
  "suit-memory": { cols: 4, rows: 4, size: 3.4, gap: 0.12 },
} as const;

export type TileGameId = keyof typeof TILE_GRID;

export const RED_LIGHT = {
  halfWidth: 9,
  startZ: -27,
  finishZ: 25,
  portraitZ: 31,
} as const;

export const CLOCK = {
  radius: 12.5,
  hubRadius: 1.3,
  handHeight: 0.55,
} as const;

export const THRONE = {
  halfSize: 11.5,
  hillRadius: 3.6,
  minRadius: 2,
  radiusStep: 0.25,
  firstSeconds: 8,
  minSeconds: 3,
  hopMin: 7,
  hopMax: 9,
  warning: 3,
} as const;

export interface ThroneCircle {
  x: number;
  z: number;
  radius: number;
}

export function throneStageSeconds(stage: number): number {
  return Math.max(THRONE.minSeconds, THRONE.firstSeconds - Math.max(0, stage));
}

function hash01(seed: number, step: number, salt: number): number {
  let value = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(step + 1, 0x85ebca6b) ^ salt) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d) >>> 0;
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b) >>> 0;
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function throneCircle(stage: number, seed: number): ThroneCircle {
  let x = 0;
  let z = 0;
  const last = Math.max(0, Math.floor(stage));

  for (let step = 1; step <= last; step += 1) {
    const radius = Math.max(THRONE.minRadius, THRONE.hillRadius - step * THRONE.radiusStep);
    const limit = THRONE.halfSize - radius - 1.2;
    const hop = THRONE.hopMin + hash01(seed, step, 0x51) * (THRONE.hopMax - THRONE.hopMin);
    const base = hash01(seed, step, 0xa7) * Math.PI * 2;
    let nextX = x;
    let nextZ = z;

    for (let attempt = 0; attempt < 16; attempt += 1) {
      const angle = base + attempt * (Math.PI / 8);
      const candidateX = x + Math.cos(angle) * hop;
      const candidateZ = z + Math.sin(angle) * hop;

      if (Math.abs(candidateX) <= limit && Math.abs(candidateZ) <= limit) {
        nextX = candidateX;
        nextZ = candidateZ;
        break;
      }
    }

    x = nextX;
    z = nextZ;
  }

  return {
    x,
    z,
    radius: Math.max(THRONE.minRadius, THRONE.hillRadius - last * THRONE.radiusStep),
  };
}

export const BALLROOM = {
  halfSize: 12,
  pillarOffset: 5.5,
  pillarHalf: 0.7,
} as const;

function buildArena(id: GameId): ArenaDefinition {
  const cx = arenaCenter(id);
  const cz = 0;

  switch (id) {
    case "last-tile": {
      const grid = TILE_GRID["last-tile"];
      const half = (grid.cols * (grid.size + grid.gap)) / 2 + 4;
      return { id, centerX: cx, centerZ: cz, area: rect(cx, cz, half, half), obstacles: [] };
    }
    case "suit-memory": {
      const grid = TILE_GRID["suit-memory"];
      const half = (grid.cols * (grid.size + grid.gap)) / 2 + 3;
      return { id, centerX: cx, centerZ: cz, area: rect(cx, cz, half, half), obstacles: [] };
    }
    case "red-light":
      return {
        id,
        centerX: cx,
        centerZ: cz,
        area: rect(cx, cz, RED_LIGHT.halfWidth, RED_LIGHT.portraitZ - 1.5),
        obstacles: [],
      };
    case "clock-sweep":
      return {
        id,
        centerX: cx,
        centerZ: cz,
        area: rect(cx, cz, CLOCK.radius + 3, CLOCK.radius + 3),
        obstacles: [box("clock-hub", cx, cz, CLOCK.hubRadius * 0.8)],
      };
    case "throne":
      return {
        id,
        centerX: cx,
        centerZ: cz,
        area: rect(cx, cz, THRONE.halfSize + 4, THRONE.halfSize + 4),
        obstacles: [],
      };
    case "black-card": {
      const offset = BALLROOM.pillarOffset;
      const half = BALLROOM.pillarHalf;
      return {
        id,
        centerX: cx,
        centerZ: cz,
        area: rect(cx, cz, BALLROOM.halfSize, BALLROOM.halfSize),
        obstacles: [
          box("pillar-ne", cx + offset, cz + offset, half),
          box("pillar-nw", cx - offset, cz + offset, half),
          box("pillar-se", cx + offset, cz - offset, half),
          box("pillar-sw", cx - offset, cz - offset, half),
        ],
      };
    }
  }
}

export const ARENAS: Readonly<Record<GameId, ArenaDefinition>> = Object.fromEntries(
  GAME_IDS.map((id) => [id, buildArena(id)]),
) as Record<GameId, ArenaDefinition>;

export function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}

export function findArenaAt(x: number, z: number): ArenaDefinition | null {
  for (const id of GAME_IDS) {
    const arena = ARENAS[id];

    if (
      x >= arena.area.minX - 6 &&
      x <= arena.area.maxX + 6 &&
      z >= arena.area.minZ - 6 &&
      z <= arena.area.maxZ + 6
    ) {
      return arena;
    }
  }

  return null;
}

export interface TileLayout {
  cols: number;
  rows: number;
  size: number;
  gap: number;
  originX: number;
  originZ: number;
}

export function tileLayout(id: TileGameId): TileLayout {
  const grid = TILE_GRID[id];
  const arena = ARENAS[id];
  const pitch = grid.size + grid.gap;

  return {
    cols: grid.cols,
    rows: grid.rows,
    size: grid.size,
    gap: grid.gap,
    originX: arena.centerX - (grid.cols * pitch) / 2 + grid.gap / 2,
    originZ: arena.centerZ - (grid.rows * pitch) / 2 + grid.gap / 2,
  };
}

export function tileCenter(layout: TileLayout, index: number): { x: number; z: number } {
  const col = index % layout.cols;
  const row = Math.floor(index / layout.cols);
  const pitch = layout.size + layout.gap;

  return {
    x: layout.originX + col * pitch + layout.size / 2,
    z: layout.originZ + row * pitch + layout.size / 2,
  };
}

export function tileIndexAt(layout: TileLayout, x: number, z: number): number {
  const pitch = layout.size + layout.gap;
  const localX = x - layout.originX;
  const localZ = z - layout.originZ;
  const col = Math.floor(localX / pitch);
  const row = Math.floor(localZ / pitch);

  if (col < 0 || row < 0 || col >= layout.cols || row >= layout.rows) {
    return -1;
  }

  const insideX = localX - col * pitch;
  const insideZ = localZ - row * pitch;
  const tolerance = 0.18;

  if (
    insideX < -tolerance ||
    insideZ < -tolerance ||
    insideX > layout.size + tolerance ||
    insideZ > layout.size + tolerance
  ) {
    return -1;
  }

  return row * layout.cols + col;
}

export function tileIndexNear(layout: TileLayout, x: number, z: number): number {
  const pitch = layout.size + layout.gap;
  const localX = x - layout.originX + layout.gap / 2;
  const localZ = z - layout.originZ + layout.gap / 2;
  const tolerance = 0.18;

  if (
    localX < -tolerance ||
    localZ < -tolerance ||
    localX > layout.cols * pitch + tolerance ||
    localZ > layout.rows * pitch + tolerance
  ) {
    return -1;
  }

  const col = Math.min(layout.cols - 1, Math.max(0, Math.floor(localX / pitch)));
  const row = Math.min(layout.rows - 1, Math.max(0, Math.floor(localZ / pitch)));

  return row * layout.cols + col;
}

export function tileRing(layout: TileLayout, index: number): number {
  const col = index % layout.cols;
  const row = Math.floor(index / layout.cols);
  const centerCol = (layout.cols - 1) / 2;
  const centerRow = (layout.rows - 1) / 2;

  return Math.max(Math.abs(col - centerCol), Math.abs(row - centerRow));
}

export const TILE_STATE = {
  SOLID: 0,
  WARNING: 1,
  GONE: 2,
} as const;

export function encodeSuitTile(suit: number, revealed: boolean, gone: boolean): number {
  return (suit & 3) | (revealed ? 4 : 0) | (gone ? 8 : 0);
}

export function decodeSuitTile(value: number): { suit: number; revealed: boolean; gone: boolean } {
  return { suit: value & 3, revealed: (value & 4) !== 0, gone: (value & 8) !== 0 };
}

export function isInsideRect(area: ArenaRect, x: number, z: number): boolean {
  return x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ;
}

export interface SpeedSubject {
  x: number;
  z: number;
  safe: boolean;
  carrying: boolean;
  alive: boolean;
}

export const RED_LIGHT_SPEED = 0.42;
export const RED_LIGHT_PARTNER_BONUS = 1.2;
export const RED_LIGHT_PARTNER_RANGE = 2.4;
export const BLACK_CARD_HOLDER_SPEED = 1.12;

export function gameSpeedFactor(
  gameId: string,
  player: SpeedSubject,
  partner: SpeedSubject | null | undefined,
): number {
  if (gameId === "red-light") {
    if (player.safe) {
      return 1;
    }

    const together =
      partner?.alive === true &&
      !partner.safe &&
      Math.hypot(partner.x - player.x, partner.z - player.z) <= RED_LIGHT_PARTNER_RANGE;

    return RED_LIGHT_SPEED * (together ? RED_LIGHT_PARTNER_BONUS : 1);
  }

  if (gameId === "black-card") {
    return player.carrying ? BLACK_CARD_HOLDER_SPEED : 1;
  }

  return 1;
}

export interface FloorSync {
  tiles: ArrayLike<number>;
}

export function isFloorAt(gameId: string, sync: FloorSync, x: number, z: number): boolean {
  switch (gameId) {
    case "last-tile": {
      const index = tileIndexAt(tileLayout("last-tile"), x, z);
      return index >= 0 && sync.tiles[index] !== TILE_STATE.GONE;
    }
    case "suit-memory": {
      const index = tileIndexNear(tileLayout("suit-memory"), x, z);
      return index >= 0 && !decodeSuitTile(sync.tiles[index] ?? 0).gone;
    }
    case "clock-sweep": {
      const arena = ARENAS["clock-sweep"];
      return Math.hypot(x - arena.centerX, z - arena.centerZ) <= CLOCK.radius;
    }
    case "throne": {
      const arena = ARENAS.throne;
      return (
        Math.abs(x - arena.centerX) <= THRONE.halfSize &&
        Math.abs(z - arena.centerZ) <= THRONE.halfSize
      );
    }
    default:
      return true;
  }
}
