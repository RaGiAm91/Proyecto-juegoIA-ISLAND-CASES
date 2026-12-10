import {
  ARENAS,
  CLOCK,
  decodeSuitTile,
  FRONT_DOOR_POSITION,
  isGameId,
  MANSION_ZONES,
  MATCH_PHASES,
  teamColor,
  THRONE,
  throneCircle,
  TILE_STATE,
  tileCenter,
  tileLayout,
  type GameId,
  type MatchStateView,
} from "@island-cases/shared";
import { useEffect, useRef } from "react";

import { useGame } from "../game/store";
import styles from "./Minimap.module.css";

const SIZE = 184;
const SUIT_COLORS = ["#E8DCC2", "#FF5A6A", "#FF5A6A", "#E8DCC2"];
const MAP_STYLE = { width: SIZE, height: SIZE };

interface View {
  cx: number;
  cz: number;
  span: number;
}

function arenaView(id: GameId): View {
  const arena = ARENAS[id];
  const width = arena.area.maxX - arena.area.minX;
  const depth = arena.area.maxZ - arena.area.minZ;
  return { cx: arena.centerX, cz: arena.centerZ, span: Math.max(width, depth) + 4 };
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: MatchStateView,
  sessionId: string,
  focusId: string,
  time: number,
): void {
  const me = state.players.get(sessionId);
  const focus = state.players.get(focusId) ?? me;
  const arenaId = focus?.arena && isGameId(focus.arena) ? focus.arena : null;
  const view: View = arenaId
    ? arenaView(arenaId)
    : { cx: (focus?.x ?? 0) * 0.35 - 4, cz: (focus?.z ?? 0) * 0.35 - 4, span: 64 };
  const scale = SIZE / view.span;
  const px = (x: number): number => SIZE / 2 + (x - view.cx) * scale;
  const pz = (z: number): number => SIZE / 2 - (z - view.cz) * scale;

  ctx.clearRect(0, 0, SIZE, SIZE);

  if (arenaId) {
    drawArena(ctx, arenaId, state, px, pz, scale);
  } else {
    ctx.fillStyle = "rgba(63, 120, 90, 0.18)";
    ctx.beginPath();
    ctx.ellipse(px(0), pz(0), 39 * scale, 39 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const zone of MANSION_ZONES) {
      if (zone.id === "island") {
        continue;
      }

      ctx.fillStyle =
        zone.id === "entrance-hall" ? "rgba(201, 164, 92, 0.35)" : "rgba(241, 232, 214, 0.12)";
      ctx.strokeStyle = "rgba(201, 164, 92, 0.35)";
      ctx.lineWidth = 1;
      ctx.fillRect(
        px(zone.minX),
        pz(zone.maxZ),
        (zone.maxX - zone.minX) * scale,
        (zone.maxZ - zone.minZ) * scale,
      );
      ctx.strokeRect(
        px(zone.minX),
        pz(zone.maxZ),
        (zone.maxX - zone.minX) * scale,
        (zone.maxZ - zone.minZ) * scale,
      );
    }

    if (state.phase === MATCH_PHASES.INTRO || state.phase === MATCH_PHASES.LOBBY) {
      const pulse = 4 + Math.sin(time * 5) * 1.5;
      ctx.strokeStyle = "#F3D98B";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(FRONT_DOOR_POSITION.x), pz(FRONT_DOOR_POSITION.z), pulse + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#F3D98B";
      ctx.beginPath();
      ctx.arc(px(FRONT_DOOR_POSITION.x), pz(FRONT_DOOR_POSITION.z), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const [id, player] of state.players) {
    if (!player.alive || id === sessionId) {
      continue;
    }

    if ((player.arena || "") !== (focus?.arena || "")) {
      continue;
    }

    const partner = me && me.team >= 0 && player.team === me.team;
    ctx.fillStyle = teamColor(player.team);
    ctx.beginPath();
    ctx.arc(px(player.x), pz(player.z), partner ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fill();

    if (player.carrying) {
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (partner) {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  if (me?.alive && (me.arena || "") === (focus?.arena || "")) {
    const x = px(me.x);
    const z = pz(me.z);
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(me.rotation);
    ctx.fillStyle = "#F3D98B";
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawArena(
  ctx: CanvasRenderingContext2D,
  id: GameId,
  state: MatchStateView,
  px: (x: number) => number,
  pz: (z: number) => number,
  scale: number,
): void {
  const arena = ARENAS[id];
  const area = arena.area;
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fillRect(
    px(area.minX),
    pz(area.maxZ),
    (area.maxX - area.minX) * scale,
    (area.maxZ - area.minZ) * scale,
  );
  const tiles = state.gameId === id ? state.game.tiles : [];

  if (id === "last-tile" || id === "suit-memory") {
    const layout = tileLayout(id);

    for (let index = 0; index < layout.cols * layout.rows; index += 1) {
      const center = tileCenter(layout, index);
      const value = tiles[index] ?? 0;
      let color = "rgba(241, 232, 214, 0.35)";

      if (id === "last-tile") {
        if (value === TILE_STATE.GONE) {
          continue;
        }

        color =
          value === TILE_STATE.WARNING ? "rgba(255, 90, 90, 0.7)" : "rgba(241, 232, 214, 0.35)";
      } else {
        const tile = decodeSuitTile(value);

        if (tile.gone) {
          continue;
        }

        color = tile.revealed ? (SUIT_COLORS[tile.suit] ?? color) : color;
      }

      const half = (layout.size * scale) / 2 - 0.5;
      ctx.fillStyle = color;
      ctx.fillRect(px(center.x) - half, pz(center.z) - half, half * 2, half * 2);
    }
  } else if (id === "clock-sweep") {
    ctx.fillStyle = "rgba(241, 232, 214, 0.15)";
    ctx.beginPath();
    ctx.arc(px(arena.centerX), pz(arena.centerZ), CLOCK.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    const hands =
      state.gameId === id ? [state.game.a, ...(state.game.c > 0 ? [state.game.b] : [])] : [];

    for (const angle of hands) {
      ctx.strokeStyle = "#FF5A6A";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px(arena.centerX), pz(arena.centerZ));
      ctx.lineTo(
        px(arena.centerX + Math.cos(angle) * CLOCK.radius),
        pz(arena.centerZ + Math.sin(angle) * CLOCK.radius),
      );
      ctx.stroke();
    }
  } else if (id === "throne") {
    ctx.strokeStyle = "rgba(201, 164, 92, 0.6)";
    ctx.strokeRect(
      px(arena.centerX - THRONE.halfSize),
      pz(arena.centerZ + THRONE.halfSize),
      THRONE.halfSize * 2 * scale,
      THRONE.halfSize * 2 * scale,
    );
    const holder = state.gameId === id ? state.game.n - 1 : -1;
    ctx.fillStyle = holder >= 0 ? teamColor(holder) : "rgba(176, 124, 224, 0.5)";
    ctx.beginPath();
    const circle =
      state.gameId === id
        ? throneCircle(state.game.c, state.game.b)
        : { x: 0, z: 0, radius: THRONE.hillRadius };
    ctx.arc(
      px(arena.centerX + circle.x),
      pz(arena.centerZ + circle.z),
      circle.radius * scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.fillStyle = "rgba(10, 8, 13, 0.9)";

  for (const obstacle of arena.obstacles) {
    ctx.fillRect(
      px(obstacle.minX),
      pz(obstacle.maxZ),
      (obstacle.maxX - obstacle.minX) * scale,
      (obstacle.maxZ - obstacle.minZ) * scale,
    );
  }
}

export function Minimap(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!canvas || !ctx) {
      return;
    }

    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = SIZE * ratio;
    canvas.height = SIZE * ratio;
    ctx.scale(ratio, ratio);
    let frame = 0;
    let last = 0;

    const loop = (now: number): void => {
      frame = requestAnimationFrame(loop);

      if (now - last < 66) {
        return;
      }

      last = now;
      const store = useGame.getState();

      if (document.hidden || store.menuOpen) {
        return;
      }

      const state = store.network?.state;

      if (state) {
        const me = state.players.get(store.sessionId);
        const focus =
          me && !me.alive && store.spectating.targetId
            ? store.spectating.targetId
            : store.sessionId;
        draw(ctx, state, store.sessionId, focus, now / 1000);
      }
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={styles.minimap} data-testid="minimap">
      <canvas ref={canvasRef} style={MAP_STYLE} />
    </div>
  );
}
