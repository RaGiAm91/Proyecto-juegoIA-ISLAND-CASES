import { ARENAS, findArenaAt, type GameId, type MatchStateView } from "@island-cases/shared";
import type { Scene } from "@babylonjs/core/scene";

import type { CameraBounds } from "../scenes/CameraRig";
import type { ArenaInstance } from "./common";
import {
  buildBallroomArena,
  buildClockArena,
  buildRedLightArena,
  buildThroneArena,
} from "./roomArenas";
import { buildLastTileArena, buildSuitMemoryArena } from "./tileArenas";

const SHELL_MARGIN: Record<GameId, { x: number; z: number }> = {
  "last-tile": { x: 6, z: 6 },
  "red-light": { x: 0.4, z: 2.5 },
  "suit-memory": { x: 5, z: 5 },
  "clock-sweep": { x: 4, z: 4 },
  throne: { x: 3, z: 3 },
  "black-card": { x: 0.3, z: 0.3 },
};
const WALL_CLEARANCE = 0.45;

const BUILDERS: Record<GameId, (scene: Scene) => ArenaInstance> = {
  "last-tile": buildLastTileArena,
  "red-light": buildRedLightArena,
  "suit-memory": buildSuitMemoryArena,
  "clock-sweep": buildClockArena,
  throne: buildThroneArena,
  "black-card": buildBallroomArena,
};

export class ArenaManager {
  private readonly arenas = new Map<GameId, ArenaInstance>();
  private time = 0;

  constructor(private readonly scene: Scene) {}

  prepare(id: GameId): void {
    if (!this.arenas.has(id)) {
      this.arenas.set(id, BUILDERS[id](this.scene));
    }
  }

  cameraBounds(id: GameId): CameraBounds {
    const area = ARENAS[id].area;
    const margin = SHELL_MARGIN[id];
    return {
      minX: area.minX - margin.x + WALL_CLEARANCE,
      maxX: area.maxX + margin.x - WALL_CLEARANCE,
      minZ: area.minZ - margin.z + WALL_CLEARANCE,
      maxZ: area.maxZ + margin.z - WALL_CLEARANCE,
    };
  }

  viewedArena(x: number, z: number): GameId | null {
    return findArenaAt(x, z)?.id ?? null;
  }

  update(
    dt: number,
    state: MatchStateView | null,
    localId: string,
    viewX: number,
    viewZ: number,
  ): GameId | null {
    this.time += dt;
    const viewed = this.viewedArena(viewX, viewZ);
    const current = state?.gameId ? (state.gameId as GameId) : null;

    if (current) {
      this.prepare(current);
    }

    if (viewed) {
      this.prepare(viewed);
    }

    for (const [id, arena] of this.arenas) {
      const active = id === viewed;
      arena.root.setEnabled(active);

      if (active && state) {
        arena.update({ dt, time: this.time, state, localId, active });
      }
    }

    return viewed;
  }

  dispose(): void {
    for (const arena of this.arenas.values()) {
      arena.dispose();
    }

    this.arenas.clear();
  }
}
