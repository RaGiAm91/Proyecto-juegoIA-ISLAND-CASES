import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/capsuleBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/discBuilder";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";
import "@babylonjs/core/Meshes/Builders/torusBuilder";

import type { AvatarFactory } from "./AvatarLibrary";

export interface CharacterState {
  alive: boolean;
  downed: boolean;
  carrying: boolean;
  safe: boolean;
}

export interface CharacterView {
  root: TransformNode;
  body: TransformNode;
  setState: (state: CharacterState) => void;
  setMoving: (speed: number, airborne: boolean, dt: number) => void;
  setVisible: (visible: boolean) => void;
  setTeamColor: (color: string) => void;
  setNumber: (value: number | null) => void;
  setGround: (height: number) => void;
  setIdentity: (teamColor: string, partner: boolean) => void;
  setLabel: (opacity: number) => void;
  dispose: () => void;
}

export interface CharacterOptions {
  name: string;
  teamColor: string;
  isLocal: boolean;
  bot: boolean;
  partner: boolean;
  avatar?: AvatarFactory | null;
}

interface Nameplate {
  plane: Mesh;
  material: StandardMaterial;
  redraw: (teamColor: string, partner: boolean) => void;
}

function createNameplate(scene: Scene, options: CharacterOptions): Nameplate {
  const id = `${options.name}-${Math.random().toString(36).slice(2, 7)}`;
  const texture = new DynamicTexture(`nameplate-${id}`, { width: 512, height: 160 }, scene, true);
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  const label = options.name.length > 18 ? `${options.name.slice(0, 17)}…` : options.name;

  const redraw = (teamColor: string, partner: boolean): void => {
    context.clearRect(0, 0, 512, 160);
    context.font = "600 46px 'Josefin Sans', 'Segoe UI', sans-serif";
    const width = Math.min(500, context.measureText(label).width + (options.bot ? 120 : 64));
    const left = 256 - width / 2;

    context.fillStyle = "rgba(8, 8, 10, 0.72)";
    context.beginPath();
    context.roundRect(left, 46, width, 68, 34);
    context.fill();
    context.fillStyle = teamColor;
    context.fillRect(left + 24, 70, 12, 20);
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillStyle = partner ? "#F3D98B" : "#F4EBDD";
    context.fillText(label, left + 50, 83);

    if (options.bot) {
      context.font = "700 26px 'Josefin Sans', 'Segoe UI', sans-serif";
      context.fillStyle = "rgba(201, 164, 92, 0.95)";
      context.fillText("IA", left + width - 58, 84);
    }

    if (partner) {
      context.font = "700 26px 'Josefin Sans', 'Segoe UI', sans-serif";
      context.textAlign = "center";
      context.fillStyle = teamColor;
      context.fillText("TU PAREJA", 256, 26);
    }

    texture.update();
  };

  redraw(options.teamColor, options.partner);
  texture.hasAlpha = true;

  const plane = MeshBuilder.CreatePlane(
    `nameplate-plane-${id}`,
    { width: 1.7, height: 0.53 },
    scene,
  );
  const material = new StandardMaterial(`nameplate-material-${id}`, scene);
  material.diffuseTexture = texture;
  material.opacityTexture = texture;
  material.emissiveColor = Color3.White();
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.useAlphaFromDiffuseTexture = true;
  material.disableDepthWrite = true;
  plane.material = material;
  plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  plane.position.y = 2.32;

  return { plane, material, redraw };
}

function proceduralBody(
  scene: Scene,
  id: string,
  color: string,
  parent: TransformNode,
): PBRMaterial {
  const suit = new PBRMaterial(`suit-${id}`, scene);
  suit.albedoColor = Color3.FromHexString("#17151A");
  suit.metallic = 0;
  suit.roughness = 0.6;

  const accent = new PBRMaterial(`accent-${id}`, scene);
  accent.albedoColor = Color3.FromHexString(color);
  accent.metallic = 0.2;
  accent.roughness = 0.45;

  const skin = new PBRMaterial(`skin-${id}`, scene);
  skin.albedoColor = Color3.FromHexString("#C99B72");
  skin.metallic = 0;
  skin.roughness = 0.8;

  const body = MeshBuilder.CreateCapsule(
    `body-${id}`,
    { height: 1.15, radius: 0.3, tessellation: 14 },
    scene,
  );
  body.material = suit;
  body.position.y = 0.82;
  body.parent = parent;

  const sash = MeshBuilder.CreateTorus(
    `sash-${id}`,
    { diameter: 0.62, thickness: 0.07, tessellation: 20 },
    scene,
  );
  sash.material = accent;
  sash.position.y = 1.02;
  sash.parent = parent;

  const head = MeshBuilder.CreateSphere(`head-${id}`, { diameter: 0.42, segments: 14 }, scene);
  head.material = skin;
  head.position.y = 1.6;
  head.parent = parent;

  const mask = MeshBuilder.CreateBox(
    `mask-${id}`,
    { width: 0.34, height: 0.12, depth: 0.06 },
    scene,
  );
  mask.material = accent;
  mask.position.set(0, 1.64, 0.18);
  mask.parent = parent;

  const brim = MeshBuilder.CreateCylinder(
    `brim-${id}`,
    { height: 0.04, diameter: 0.6, tessellation: 18 },
    scene,
  );
  brim.material = suit;
  brim.position.y = 1.82;
  brim.parent = parent;

  const crown = MeshBuilder.CreateCylinder(
    `crown-${id}`,
    { height: 0.24, diameter: 0.38, tessellation: 18 },
    scene,
  );
  crown.material = suit;
  crown.position.y = 1.95;
  crown.parent = parent;

  const band = MeshBuilder.CreateCylinder(
    `band-${id}`,
    { height: 0.06, diameter: 0.39, tessellation: 18 },
    scene,
  );
  band.material = accent;
  band.position.y = 1.86;
  band.parent = parent;

  for (const side of [-1, 1]) {
    const leg = MeshBuilder.CreateCapsule(
      `leg-${id}-${side}`,
      { height: 0.55, radius: 0.1, tessellation: 8 },
      scene,
    );
    leg.material = suit;
    leg.position.set(side * 0.13, 0.27, 0);
    leg.parent = parent;
  }

  return accent;
}

export function createCharacter(scene: Scene, options: CharacterOptions): CharacterView {
  const id = `${options.name}-${Math.random().toString(36).slice(2, 7)}`;
  const root = new TransformNode(`character-${id}`, scene);
  const body = new TransformNode(`character-body-${id}`, scene);
  body.parent = root;

  const avatar = options.avatar?.(body, options.teamColor) ?? null;
  const accent = avatar ? null : proceduralBody(scene, id, options.teamColor, body);

  const shadow = MeshBuilder.CreateDisc(`shadow-${id}`, { radius: 0.42, tessellation: 24 }, scene);
  const shadowMaterial = new StandardMaterial(`shadow-material-${id}`, scene);
  shadowMaterial.diffuseColor = Color3.Black();
  shadowMaterial.emissiveColor = Color3.Black();
  shadowMaterial.alpha = 0.38;
  shadowMaterial.disableLighting = true;
  shadowMaterial.backFaceCulling = false;
  shadow.material = shadowMaterial;
  shadow.rotation.x = Math.PI / 2;
  shadow.position.y = 0.06;
  shadow.isPickable = false;
  shadow.parent = root;

  const ring = MeshBuilder.CreateTorus(
    `team-ring-${id}`,
    { diameter: 1.05, thickness: options.isLocal ? 0.06 : 0.035, tessellation: 36 },
    scene,
  );
  const ringMaterial = new StandardMaterial(`team-ring-material-${id}`, scene);
  ringMaterial.emissiveColor = Color3.FromHexString(
    options.isLocal ? "#F3D98B" : options.teamColor,
  );
  ringMaterial.diffuseColor = Color3.Black();
  ringMaterial.disableLighting = true;
  ringMaterial.alpha = options.isLocal ? 0.95 : 0.7;
  ring.material = ringMaterial;
  ring.position.y = 0.07;
  ring.isPickable = false;
  ring.parent = root;

  const card = MeshBuilder.CreatePlane(`black-card-${id}`, { width: 0.5, height: 0.72 }, scene);
  const cardMaterial = new StandardMaterial(`black-card-material-${id}`, scene);
  cardMaterial.diffuseColor = Color3.FromHexString("#0A0A0C");
  cardMaterial.emissiveColor = Color3.FromHexString("#E0663F");
  cardMaterial.backFaceCulling = false;
  card.material = cardMaterial;
  card.billboardMode = Mesh.BILLBOARDMODE_Y;
  card.position.y = 2.95;
  card.isPickable = false;
  card.parent = root;
  card.setEnabled(false);

  const plate = createNameplate(scene, options);
  const nameplate = plate.plane;
  nameplate.parent = root;
  let labelOpacity = options.isLocal ? 0 : 1;
  let currentColor = options.teamColor;

  let current: CharacterState = { alive: true, downed: false, carrying: false, safe: false };
  let phase = Math.random() * 10;
  let visible = true;

  const apply = (): void => {
    const lying = current.downed || !current.alive;

    if (!avatar) {
      body.rotation.z = lying ? -Math.PI / 2 : 0;
      body.position.y = lying ? 0.3 : 0;
    }

    ring.setEnabled(visible && current.alive);
    shadow.setEnabled(visible && current.alive);
    card.setEnabled(visible && current.carrying && current.alive);
    nameplate.setEnabled(visible && current.alive && labelOpacity > 0.02);
    ringMaterial.emissiveColor = current.downed
      ? Color3.FromHexString("#D8485A")
      : current.safe
        ? Color3.FromHexString("#7CF0B1")
        : Color3.FromHexString(options.isLocal ? "#F3D98B" : currentColor);
  };

  return {
    root,
    body,
    setState: (state) => {
      if (
        state.alive === current.alive &&
        state.downed === current.downed &&
        state.carrying === current.carrying &&
        state.safe === current.safe
      ) {
        return;
      }

      current = { ...state };
      apply();
    },
    setMoving: (speed, airborne, dt) => {
      phase += dt * (4 + speed * 2.2);

      if (avatar) {
        avatar.animate(speed, airborne, current.downed || !current.alive, dt);
        return;
      }

      if (current.downed || !current.alive) {
        return;
      }

      const bob = speed > 0.2 && !airborne ? Math.abs(Math.sin(phase)) * 0.06 : 0;
      body.position.y = bob;
      body.rotation.x = Math.min(0.18, speed * 0.04);
    },
    setVisible: (next) => {
      visible = next;
      root.setEnabled(next);
      apply();
    },
    setTeamColor: (color) => {
      if (accent) {
        accent.albedoColor = Color3.FromHexString(color);
      }

      avatar?.setColor(color);
    },
    setGround: (height) => {
      if (avatar) {
        body.position.y = height;
      }

      shadow.position.y = 0.06 + height;
      ring.position.y = 0.07 + height;
    },
    setNumber: (value) => {
      avatar?.setNumber(value);
    },
    setIdentity: (teamColor, partner) => {
      currentColor = teamColor;
      plate.redraw(teamColor, partner);
      apply();
    },
    setLabel: (opacity) => {
      const next = options.isLocal ? 0 : Math.max(0, Math.min(1, opacity));

      if (Math.abs(next - labelOpacity) < 0.01) {
        return;
      }

      labelOpacity = next;
      plate.material.alpha = next;
      apply();
    },
    dispose: () => {
      avatar?.dispose();
      root.dispose(false, true);
    },
  };
}
