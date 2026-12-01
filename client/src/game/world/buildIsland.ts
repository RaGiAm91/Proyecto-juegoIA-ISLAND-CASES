import { ISLAND_RADIUS } from "@island-cases/shared";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { PropSpec } from "./props";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/instancedMesh";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/discBuilder";
import "@babylonjs/core/Meshes/Builders/groundBuilder";

function makeMaterial(
  scene: Scene,
  name: string,
  color: string,
  roughness: number,
  texture?: { url: string; scale: number },
): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(color);
  material.metallic = 0;
  material.roughness = roughness;

  if (texture) {
    const albedo = new Texture(texture.url, scene);
    albedo.uScale = texture.scale;
    albedo.vScale = texture.scale;
    material.albedoTexture = albedo;
    material.albedoColor = Color3.White();
  }

  return material;
}

export function buildTrees(scene: Scene, specs: readonly PropSpec[]): void {
  const trunkMaterial = makeMaterial(scene, "trunk-material", "#3B2A20", 0.95);
  const leafMaterial = makeMaterial(scene, "leaf-material", "#1F3A2E", 0.95);
  const trunk = MeshBuilder.CreateCylinder(
    "tree-trunk",
    { diameterTop: 0.25, diameterBottom: 0.4, height: 2.2, tessellation: 7 },
    scene,
  );
  trunk.material = trunkMaterial;
  trunk.isVisible = false;
  const crown = MeshBuilder.CreateCylinder(
    "tree-crown",
    { diameterTop: 0, diameterBottom: 3.4, height: 6, tessellation: 8 },
    scene,
  );
  crown.material = leafMaterial;
  crown.isVisible = false;

  specs.forEach((spec, index) => {
    const [x, , z] = spec.position;
    const scale = spec.scale ?? 1;
    const trunkInstance = trunk.createInstance(`tree-trunk-${index}`);
    trunkInstance.position.set(x, 1.1 * scale, z);
    trunkInstance.scaling.setAll(scale);
    const crownInstance = crown.createInstance(`tree-crown-${index}`);
    crownInstance.position.set(x, (2.2 + 3) * scale, z);
    crownInstance.scaling.setAll(scale);
    trunkInstance.isPickable = false;
    crownInstance.isPickable = false;
  });
}

export function buildIsland(scene: Scene): void {
  for (const name of ["front-door-left", "front-door-right", "front-door-knocker"]) {
    scene.getMeshByName(name)?.dispose();
  }

  scene.clearColor.set(0.05, 0.07, 0.11, 1);
  scene.fogDensity = 0.011;
  scene.fogColor = Color3.FromHexString("#1B2433");

  const sea = MeshBuilder.CreateGround("sea", { width: 600, height: 600 }, scene);
  sea.position.y = -0.7;
  const seaMaterial = makeMaterial(scene, "sea-material", "#17394A", 0.18);
  seaMaterial.metallic = 0.1;
  sea.material = seaMaterial;
  sea.isPickable = false;

  const shore = MeshBuilder.CreateDisc(
    "island-shore",
    { radius: ISLAND_RADIUS + 3, tessellation: 72 },
    scene,
  );
  shore.rotation.x = Math.PI / 2;
  shore.position.y = -0.03;
  shore.material = makeMaterial(scene, "sand-material", "#FFFFFF", 0.95, {
    url: "/textures/aerial_beach_01_diff_1k.jpg",
    scale: 14,
  });
  shore.isPickable = false;

  const grass = MeshBuilder.CreateDisc(
    "island-grass",
    { radius: ISLAND_RADIUS - 5, tessellation: 72 },
    scene,
  );
  grass.rotation.x = Math.PI / 2;
  grass.position.y = -0.015;
  grass.material = makeMaterial(scene, "grass-material", "#FFFFFF", 0.97, {
    url: "/textures/forest_ground_04_diff_1k.jpg",
    scale: 12,
  });
  grass.isPickable = false;

  const pathMaterial = makeMaterial(scene, "path-material", "#6B5B45", 0.97);
  const path = MeshBuilder.CreateBox("island-path", { width: 2.6, height: 0.04, depth: 14 }, scene);
  path.position.set(-7, 0.02, -17);
  path.material = pathMaterial;
  path.isPickable = false;

  const plaza = MeshBuilder.CreateCylinder(
    "island-plaza",
    { diameter: 13, height: 0.05, tessellation: 40 },
    scene,
  );
  plaza.position.set(-7, 0.025, -24);
  plaza.material = pathMaterial;
  plaza.isPickable = false;

  const steps = MeshBuilder.CreateBox(
    "island-steps",
    { width: 4.4, height: 0.12, depth: 1.2 },
    scene,
  );
  steps.position.set(-7, 0.06, -10.7);
  steps.material = makeMaterial(scene, "steps-material", "#4A4A46", 0.96);

  const dockMaterial = makeMaterial(scene, "dock-material", "#4B3828", 0.9);
  const dock = MeshBuilder.CreateBox("island-dock", { width: 3, height: 0.2, depth: 14 }, scene);
  dock.position.set(-7, 0.02, -ISLAND_RADIUS - 3);
  dock.material = dockMaterial;
  dock.isPickable = false;

  const roof = MeshBuilder.CreateCylinder(
    "roof-main",
    { diameterTop: 0, diameterBottom: 30, height: 4.2, tessellation: 4 },
    scene,
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 6.67 + 2.1;
  roof.material = makeMaterial(scene, "roof-material", "#262A33", 0.85);
  roof.metadata = { occluder: true };
  roof.isPickable = false;

  const chimney = MeshBuilder.CreateBox(
    "roof-chimney",
    { width: 1.2, height: 3, depth: 1.2 },
    scene,
  );
  chimney.position.set(-6.4, 9.5, 8.4);
  chimney.material = makeMaterial(scene, "chimney-material", "#3A3632", 0.95);
  chimney.metadata = { occluder: true };
  chimney.isPickable = false;
}
