import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { GameInfo, MatchStateView } from "@island-cases/shared";
import { SUIT_SYMBOLS } from "@island-cases/shared";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/discBuilder";
import "@babylonjs/core/Meshes/Builders/groundBuilder";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";
import "@babylonjs/core/Meshes/Builders/torusBuilder";

export interface ArenaFrame {
  dt: number;
  time: number;
  state: MatchStateView;
  localId: string;
  active: boolean;
}

export interface ArenaInstance {
  root: TransformNode;
  update(frame: ArenaFrame): void;
  dispose(): void;
}

export const PALETTE = {
  ink: "#0B0A0D",
  ebony: "#16121A",
  wood: "#2A1D16",
  gold: "#C9A45C",
  brightGold: "#F3D98B",
  ivory: "#E9DFC9",
  crimson: "#8E1B2A",
  velvet: "#3A0F1A",
} as const;

export function pbr(
  scene: Scene,
  name: string,
  color: string,
  roughness = 0.6,
  metallic = 0,
): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(color);
  material.roughness = roughness;
  material.metallic = metallic;
  return material;
}

export function artMaterial(
  scene: Scene,
  name: string,
  texture: BaseTexture,
  level = 0.8,
): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  texture.level = level;
  material.emissiveTexture = texture;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  return material;
}

export function glow(scene: Scene, name: string, color: string, intensity = 1): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.emissiveColor = Color3.FromHexString(color).scale(intensity);
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  return material;
}

export function box(
  scene: Scene,
  name: string,
  parent: TransformNode,
  material: StandardMaterial | PBRMaterial,
  size: { w: number; h: number; d: number },
  position: { x: number; y: number; z: number },
): Mesh {
  const mesh = MeshBuilder.CreateBox(name, { width: size.w, height: size.h, depth: size.d }, scene);
  mesh.material = material;
  mesh.position.set(position.x, position.y, position.z);
  mesh.parent = parent;
  mesh.isPickable = false;
  return mesh;
}

export function roomShell(
  scene: Scene,
  id: string,
  parent: TransformNode,
  halfX: number,
  halfZ: number,
  accent: string,
  options: { floor?: boolean; height?: number } = {},
): void {
  const height = options.height ?? 9;
  const wallpaper = pbr(scene, `${id}-wallpaper`, accent, 0.85);
  wallpaper.albedoColor = Color3.FromHexString(accent).scale(0.22);
  const panel = pbr(scene, `${id}-panel`, PALETTE.wood, 0.55);
  const trim = pbr(scene, `${id}-trim`, PALETTE.gold, 0.32, 0.85);

  if (options.floor !== false) {
    const floor = MeshBuilder.CreateGround(
      `${id}-floor`,
      { width: halfX * 2, height: halfZ * 2 },
      scene,
    );
    floor.material = pbr(scene, `${id}-floor-material`, "#1A1418", 0.35, 0.1);
    floor.parent = parent;
    floor.position.y = -0.01;
    floor.isPickable = false;
    floor.receiveShadows = true;
  }

  const walls = [
    { w: halfX * 2, d: 0.4, x: 0, z: halfZ },
    { w: halfX * 2, d: 0.4, x: 0, z: -halfZ },
    { w: 0.4, d: halfZ * 2, x: halfX, z: 0 },
    { w: 0.4, d: halfZ * 2, x: -halfX, z: 0 },
  ];

  walls.forEach((wall, index) => {
    box(
      scene,
      `${id}-wall-${index}`,
      parent,
      wallpaper,
      { w: wall.w, h: height, d: wall.d },
      { x: wall.x, y: height / 2 - 0.6, z: wall.z },
    );
    const inset = 0.12;
    const insetX = wall.x === 0 ? 0 : -Math.sign(wall.x) * inset;
    const insetZ = wall.z === 0 ? 0 : -Math.sign(wall.z) * inset;
    box(
      scene,
      `${id}-wainscot-${index}`,
      parent,
      panel,
      { w: wall.w, h: 1.6, d: wall.d },
      { x: wall.x + insetX, y: 0.2, z: wall.z + insetZ },
    );
    box(
      scene,
      `${id}-rail-${index}`,
      parent,
      trim,
      { w: wall.w, h: 0.08, d: wall.d + 0.08 },
      { x: wall.x + insetX, y: 1.02, z: wall.z + insetZ },
    );
    box(
      scene,
      `${id}-cornice-${index}`,
      parent,
      trim,
      { w: wall.w, h: 0.18, d: wall.d + 0.16 },
      { x: wall.x + insetX, y: height - 0.7, z: wall.z + insetZ },
    );
  });

  const pilasterCount = Math.max(2, Math.round(halfX / 4));

  for (let index = 0; index <= pilasterCount; index += 1) {
    const x = -halfX + (index / pilasterCount) * halfX * 2;

    for (const z of [-halfZ + 0.3, halfZ - 0.3]) {
      box(
        scene,
        `${id}-pilaster-${index}-${z}`,
        parent,
        trim,
        { w: 0.35, h: height - 1, d: 0.2 },
        { x, y: (height - 1) / 2 - 0.6, z },
      );
    }
  }
}

export function chandelier(
  scene: Scene,
  id: string,
  parent: TransformNode,
  position: { x: number; y: number; z: number },
  color = "#FFC27A",
  intensity = 30,
  range = 26,
): PointLight {
  const holder = new TransformNode(`${id}-chandelier`, scene);
  holder.parent = parent;
  holder.position.set(position.x, position.y, position.z);
  const gold = pbr(scene, `${id}-chandelier-gold`, PALETTE.gold, 0.3, 0.9);
  const crystal = glow(scene, `${id}-chandelier-crystal`, color, 1.4);

  const ring = MeshBuilder.CreateTorus(
    `${id}-chandelier-ring`,
    { diameter: 2.4, thickness: 0.08, tessellation: 32 },
    scene,
  );
  ring.material = gold;
  ring.parent = holder;

  const stem = MeshBuilder.CreateCylinder(
    `${id}-chandelier-stem`,
    { height: 3, diameter: 0.06 },
    scene,
  );
  stem.material = gold;
  stem.position.y = 1.5;
  stem.parent = holder;

  for (let index = 0; index < 10; index += 1) {
    const angle = (index / 10) * Math.PI * 2;
    const bulb = MeshBuilder.CreateSphere(
      `${id}-chandelier-bulb-${index}`,
      { diameter: 0.18, segments: 6 },
      scene,
    );
    bulb.material = crystal;
    bulb.position.set(Math.cos(angle) * 1.2, 0.15, Math.sin(angle) * 1.2);
    bulb.parent = holder;
  }

  const light = new PointLight(`${id}-chandelier-light`, new Vector3(0, -0.4, 0), scene);
  light.parent = holder;
  light.diffuse = Color3.FromHexString(color);
  light.intensity = intensity;
  light.range = range;
  return light;
}

export function cardTexture(
  scene: Scene,
  name: string,
  info: GameInfo,
  width = 512,
  height = 720,
): DynamicTexture {
  const texture = new DynamicTexture(name, { width, height }, scene, true);
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  const suit = SUIT_SYMBOLS[info.suit];
  const red = info.suit === "hearts" || info.suit === "diamonds";

  context.fillStyle = "#F1E8D6";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#C9A45C";
  context.lineWidth = 14;
  context.strokeRect(22, 22, width - 44, height - 44);
  context.strokeStyle = "rgba(201, 164, 92, 0.45)";
  context.lineWidth = 3;
  context.strokeRect(44, 44, width - 88, height - 88);
  context.fillStyle = red ? "#A31D2E" : "#111014";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 92px Georgia, serif";
  context.fillText(info.rank, 92, 110);
  context.fillText(info.rank, width - 92, height - 110);
  context.font = "80px Georgia, serif";
  context.fillText(suit, 92, 200);
  context.fillText(suit, width - 92, height - 200);
  context.font = "340px Georgia, serif";
  context.fillText(suit, width / 2, height / 2 + 20);
  texture.update();
  return texture;
}

export function cardBanner(
  scene: Scene,
  id: string,
  parent: TransformNode,
  info: GameInfo,
  position: { x: number; y: number; z: number },
  rotationY: number,
  scale = 1,
): Mesh {
  const plane = MeshBuilder.CreatePlane(
    `${id}-banner`,
    { width: 3.2 * scale, height: 4.5 * scale },
    scene,
  );
  const material = new StandardMaterial(`${id}-banner-material`, scene);
  material.diffuseTexture = cardTexture(scene, `${id}-banner-texture`, info);
  material.emissiveColor = new Color3(0.55, 0.52, 0.48);
  material.specularColor = Color3.Black();
  plane.material = material;
  plane.position.set(position.x, position.y, position.z);
  plane.rotation.y = rotationY;
  plane.parent = parent;
  plane.isPickable = false;

  const frame = MeshBuilder.CreatePlane(
    `${id}-banner-frame`,
    { width: 3.6 * scale, height: 4.9 * scale },
    scene,
  );
  frame.material = pbr(scene, `${id}-banner-frame-material`, PALETTE.gold, 0.3, 0.9);
  frame.position.set(
    position.x - Math.sin(rotationY) * 0.03,
    position.y,
    position.z - Math.cos(rotationY) * 0.03,
  );
  frame.rotation.y = rotationY;
  frame.parent = parent;
  frame.isPickable = false;
  return plane;
}

export function abyss(
  scene: Scene,
  id: string,
  parent: TransformNode,
  size: number,
  color: string,
): void {
  const glowMaterial = glow(scene, `${id}-abyss-glow`, color, 0.35);
  glowMaterial.alpha = 0.9;
  const deep = MeshBuilder.CreateGround(`${id}-abyss`, { width: size, height: size }, scene);
  deep.material = glowMaterial;
  deep.position.y = -14;
  deep.parent = parent;
  deep.isPickable = false;

  const fogMaterial = glow(scene, `${id}-abyss-fog`, "#000000", 1);
  fogMaterial.alpha = 0.55;
  const veil = MeshBuilder.CreateGround(`${id}-abyss-veil`, { width: size, height: size }, scene);
  veil.material = fogMaterial;
  veil.position.y = -6;
  veil.parent = parent;
  veil.isPickable = false;
}

export function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}
