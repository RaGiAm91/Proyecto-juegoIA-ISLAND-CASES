import { ARENAS, MATCH_PHASES, type PlayerView } from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { freeCameraAnchor } from "./spectatorCamera";

function player(x: number, z: number, alive = true): PlayerView {
  return { x, z, alive } as PlayerView;
}

describe("spectator free camera", () => {
  it("jumps to the new arena when the match moves to another room", () => {
    const oldRoom = ARENAS["last-tile"];
    const anchor = freeCameraAnchor(
      { phase: MATCH_PHASES.ROOM_INTRO, gameId: "throne", players: new Map() },
      oldRoom.centerX,
      oldRoom.centerZ,
    );

    expect(anchor).toEqual({ x: ARENAS.throne.centerX, z: ARENAS.throne.centerZ });
  });

  it("stays put while it flies inside the active arena", () => {
    const room = ARENAS.throne;
    const anchor = freeCameraAnchor(
      { phase: MATCH_PHASES.ROOM_PLAY, gameId: "throne", players: new Map() },
      room.centerX + 2,
      room.centerZ - 2,
    );

    expect(anchor).toBeNull();
  });

  it("returns to the survivors in the hall after the room ends", () => {
    const room = ARENAS["black-card"];
    const anchor = freeCameraAnchor(
      {
        phase: MATCH_PHASES.VOTE,
        gameId: "black-card",
        players: new Map([
          ["a", player(2, -4)],
          ["b", player(4, -6)],
          ["c", player(room.centerX, room.centerZ, false)],
        ]),
      },
      room.centerX,
      room.centerZ,
    );

    expect(anchor).toEqual({ x: 3, z: -5 });
  });
});
