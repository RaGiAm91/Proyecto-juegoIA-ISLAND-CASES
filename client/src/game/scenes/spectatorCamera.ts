import {
  ARENAS,
  findArenaAt,
  isGameId,
  MATCH_PHASES,
  type ArenaDefinition,
  type MatchStateView,
} from "@island-cases/shared";

const ARENA_PHASES = new Set<string>([
  MATCH_PHASES.ROOM_INTRO,
  MATCH_PHASES.ROOM_PLAY,
  MATCH_PHASES.ROOM_RESULT,
]);

type SpaceState = Pick<MatchStateView, "phase" | "gameId" | "players">;

export function activeArena(state: SpaceState): ArenaDefinition | null {
  return ARENA_PHASES.has(state.phase) && isGameId(state.gameId) ? ARENAS[state.gameId] : null;
}

export function freeCameraAnchor(
  state: SpaceState,
  x: number,
  z: number,
): { x: number; z: number } | null {
  const arena = activeArena(state);
  const here = findArenaAt(x, z);

  if (arena) {
    return here?.id === arena.id ? null : { x: arena.centerX, z: arena.centerZ };
  }

  if (!here) {
    return null;
  }

  const alive = [...state.players.values()].filter(
    (player) => player.alive && !findArenaAt(player.x, player.z),
  );

  if (alive.length === 0) {
    return null;
  }

  return {
    x: alive.reduce((sum, player) => sum + player.x, 0) / alive.length,
    z: alive.reduce((sum, player) => sum + player.z, 0) / alive.length,
  };
}
