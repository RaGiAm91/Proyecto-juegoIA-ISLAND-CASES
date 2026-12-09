import { INTERACTION_RADIUS, MATCH_PHASES } from "./constants.js";

export interface MansionDetail {
  id: string;
  title: string;
  detail: string;
  x: number;
  z: number;
}

export const MANSION_DETAILS: readonly MansionDetail[] = [
  {
    id: "hall-clock",
    title: "Reloj de pared",
    detail:
      "El reloj del vestíbulo se detuvo a las 23:40. Nadie recuerda haberlo puesto en hora desde la última cena de 1954.",
    x: -4.6,
    z: -9.3,
  },
  {
    id: "library-shelves",
    title: "Estanterías de la biblioteca",
    detail:
      "Los lomos de la biblioteca aún conservan etiquetas de préstamo firmadas por los invitados de la casa.",
    x: -8.9,
    z: 8.9,
  },
  {
    id: "dining-table-setting",
    title: "Mesa larga del comedor",
    detail:
      "La mesa se preparó para seis comensales. La vajilla sigue puesta, como si la cena hubiera quedado a medias.",
    x: -16,
    z: -9,
  },
  {
    id: "games-chess-set",
    title: "Mesa de ajedrez",
    detail:
      "La partida está a medias. Entre las piezas hay una blanca de más que no pertenece al juego.",
    x: 3.2,
    z: 6.6,
  },
  {
    id: "gallery-portraits",
    title: "Retratos de la galería",
    detail: "Los retratos miran hacia la ventana. Salvo uno: el del fondo tiene el rostro raspado.",
    x: 8.8,
    z: 4.5,
  },
  {
    id: "office-map",
    title: "Escritorio del despacho",
    detail:
      "Sobre el escritorio hay un mapa de la isla con la mansión marcada y una ruta trazada hasta el almacén.",
    x: 12.4,
    z: 2.2,
  },
  {
    id: "master-dresser",
    title: "Tocador del dormitorio principal",
    detail:
      "El tocador guarda un cepillo con cabello rubio y una fotografía de la familia recortada por la mitad.",
    x: 20.6,
    z: 4.6,
  },
  {
    id: "warehouse-crates",
    title: "Cajas del almacén",
    detail:
      "Las cajas llevan el sello de la mansión y fechas anteriores a 1954. Algunas siguen sin abrir.",
    x: 32.6,
    z: -20.4,
  },
];

export function isMansionTourPhase(phase: string | null | undefined): boolean {
  return (
    phase === MATCH_PHASES.LOBBY || phase === MATCH_PHASES.INTRO || phase === MATCH_PHASES.BRIEFING
  );
}

export function isMansionDetailInRange(detail: MansionDetail, x: number, z: number): boolean {
  const deltaX = detail.x - x;
  const deltaZ = detail.z - z;

  return deltaX * deltaX + deltaZ * deltaZ <= INTERACTION_RADIUS * INTERACTION_RADIUS;
}

export function findNearbyMansionDetail(x: number, z: number): MansionDetail | null {
  for (const detail of MANSION_DETAILS) {
    if (isMansionDetailInRange(detail, x, z)) {
      return detail;
    }
  }

  return null;
}
