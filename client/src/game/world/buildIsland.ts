import { ISLAND_RADIUS, ISLAND_SPAWN_CENTER } from "@island-cases/shared";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";

function makeMaterial(scene: Scene, name: string, color: string, roughness: number): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(color);
  material.metallic = 0;
  material.roughness = roughness;

  return material;
}

export function buildIsland(scene: Scene): void {
  const plaza = MeshBuilder.CreateCylinder(
    "island-plaza",
    { diameter: 13, height: 0.05, tessellation: 40 },
    scene,
  );
  plaza.position.set(ISLAND_SPAWN_CENTER.x, 0.025, ISLAND_SPAWN_CENTER.z);
  plaza.material = makeMaterial(scene, "plaza-material", "#6B5B45", 0.97);
  plaza.isPickable = false;

  const steps = MeshBuilder.CreateBox(
    "island-steps",
    { width: 4.4, height: 0.12, depth: 1.2 },
    scene,
  );
  steps.position.set(-7, 0.06, -10.7);
  steps.material = makeMaterial(scene, "steps-material", "#4A4A46", 0.96);
  steps.isPickable = false;

  const dock = MeshBuilder.CreateBox("island-dock", { width: 3, height: 0.2, depth: 14 }, scene);
  dock.position.set(-6, 0.02, -ISLAND_RADIUS - 5);
  dock.material = makeMaterial(scene, "dock-material", "#4B3828", 0.9);
  dock.isPickable = false;
}
