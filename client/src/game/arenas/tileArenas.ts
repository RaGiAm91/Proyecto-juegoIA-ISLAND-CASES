import {
  ARENAS,
  decodeSuitTile,
  GAME_INFO,
  SUIT_ORDER,
  SUIT_SYMBOLS,
  TILE_STATE,
  tileCenter,
  tileLayout,
} from "@island-cases/shared";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

import { sfx } from "../audio/Sfx";
import {
  abyss,
  cardBanner,
  chandelier,
  glow,
  PALETTE,
  pbr,
  roomShell,
  type ArenaFrame,
  type ArenaInstance,
} from "./common";

const WARNING_COLOR = Color3.FromHexString("#E0283C");

interface TileMesh {
  mesh: Mesh;
  baseX: number;
  baseY: number;
  fall: number;
  spin: number;
}

function updateFall(tile: TileMesh, gone: boolean, dt: number): void {
  if (!gone) {
    if (tile.fall !== 0) {
      tile.fall = 0;
      tile.mesh.position.y = tile.baseY;
      tile.mesh.rotation.set(0, 0, 0);
      tile.mesh.setEnabled(true);
    }
    return;
  }

  if (tile.fall > 2.2) {
    tile.mesh.setEnabled(false);
    return;
  }

  tile.fall += dt;
  tile.mesh.position.y = tile.baseY - 12 * tile.fall * tile.fall;
  tile.mesh.rotation.x += tile.spin * dt;
  tile.mesh.rotation.z += tile.spin * 0.6 * dt;
}

export function buildLastTileArena(scene: Scene): ArenaInstance {
  const arena = ARENAS["last-tile"];
  const info = GAME_INFO["last-tile"];
  const root = new TransformNode("arena-last-tile", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const half = arena.area.maxX - arena.centerX;

  roomShell(scene, "last-tile", root, half + 6, half + 6, info.accent, {
    floor: false,
    height: 12,
  });
  abyss(scene, "last-tile", root, half * 2 + 12, "#5B1220");
  chandelier(scene, "last-tile-main", root, { x: 0, y: 9, z: 0 }, "#FFC27A", 60, 40);
  cardBanner(scene, "last-tile", root, info, { x: 0, y: 6, z: half + 5.6 }, 0, 1.1);

  const layout = tileLayout("last-tile");
  const ivory = pbr(scene, "last-tile-ivory", "#D9CFBF", 0.25, 0.05);
  const onyx = pbr(scene, "last-tile-onyx", "#141216", 0.22, 0.1);
  const warning = glow(scene, "last-tile-warning", "#E0283C", 1);
  const edge = pbr(scene, "last-tile-edge", PALETTE.gold, 0.3, 0.9);
  const tiles: TileMesh[] = [];

  for (let index = 0; index < layout.cols * layout.rows; index += 1) {
    const center = tileCenter(layout, index);
    const mesh = MeshBuilder.CreateBox(
      `last-tile-${index}`,
      { width: layout.size, height: 0.5, depth: layout.size },
      scene,
    );
    const col = index % layout.cols;
    const row = Math.floor(index / layout.cols);
    mesh.material = (col + row) % 2 === 0 ? ivory : onyx;
    mesh.position.set(center.x - arena.centerX, -0.25, center.z - arena.centerZ);
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.receiveShadows = true;

    const rim = MeshBuilder.CreateBox(
      `last-tile-rim-${index}`,
      { width: layout.size + 0.04, height: 0.08, depth: layout.size + 0.04 },
      scene,
    );
    rim.material = edge;
    rim.parent = mesh;
    rim.position.y = -0.22;
    rim.isPickable = false;

    tiles.push({
      mesh,
      baseX: mesh.position.x,
      baseY: -0.25,
      fall: 0,
      spin: (Math.random() - 0.5) * 3,
    });
  }

  const materials = tiles.map((tile) => tile.mesh.material);
  const previous: number[] = [];
  let soundCooldown = 0;

  return {
    root,
    update(frame: ArenaFrame): void {
      const states = frame.state.gameId === "last-tile" ? frame.state.game.tiles : [];
      soundCooldown = Math.max(0, soundCooldown - frame.dt);
      let cracked = false;
      let fell = false;

      states.forEach((state, index) => {
        const before = previous[index];

        if (before !== undefined && before !== state) {
          cracked ||= state === TILE_STATE.WARNING;
          fell ||= state === TILE_STATE.GONE;
        }

        previous[index] = state;
      });

      if (frame.active && soundCooldown === 0 && (cracked || fell)) {
        soundCooldown = 0.15;

        if (cracked) {
          sfx.tileCrack();
        } else {
          sfx.whoosh(0.35, 0.05);
        }
      }

      const pulse = 0.55 + Math.abs(Math.sin(frame.time * 9)) * 0.9;
      WARNING_COLOR.scaleToRef(pulse, warning.emissiveColor);

      tiles.forEach((tile, index) => {
        const state = states[index] ?? TILE_STATE.SOLID;
        tile.mesh.material = state === TILE_STATE.WARNING ? warning : (materials[index] ?? ivory);
        tile.mesh.position.x =
          tile.baseX +
          (state === TILE_STATE.WARNING ? Math.sin(frame.time * 60 + index) * 0.04 : 0);
        updateFall(tile, state === TILE_STATE.GONE, frame.dt);
      });
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}

function suitTexture(scene: Scene, suit: number | null): DynamicTexture {
  const texture = new DynamicTexture(
    `suit-texture-${suit ?? "hidden"}`,
    { width: 256, height: 256 },
    scene,
    true,
  );
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  const name = suit === null ? null : SUIT_ORDER[suit];
  const red = name === "hearts" || name === "diamonds";

  context.fillStyle = suit === null ? "#1B1720" : "#EFE5D2";
  context.fillRect(0, 0, 256, 256);
  context.strokeStyle = "#C9A45C";
  context.lineWidth = 10;
  context.strokeRect(10, 10, 236, 236);

  if (name) {
    context.fillStyle = red ? "#B0182C" : "#121015";
    context.font = "180px Georgia, serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(SUIT_SYMBOLS[name], 128, 140);
  } else {
    context.fillStyle = "rgba(201, 164, 92, 0.35)";
    context.font = "120px Georgia, serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("?", 128, 136);
  }

  texture.update();
  return texture;
}

export function buildSuitMemoryArena(scene: Scene): ArenaInstance {
  const arena = ARENAS["suit-memory"];
  const info = GAME_INFO["suit-memory"];
  const root = new TransformNode("arena-suit-memory", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const half = arena.area.maxX - arena.centerX;

  roomShell(scene, "suit-memory", root, half + 5, half + 5, info.accent, {
    floor: false,
    height: 11,
  });
  abyss(scene, "suit-memory", root, half * 2 + 10, "#102A5C");
  chandelier(scene, "suit-memory-main", root, { x: 0, y: 8.5, z: 0 }, "#BFD4FF", 45, 34);
  cardBanner(scene, "suit-memory", root, info, { x: 0, y: 5.6, z: half + 4.6 }, 0, 1);

  const layout = tileLayout("suit-memory");
  const faceMaterials = [0, 1, 2, 3].map((suit) => {
    const material = new StandardMaterial(`suit-face-${suit}`, scene);
    material.diffuseTexture = suitTexture(scene, suit);
    material.emissiveColor = new Color3(0.55, 0.55, 0.55);
    material.specularColor = Color3.Black();
    return material;
  });
  const hidden = new StandardMaterial("suit-face-hidden", scene);
  hidden.diffuseTexture = suitTexture(scene, null);
  hidden.emissiveColor = new Color3(0.3, 0.28, 0.32);
  hidden.specularColor = Color3.Black();
  const side = pbr(scene, "suit-tile-side", PALETTE.gold, 0.3, 0.85);
  const tiles: Array<TileMesh & { face: Mesh }> = [];

  for (let index = 0; index < layout.cols * layout.rows; index += 1) {
    const center = tileCenter(layout, index);
    const mesh = MeshBuilder.CreateBox(
      `suit-tile-${index}`,
      { width: layout.size, height: 0.5, depth: layout.size },
      scene,
    );
    mesh.material = side;
    mesh.position.set(center.x - arena.centerX, -0.25, center.z - arena.centerZ);
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.receiveShadows = true;

    const face = MeshBuilder.CreatePlane(
      `suit-tile-face-${index}`,
      { size: layout.size - 0.1 },
      scene,
    );
    face.rotation.x = Math.PI / 2;
    face.position.y = 0.26;
    face.parent = mesh;
    face.material = hidden;
    face.isPickable = false;
    tiles.push({
      mesh,
      face,
      baseX: mesh.position.x,
      baseY: -0.25,
      fall: 0,
      spin: (Math.random() - 0.5) * 2,
    });
  }

  const cueCard = MeshBuilder.CreatePlane("suit-cue-card", { width: 3, height: 3 }, scene);
  cueCard.billboardMode = Mesh.BILLBOARDMODE_Y;
  cueCard.position.set(0, 6.4, 0);
  cueCard.parent = root;
  cueCard.isPickable = false;
  cueCard.setEnabled(false);

  return {
    root,
    update(frame: ArenaFrame): void {
      const active = frame.state.gameId === "suit-memory";
      const values = active ? frame.state.game.tiles : [];
      const cueIndex = SUIT_ORDER.indexOf(frame.state.game.cue as (typeof SUIT_ORDER)[number]);

      tiles.forEach((tile, index) => {
        const decoded = decodeSuitTile(values[index] ?? 0);
        tile.face.material =
          active && decoded.revealed ? (faceMaterials[decoded.suit] ?? hidden) : hidden;
        updateFall(tile, active && decoded.gone, frame.dt);
      });

      if (active && cueIndex >= 0) {
        cueCard.material = faceMaterials[cueIndex] ?? hidden;
        cueCard.setEnabled(true);
        cueCard.position.y = 6.4 + Math.sin(frame.time * 2) * 0.25;
      } else {
        cueCard.setEnabled(false);
      }
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}
