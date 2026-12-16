import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";

const SKY_RADIUS = 260;
const MOON_DIRECTION = new Vector3(-0.42, 0.36, 1).normalize();

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function unlit(scene: Scene, name: string, texture: DynamicTexture): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.emissiveTexture = texture;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.fogEnabled = false;
  return material;
}

const SKY_STOPS = ["#04060D", "#0A1020", "#1A2440", "#27314C", "#07080C", "#030304"] as const;
const SKY_OFFSETS = [0, 0.3, 0.45, 0.5, 0.55, 1] as const;

export function createSkyTexture(
  scene: Scene,
  name: string,
  stops: readonly string[],
): DynamicTexture {
  const width = 2048;
  const height = 1024;
  const texture = new DynamicTexture(name, { width, height }, scene, true);
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.translate(0, height);
  ctx.scale(1, -1);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  SKY_OFFSETS.forEach((offset, index) => gradient.addColorStop(offset, stops[index]!));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const random = seeded(1954);

  for (let index = 0; index < 1400; index += 1) {
    const x = random() * width;
    const y = Math.pow(random(), 1.4) * height * 0.47;
    const size = random() < 0.06 ? 1.6 : random() < 0.3 ? 1 : 0.6;
    const alpha = 0.25 + random() * 0.75 * (1 - y / (height * 0.5));
    ctx.fillStyle = `rgba(${200 + random() * 55},${210 + random() * 45},255,${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  texture.update();
  return texture;
}

function moonTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const texture = new DynamicTexture("moon-texture", { width: size, height: size }, scene, true);
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);
  const halo = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  halo.addColorStop(0, "rgba(190,210,240,0.55)");
  halo.addColorStop(0.3, "rgba(150,175,220,0.16)");
  halo.addColorStop(1, "rgba(120,150,210,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);
  const disc = ctx.createRadialGradient(118, 118, 4, 128, 128, 34);
  disc.addColorStop(0, "#F4F1E6");
  disc.addColorStop(1, "#C9CCD2");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(128, 128, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(120,125,140,0.35)";

  for (const [x, y, r] of [
    [118, 120, 7],
    [138, 134, 5],
    [124, 142, 4],
    [140, 114, 3],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export function buildSky(scene: Scene): Mesh[] {
  const dome = MeshBuilder.CreateSphere(
    "sky-dome",
    { diameter: SKY_RADIUS * 2, segments: 24, sideOrientation: Mesh.BACKSIDE },
    scene,
  );
  dome.material = unlit(scene, "sky-material", createSkyTexture(scene, "sky-texture", SKY_STOPS));
  dome.infiniteDistance = true;
  dome.isPickable = false;
  dome.applyFog = false;

  const moon = MeshBuilder.CreatePlane("sky-moon", { size: 70 }, scene);
  const moonMaterial = unlit(scene, "sky-moon-material", moonTexture(scene));
  moonMaterial.opacityTexture = moonMaterial.emissiveTexture;
  moonMaterial.disableDepthWrite = true;
  moon.material = moonMaterial;
  moon.position.copyFrom(MOON_DIRECTION.scale(SKY_RADIUS * 0.9));
  moon.billboardMode = Mesh.BILLBOARDMODE_ALL;
  moon.infiniteDistance = true;
  moon.isPickable = false;
  moon.applyFog = false;

  return [dome, moon];
}
