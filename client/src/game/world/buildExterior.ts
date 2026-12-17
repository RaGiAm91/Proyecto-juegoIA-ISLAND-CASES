import { FRONT_DOOR_POSITION } from "@island-cases/shared";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { SpotLight } from "@babylonjs/core/Lights/spotLight";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";

export interface Exterior {
  meshes: AbstractMesh[];
  update: (dt: number) => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

interface Face {
  axis: "x" | "z";
  fixed: number;
  from: number;
  to: number;
  outward: 1 | -1;
  gaps?: Array<[number, number]>;
}

const WALL_TOP = 6.4;
const PLINTH = 0.7;
const SKIN = 0.12;
const FACES: Face[] = [
  { axis: "x", fixed: -10.25, from: -22.25, to: 10.25, outward: -1, gaps: [[-9.1, -4.9]] },
  { axis: "x", fixed: 10.25, from: -22.25, to: 22.25, outward: 1 },
  { axis: "z", fixed: -22.25, from: -10.25, to: 10.25, outward: -1 },
  { axis: "z", fixed: 10.25, from: -10.25, to: 0, outward: 1 },
  { axis: "x", fixed: -0.25, from: 10.25, to: 22.25, outward: -1 },
  { axis: "z", fixed: 22.25, from: -0.25, to: 10.25, outward: 1 },
];

function pbr(
  scene: Scene,
  name: string,
  color: string,
  roughness: number,
  metallic = 0,
): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(color);
  material.roughness = roughness;
  material.metallic = metallic;
  return material;
}

function glowMaterial(scene: Scene, name: string, color: string, level: number): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.emissiveColor = Color3.FromHexString(color).scale(level);
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  return material;
}

function signTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture(
    "mansion-sign-texture",
    { width: 1024, height: 256 },
    scene,
    true,
  );
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  ctx.fillStyle = "#0B090D";
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = "#C9A45C";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 968, 200);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 92px 'Josefin Sans', Georgia, serif";
  ctx.shadowColor = "#D6A84A";
  ctx.shadowBlur = 36;
  ctx.fillStyle = "#E6C46A";
  ctx.fillText("BLACKWOOD", 512, 118);
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#FFF0B8";
  ctx.lineWidth = 2;
  ctx.strokeText("BLACKWOOD", 512, 118);
  ctx.fillStyle = "#FFF6D6";
  ctx.fillText("BLACKWOOD", 512, 118);
  ctx.shadowBlur = 0;
  ctx.font = "600 34px 'Josefin Sans', Georgia, serif";
  ctx.fillStyle = "#C9A45C";
  ctx.fillText("♠   ♥   1954   ♦   ♣", 512, 190);
  texture.update();
  return texture;
}

function windowTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture(
    "mansion-window-texture",
    { width: 128, height: 192 },
    scene,
    true,
  );
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  const gradient = ctx.createLinearGradient(0, 0, 0, 192);
  gradient.addColorStop(0, "#FFE3A8");
  gradient.addColorStop(1, "#E08A3A");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 192);
  ctx.fillStyle = "#1A120C";
  ctx.fillRect(60, 0, 8, 192);
  ctx.fillRect(0, 70, 128, 7);
  ctx.fillRect(0, 140, 128, 7);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(10, 90, 40, 46);
  texture.update();
  return texture;
}

function hipRoof(scene: Scene, name: string, width: number, depth: number, height: number): Mesh {
  const roof = MeshBuilder.CreateCylinder(
    name,
    { diameterTop: 0.001, diameterBottom: Math.SQRT2, height: 1, tessellation: 4 },
    scene,
  );
  roof.rotation.y = Math.PI / 4;
  roof.bakeCurrentTransformIntoVertices();
  roof.scaling.set(width, height, depth);
  roof.bakeCurrentTransformIntoVertices();
  return roof;
}

export function buildExterior(scene: Scene): Exterior {
  const meshes: AbstractMesh[] = [];
  const stone = pbr(scene, "facade-stone", "#6E675C", 0.92);
  const plaster = pbr(scene, "facade-plaster", "#3C3A3F", 0.88);
  const trim = pbr(scene, "facade-trim", "#B59156", 0.4, 0.6);
  const slate = pbr(scene, "facade-slate", "#1E2129", 0.62, 0.1);
  const brick = pbr(scene, "facade-brick", "#4A2A22", 0.9);
  const frame = pbr(scene, "facade-window-frame", "#15100D", 0.7);
  const glass = new StandardMaterial("facade-window-glass", scene);
  glass.emissiveTexture = windowTexture(scene);
  glass.diffuseColor = Color3.Black();
  glass.specularColor = Color3.Black();
  glass.disableLighting = true;
  const dark = glowMaterial(scene, "facade-window-dark", "#1A2030", 0.6);

  const add = (mesh: Mesh, material: PBRMaterial | StandardMaterial, occluder = false): Mesh => {
    mesh.material = material;
    mesh.isPickable = occluder;
    mesh.metadata = occluder ? { occluder: true } : null;
    mesh.receiveShadows = true;
    meshes.push(mesh);
    return mesh;
  };

  const boxAt = (
    name: string,
    material: PBRMaterial | StandardMaterial,
    center: Vector3,
    size: Vector3,
    occluder = false,
  ): Mesh => {
    const mesh = MeshBuilder.CreateBox(
      name,
      { width: size.x, height: size.y, depth: size.z },
      scene,
    );
    mesh.position.copyFrom(center);
    return add(mesh, material, occluder);
  };

  let windowIndex = 0;

  FACES.forEach((face, faceIndex) => {
    const segments: Array<[number, number]> = [];
    let cursor = face.from;

    for (const [gapFrom, gapTo] of face.gaps ?? []) {
      segments.push([cursor, gapFrom]);
      cursor = gapTo;
    }

    segments.push([cursor, face.to]);
    const out = face.outward;
    const offset = face.fixed + out * (SKIN / 2 + 0.01);

    segments.forEach(([from, to], segmentIndex) => {
      const length = to - from;
      const mid = (from + to) / 2;
      const along = (value: number, across: number, y: number): Vector3 =>
        face.axis === "x" ? new Vector3(value, y, across) : new Vector3(across, y, value);
      const size = (len: number, h: number, d: number): Vector3 =>
        face.axis === "x" ? new Vector3(len, h, d) : new Vector3(d, h, len);
      const id = `facade-${faceIndex}-${segmentIndex}`;

      boxAt(
        `${id}-skin`,
        plaster,
        along(mid, offset, WALL_TOP / 2),
        size(length, WALL_TOP, SKIN),
        true,
      );
      boxAt(
        `${id}-plinth`,
        stone,
        along(mid, face.fixed + out * 0.2, PLINTH / 2),
        size(length, PLINTH, 0.36),
      );
      boxAt(`${id}-belt`, trim, along(mid, face.fixed + out * 0.16, 3.85), size(length, 0.12, 0.2));
      boxAt(
        `${id}-cornice`,
        stone,
        along(mid, face.fixed + out * 0.3, WALL_TOP + 0.12),
        size(length + 0.6, 0.34, 0.66),
      );

      const count = Math.floor(length / 3.4);

      for (let index = 0; index < count; index += 1) {
        const position = from + ((index + 0.5) * length) / count;
        const lit = (windowIndex * 7 + faceIndex * 3) % 5 !== 0;
        windowIndex += 1;

        for (const [y, height] of [
          [2.1, 2],
          [5.05, 1.5],
        ] as const) {
          boxAt(
            `${id}-window-frame-${index}-${y}`,
            frame,
            along(position, face.fixed + out * 0.12, y),
            size(1.3, height + 0.2, 0.1),
          );
          const pane = MeshBuilder.CreatePlane(
            `${id}-window-${index}-${y}`,
            { width: 1.06, height },
            scene,
          );
          pane.position.copyFrom(along(position, face.fixed + out * 0.19, y));
          pane.rotation.y =
            face.axis === "x" ? (out > 0 ? Math.PI : 0) : out > 0 ? -Math.PI / 2 : Math.PI / 2;
          add(pane, lit || y < 3 ? glass : dark);
          boxAt(
            `${id}-window-sill-${index}-${y}`,
            stone,
            along(position, face.fixed + out * 0.22, y - height / 2 - 0.08),
            size(1.5, 0.1, 0.26),
          );
          boxAt(
            `${id}-window-head-${index}-${y}`,
            stone,
            along(position, face.fixed + out * 0.2, y + height / 2 + 0.14),
            size(1.5, 0.18, 0.22),
          );
        }
      }
    });
  });

  const main = hipRoof(scene, "facade-roof-main", 33.6, 21.6, 5.2);
  main.position.set(-6, WALL_TOP + 0.28 + 2.6, 0);
  add(main, slate, true);
  const wing = hipRoof(scene, "facade-roof-wing", 13.2, 11.2, 3.6);
  wing.position.set(16, WALL_TOP + 0.28 + 1.8, 5);
  add(wing, slate, true);

  const smoke: ParticleSystem[] = [];

  for (const [x, z] of [
    [-15, 4],
    [-1, -3],
    [17, 7],
  ] as const) {
    boxAt(
      `facade-chimney-${x}`,
      brick,
      new Vector3(x, WALL_TOP + 3.6, z),
      new Vector3(1.1, 3.4, 1.1),
    );
    boxAt(
      `facade-chimney-cap-${x}`,
      stone,
      new Vector3(x, WALL_TOP + 5.4, z),
      new Vector3(1.4, 0.2, 1.4),
    );
    const system = new ParticleSystem(`facade-smoke-${x}`, 40, scene);
    const texture = new DynamicTexture(
      `facade-smoke-texture-${x}`,
      { width: 64, height: 64 },
      scene,
      false,
    );
    const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(200,200,210,0.4)");
    gradient.addColorStop(1, "rgba(200,200,210,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    texture.hasAlpha = true;
    texture.update();
    system.particleTexture = texture;
    system.emitter = new Vector3(x, WALL_TOP + 5.6, z);
    system.minEmitBox = new Vector3(-0.3, 0, -0.3);
    system.maxEmitBox = new Vector3(0.3, 0, 0.3);
    system.color1 = new Color4(0.32, 0.32, 0.36, 0.16);
    system.color2 = new Color4(0.26, 0.26, 0.3, 0.1);
    system.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    system.colorDead = new Color4(0.3, 0.3, 0.35, 0);
    system.minSize = 0.8;
    system.maxSize = 2.2;
    system.minLifeTime = 3;
    system.maxLifeTime = 5;
    system.emitRate = 8;
    system.direction1 = new Vector3(-0.2, 1, 0.1);
    system.direction2 = new Vector3(0.4, 1.4, 0.3);
    system.minEmitPower = 0.4;
    system.maxEmitPower = 0.8;
    system.gravity = new Vector3(0.25, 0.05, 0);
    system.start();
    smoke.push(system);
  }

  const doorX = FRONT_DOOR_POSITION.x;
  const doorZ = FRONT_DOOR_POSITION.z - 0.25;

  boxAt(
    "facade-landing",
    stone,
    new Vector3(doorX, 0.015, doorZ - 1.6),
    new Vector3(8.8, 0.03, 3.2),
  );
  boxAt("facade-step", stone, new Vector3(doorX, 0.01, doorZ - 3.55), new Vector3(9.6, 0.02, 0.7));

  for (const side of [-1, 1]) {
    for (const depth of [0, 1]) {
      const x = doorX + side * (2.45 + depth * 1.1);
      const z = doorZ - 1.6;
      const column = MeshBuilder.CreateCylinder(
        `facade-column-${side}-${depth}`,
        { diameter: 0.46, height: 4.3, tessellation: 18 },
        scene,
      );
      column.position.set(x, 2.27, z);
      add(column, stone);
      boxAt(
        `facade-column-base-${side}-${depth}`,
        stone,
        new Vector3(x, 0.12, z),
        new Vector3(0.7, 0.24, 0.7),
      );
      boxAt(
        `facade-column-capital-${side}-${depth}`,
        trim,
        new Vector3(x, 4.45, z),
        new Vector3(0.66, 0.18, 0.66),
      );
    }
  }

  boxAt(
    "facade-portico-slab",
    stone,
    new Vector3(doorX, 4.7, doorZ - 1.2),
    new Vector3(8.6, 0.36, 3),
  );
  boxAt(
    "facade-portico-trim",
    trim,
    new Vector3(doorX, 4.48, doorZ - 2.66),
    new Vector3(8.6, 0.1, 0.08),
  );
  const pediment = MeshBuilder.CreateCylinder(
    "facade-pediment",
    { diameter: 1, height: 3, tessellation: 3 },
    scene,
  );
  pediment.rotation.x = Math.PI / 2;
  pediment.bakeCurrentTransformIntoVertices();
  pediment.rotation.set(0, 0, Math.PI / 2);
  pediment.bakeCurrentTransformIntoVertices();
  pediment.scaling.set(8.6 / 0.866, 1.8 / 0.75, 1);
  pediment.bakeCurrentTransformIntoVertices();
  pediment.position.set(doorX, 4.88 + 0.25 * (1.8 / 0.75), doorZ - 1.2);
  add(pediment, stone);

  const sign = MeshBuilder.CreatePlane("facade-sign", { width: 4.6, height: 1.15 }, scene);
  const signMaterial = new StandardMaterial("facade-sign-material", scene);
  const signTex = signTexture(scene);
  signTex.level = 2.2;
  signMaterial.emissiveTexture = signTex;
  signMaterial.diffuseColor = Color3.Black();
  signMaterial.specularColor = Color3.Black();
  signMaterial.disableLighting = true;
  sign.position.set(doorX, 4.7, doorZ - 2.72);
  add(sign, signMaterial);

  const neonLights: PointLight[] = [];
  for (const [name, x] of [
    ["facade-sign-neon-left", doorX - 1.6],
    ["facade-sign-neon-right", doorX + 1.6],
  ] as const) {
    const neon = new PointLight(name, new Vector3(x, 4.7, doorZ - 3.1), scene);
    neon.diffuse = Color3.FromHexString("#F0C45A");
    neon.intensity = 6;
    neon.range = 8;
    neonLights.push(neon);
  }

  const arrowTexture = new DynamicTexture(
    "facade-sign-arrow-texture",
    { width: 128, height: 128 },
    scene,
    true,
  );
  const arrowCtx = arrowTexture.getContext() as unknown as CanvasRenderingContext2D;
  arrowCtx.clearRect(0, 0, 128, 128);
  const drawArrow = (): void => {
    arrowCtx.beginPath();
    arrowCtx.moveTo(64, 110);
    arrowCtx.lineTo(32, 76);
    arrowCtx.lineTo(52, 76);
    arrowCtx.lineTo(52, 12);
    arrowCtx.lineTo(76, 12);
    arrowCtx.lineTo(76, 76);
    arrowCtx.lineTo(96, 76);
    arrowCtx.closePath();
  };
  arrowCtx.save();
  arrowCtx.shadowColor = "#D6A84A";
  arrowCtx.shadowBlur = 24;
  arrowCtx.fillStyle = "#F3D36A";
  drawArrow();
  arrowCtx.fill();
  arrowCtx.restore();
  arrowCtx.save();
  arrowCtx.shadowColor = "#FFF2B0";
  arrowCtx.shadowBlur = 8;
  arrowCtx.strokeStyle = "#FFF8D8";
  arrowCtx.lineWidth = 3;
  drawArrow();
  arrowCtx.stroke();
  arrowCtx.fillStyle = "#FFF8D8";
  arrowCtx.fill();
  arrowCtx.restore();
  arrowTexture.update();
  arrowTexture.hasAlpha = true;

  const arrowMaterial = new StandardMaterial("facade-sign-arrow-material", scene);
  arrowMaterial.diffuseTexture = arrowTexture;
  arrowMaterial.emissiveTexture = arrowTexture;
  arrowMaterial.opacityTexture = arrowTexture;
  arrowMaterial.diffuseColor = Color3.Black();
  arrowMaterial.specularColor = Color3.Black();
  arrowMaterial.disableLighting = true;
  arrowMaterial.backFaceCulling = false;

  const signArrow = MeshBuilder.CreatePlane(
    "facade-sign-arrow",
    { width: 0.7, height: 0.9 },
    scene,
  );
  signArrow.position.set(doorX, 3.82, doorZ - 2.73);
  add(signArrow, arrowMaterial);

  const arrowNeon = new PointLight(
    "facade-sign-arrow-neon",
    new Vector3(doorX, 3.82, doorZ - 3.1),
    scene,
  );
  arrowNeon.diffuse = Color3.FromHexString("#F0C45A");
  arrowNeon.intensity = 4;
  arrowNeon.range = 5;
  neonLights.push(arrowNeon);

  const glowRing = glowMaterial(scene, "facade-door-glow", "#FFB35C", 1.4);
  boxAt(
    "facade-door-arch",
    glowRing,
    new Vector3(doorX, 3.08, doorZ - 0.12),
    new Vector3(4.2, 0.08, 0.06),
  );

  const lanternGlass = glowMaterial(scene, "facade-lantern-glass", "#FFC27A", 2);
  const lights: PointLight[] = [];

  for (const side of [-1, 1]) {
    const x = doorX + side * 2.35;
    const z = doorZ - 0.35;
    boxAt(`facade-lantern-${side}`, frame, new Vector3(x, 2.6, z), new Vector3(0.36, 0.6, 0.36));
    const bulb = MeshBuilder.CreateSphere(
      `facade-lantern-bulb-${side}`,
      { diameter: 0.3, segments: 8 },
      scene,
    );
    bulb.position.set(x, 2.6, z - 0.02);
    add(bulb, lanternGlass);
    const light = new PointLight(
      `facade-lantern-light-${side}`,
      new Vector3(x, 2.6, z - 0.5),
      scene,
    );
    light.diffuse = Color3.FromHexString("#FFB86B");
    light.intensity = 9;
    light.range = 12;
    lights.push(light);
  }

  const wash = new SpotLight(
    "facade-wash",
    new Vector3(doorX, 0.4, doorZ - 9),
    new Vector3(0, 0.45, 1).normalize(),
    Math.PI / 2.4,
    2,
    scene,
  );
  wash.diffuse = Color3.FromHexString("#FFD7A0");
  wash.intensity = 40;
  wash.range = 26;

  // Fusionar mallas opacas no-ocluidoras por material para reducir draw calls
  const occluders: AbstractMesh[] = [];
  const transparent: AbstractMesh[] = [];
  const byMaterial = new Map<Material | null, AbstractMesh[]>();

  for (const mesh of meshes) {
    if (mesh.metadata?.occluder) {
      occluders.push(mesh);
      continue;
    }
    const material = mesh.material;
    if (
      material &&
      typeof material.needAlphaBlending === "function" &&
      material.needAlphaBlending()
    ) {
      transparent.push(mesh);
      continue;
    }
    const group = byMaterial.get(material) ?? [];
    group.push(mesh);
    byMaterial.set(material, group);
  }

  const merged: AbstractMesh[] = [...occluders, ...transparent];
  for (const [material, group] of byMaterial) {
    if (group.length <= 1) {
      merged.push(...group);
      continue;
    }
    const m = Mesh.MergeMeshes(group as Mesh[], true, true);

    if (m) {
      m.name = `facade-merged-${material?.name ?? "unknown"}`;
      m.metadata = { roomDetailZone: "island" };
      m.computeWorldMatrix(true);
      m.freezeWorldMatrix();
      m.doNotSyncBoundingInfo = true;
      merged.push(m);
    } else {
      merged.push(...group);
    }
  }

  meshes.length = 0;
  meshes.push(...merged);

  let time = 0;
  let active = true;

  return {
    meshes,
    setActive(next) {
      if (next === active) {
        return;
      }

      active = next;
      wash.setEnabled(next);

      for (const light of lights) {
        light.setEnabled(next);
      }

      for (const light of neonLights) {
        light.setEnabled(next);
      }

      for (const system of smoke) {
        if (next) {
          system.start();
        } else {
          system.stop();
        }
      }
    },
    update(dt) {
      time += dt;
      const flicker = 0.9 + Math.sin(time * 9.3) * 0.05 + Math.sin(time * 3.1) * 0.05;
      for (const light of lights) {
        light.intensity = 9 * flicker;
      }
      const neonFlicker = 0.92 + Math.sin(time * 5.7) * 0.05 + Math.sin(time * 18.0) * 0.03;
      for (const light of neonLights) {
        light.intensity = 6 * neonFlicker;
      }
    },
    dispose() {
      for (const system of smoke) {
        system.dispose();
      }

      for (const light of lights) {
        light.dispose();
      }

      for (const light of neonLights) {
        light.dispose();
      }

      wash.dispose();
    },
  };
}
