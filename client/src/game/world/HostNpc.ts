import { HOST_POSITION } from "@island-cases/shared";
import { SpotLight } from "@babylonjs/core/Lights/spotLight";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/capsuleBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";

export interface HostNpc {
  update(dt: number, speaking: boolean, lookAt: { x: number; z: number } | null): void;
  setEnabled(enabled: boolean): void;
  dispose(): void;
}

function material(
  scene: Scene,
  name: string,
  color: string,
  roughness: number,
  metallic = 0,
): PBRMaterial {
  const result = new PBRMaterial(name, scene);
  result.albedoColor = Color3.FromHexString(color);
  result.roughness = roughness;
  result.metallic = metallic;
  return result;
}

export function createHostNpc(scene: Scene): HostNpc {
  const root = new TransformNode("host-npc", scene);
  root.position.set(HOST_POSITION.x, 0, HOST_POSITION.z);
  root.rotation.y = Math.PI;
  const coat = material(scene, "host-coat", "#0E0C10", 0.5);
  const silk = material(scene, "host-silk", "#5A0F1C", 0.35);
  const gold = material(scene, "host-gold", "#C9A45C", 0.25, 0.95);
  const maskMaterial = material(scene, "host-mask", "#F1E8D6", 0.25);

  const body = MeshBuilder.CreateCapsule(
    "host-body",
    { height: 1.75, radius: 0.36, tessellation: 16 },
    scene,
  );
  body.material = coat;
  body.position.y = 1.05;
  body.parent = root;

  const tails = MeshBuilder.CreateCylinder(
    "host-tails",
    { diameterTop: 0.7, diameterBottom: 1, height: 0.9, tessellation: 16 },
    scene,
  );
  tails.material = coat;
  tails.position.y = 0.55;
  tails.parent = root;

  const vest = MeshBuilder.CreateCylinder(
    "host-vest",
    { diameter: 0.6, height: 0.7, tessellation: 16 },
    scene,
  );
  vest.material = silk;
  vest.position.set(0, 1.35, 0.06);
  vest.scaling.z = 0.6;
  vest.parent = root;

  const head = new TransformNode("host-head", scene);
  head.parent = root;
  head.position.y = 2.1;

  const skull = MeshBuilder.CreateSphere("host-skull", { diameter: 0.46, segments: 16 }, scene);
  skull.material = coat;
  skull.parent = head;

  const mask = MeshBuilder.CreateSphere(
    "host-mask",
    { diameterX: 0.4, diameterY: 0.5, diameterZ: 0.2, segments: 16 },
    scene,
  );
  mask.material = maskMaterial;
  mask.position.z = 0.16;
  mask.parent = head;

  const eyeMaterial = new StandardMaterial("host-eyes", scene);
  eyeMaterial.emissiveColor = Color3.FromHexString("#FF2B3A");
  eyeMaterial.disableLighting = true;

  for (const side of [-1, 1]) {
    const eye = MeshBuilder.CreateSphere(
      `host-eye-${side}`,
      { diameter: 0.07, segments: 8 },
      scene,
    );
    eye.material = eyeMaterial;
    eye.position.set(side * 0.09, 0.05, 0.26);
    eye.parent = head;
  }

  const brim = MeshBuilder.CreateCylinder(
    "host-brim",
    { diameter: 0.72, height: 0.04, tessellation: 24 },
    scene,
  );
  brim.material = coat;
  brim.position.y = 0.22;
  brim.parent = head;

  const hat = MeshBuilder.CreateCylinder(
    "host-hat",
    { diameter: 0.44, height: 0.58, tessellation: 24 },
    scene,
  );
  hat.material = coat;
  hat.position.y = 0.52;
  hat.parent = head;

  const ribbon = MeshBuilder.CreateCylinder(
    "host-ribbon",
    { diameter: 0.45, height: 0.08, tessellation: 24 },
    scene,
  );
  ribbon.material = silk;
  ribbon.position.y = 0.28;
  ribbon.parent = head;

  const cane = MeshBuilder.CreateCylinder(
    "host-cane",
    { diameter: 0.05, height: 1.1, tessellation: 8 },
    scene,
  );
  cane.material = coat;
  cane.position.set(0.48, 0.55, 0.2);
  cane.parent = root;

  const knob = MeshBuilder.CreateSphere("host-cane-knob", { diameter: 0.12, segments: 8 }, scene);
  knob.material = gold;
  knob.position.set(0.48, 1.12, 0.2);
  knob.parent = root;

  const spot = new SpotLight(
    "host-spot",
    new Vector3(HOST_POSITION.x, 5.8, HOST_POSITION.z - 2.2),
    new Vector3(0, -1, 0.42).normalize(),
    Math.PI / 5,
    6,
    scene,
  );
  spot.diffuse = Color3.FromHexString("#FFD9A0");
  spot.intensity = 60;
  spot.range = 10;

  for (const mesh of root.getChildMeshes()) {
    mesh.isPickable = false;
  }

  let time = 0;

  return {
    update(dt, speaking, lookAt) {
      time += dt;
      root.position.y = Math.sin(time * 1.3) * 0.02;
      body.scaling.y = 1 + Math.sin(time * 1.6) * 0.01;
      eyeMaterial.emissiveColor = Color3.FromHexString("#FF2B3A").scale(
        speaking ? 0.7 + Math.abs(Math.sin(time * 9)) * 0.8 : 0.6,
      );

      if (lookAt) {
        const desired =
          Math.atan2(lookAt.x - root.position.x, lookAt.z - root.position.z) - root.rotation.y;
        const clamped = Math.max(
          -0.7,
          Math.min(0.7, Math.atan2(Math.sin(desired), Math.cos(desired))),
        );
        head.rotation.y += (clamped - head.rotation.y) * Math.min(1, dt * 3);
      }
    },
    setEnabled(enabled) {
      root.setEnabled(enabled);
      spot.setEnabled(enabled);
    },
    dispose() {
      spot.dispose();
      root.dispose(false, true);
    },
  };
}
