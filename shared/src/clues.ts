import { INTERACTION_RADIUS } from "./constants.js";

export interface ClueDefinition {
  id: string;
  title: string;
  detail: string;
  x: number;
  z: number;
}

export const CLUES: readonly ClueDefinition[] = [
  {
    id: "guest-book",
    title: "Libro de visitas",
    detail:
      "El vestíbulo conserva el libro de visitas de la mansión: las firmas de los invitados de la última cena de 1954, todas con la misma tinta.",
    x: -6,
    z: -2.2,
  },
  {
    id: "mantel-letter",
    title: "Carta junto a la chimenea",
    detail:
      "Sobre la repisa de la chimenea de la biblioteca descansa una carta sin enviar; el papel aún huele a tabaco y a sal.",
    x: -6.4,
    z: 8,
  },
  {
    id: "table-ledger",
    title: "Libro de cuentas",
    detail:
      "El libro de cuentas anota los gastos de una casa preparada para seis comensales y una servidumbre que ya no está.",
    x: 0,
    z: 2.8,
  },
  {
    id: "window-photograph",
    title: "Fotografía junto a la ventana",
    detail:
      "La ventana de la galería enmarca el jardín; a su lado, una fotografía muestra la mansión con la torre que hoy ya no existe.",
    x: 5.5,
    z: 8.6,
  },
];

export const CLUE_BY_ID: ReadonlyMap<string, ClueDefinition> = new Map(
  CLUES.map((clue) => [clue.id, clue]),
);

export function isClueInRange(clue: ClueDefinition, x: number, z: number): boolean {
  const deltaX = clue.x - x;
  const deltaZ = clue.z - z;

  return deltaX * deltaX + deltaZ * deltaZ <= INTERACTION_RADIUS * INTERACTION_RADIUS;
}

export function findNearbyClue(x: number, z: number): ClueDefinition | null {
  for (const clue of CLUES) {
    if (isClueInRange(clue, x, z)) {
      return clue;
    }
  }

  return null;
}
