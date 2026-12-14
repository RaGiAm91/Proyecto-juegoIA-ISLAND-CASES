import {
  BATHROOM_PROPS,
  BEDROOM_PROPS,
  DINING_ROOM_PROPS,
  ENTRANCE_HALL_PROPS,
  findMansionZone,
  GAME_ROOM_PROPS,
  HUB_DOOR_SIGNS,
  ISLAND_ROCKS,
  ISLAND_TREES,
  KITCHEN_PROPS,
  LOUNGE_PROPS,
  MASTER_BEDROOM_PROPS,
  NORTH_HALL_PROPS,
  OFFICE_PROPS,
  WAREHOUSE_PROPS,
  MANSION_DOORS,
  MANSION_DOORWAYS,
  MANSION_WALLS,
  type HubDoorSign,
} from "@island-cases/shared";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import type { Material } from "@babylonjs/core/Materials/material";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { IParticleSystem } from "@babylonjs/core/Particles/IParticleSystem";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/boxBuilder";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/groundBuilder";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";
import "@babylonjs/loaders/glTF";

function makePbr(scene: Scene, name: string, color: string, roughness = 0.8): PBRMaterial {
  const material = new PBRMaterial(name, scene);
  material.albedoColor = Color3.FromHexString(color);
  material.metallic = 0;
  material.roughness = roughness;
  return material;
}

function makeEmissive(scene: Scene, name: string, color: string): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = Color3.Black();
  material.emissiveColor = Color3.FromHexString(color);
  material.disableLighting = true;
  return material;
}

function makeFlat(scene: Scene, name: string, color: string): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.emissiveColor = Color3.FromHexString(color);
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  return material;
}

function createSignMaterial(scene: Scene, id: string, label: string): StandardMaterial {
  const texture = new DynamicTexture(`${id}-texture`, { width: 512, height: 128 }, scene);
  const context = texture.getContext() as CanvasRenderingContext2D;

  context.fillStyle = "#17130F";
  context.fillRect(0, 0, 512, 128);
  context.strokeStyle = "#A8863F";
  context.lineWidth = 5;
  context.strokeRect(4, 4, 504, 120);
  context.fillStyle = "#F4EBDD";
  context.font = "bold 42px Georgia";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, 256, 68);
  texture.update();

  const material = new StandardMaterial(`${id}-material`, scene);
  material.emissiveTexture = texture;
  material.disableLighting = true;
  return material;
}

function createRoomSign(scene: Scene, sign: HubDoorSign): void {
  const offsetX = -Math.sin(sign.rotationY) * 0.2;
  const offsetZ = -Math.cos(sign.rotationY) * 0.2;

  const front = MeshBuilder.CreatePlane(sign.id, { width: 1.9, height: 0.48 }, scene);
  front.position.set(sign.x + offsetX, sign.y, sign.z + offsetZ);
  front.rotation.y = sign.rotationY;
  front.material = createSignMaterial(scene, sign.id, sign.eastLabel);
  front.isPickable = false;

  const back = MeshBuilder.CreatePlane(`${sign.id}-back`, { width: 1.9, height: 0.48 }, scene);
  back.position.set(sign.x - offsetX, sign.y, sign.z - offsetZ);
  back.rotation.y = sign.rotationY + Math.PI;
  back.material = createSignMaterial(scene, `${sign.id}-back`, sign.westLabel);
  back.isPickable = false;
}

function createPaintingMaterial(scene: Scene, id: string): StandardMaterial {
  const texture = new Texture(`${import.meta.env.BASE_URL}paintings/${id}.png`, scene);
  const material = new StandardMaterial(`${id}-material`, scene);
  material.emissiveTexture = texture;
  material.disableLighting = true;
  return material;
}

function createWallBox(
  scene: Scene,
  name: string,
  material: PBRMaterial,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): void {
  const mesh = MeshBuilder.CreateBox(
    name,
    { width: maxX - minX, height: maxY - minY, depth: maxZ - minZ },
    scene,
  );
  mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  mesh.material = material;
}

function createPropBox(
  scene: Scene,
  name: string,
  material: Material,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
): Mesh {
  const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene);
  mesh.position.set(x, y, z);
  mesh.material = material;
  return mesh;
}

export interface RoomDetailController {
  classifyStaticDetails(): void;
  update(activeZoneId: string | null, islandActive?: boolean): void;
  trackMeshes(zoneId: string, meshes: readonly AbstractMesh[]): void;
  syncDoors(openDoorIds: readonly string[]): void;
  updateDoors(dt: number): void;
  dispose(): void;
}

interface ZoneDetails {
  meshes: Set<AbstractMesh>;
  lights: Set<PointLight>;
  particles: Set<IParticleSystem>;
}

const STRUCTURAL_MESH_NAMES = new Set([
  "floor",
  "ceiling",
  "office-floor",
  "office-ceiling",
  "master-bedroom-floor",
  "master-bedroom-ceiling",
  "warehouse-floor",
  "warehouse-ceiling",
  "island-sand",
  "island-grass",
  "island-sand-warehouse",
  "island-grass-warehouse",
  "island-water",
  "island-paths",
  "island-foliage-trunks",
  "island-foliage-canopies",
  "island-rocks",
]);
const STRUCTURAL_MESH_PREFIXES = [
  "wall-",
  "door-",
  "baseboard",
  "front-door",
  "room-sign-",
  "island-path-",
];

function isStructuralMesh(mesh: AbstractMesh): boolean {
  return (
    STRUCTURAL_MESH_NAMES.has(mesh.name) ||
    STRUCTURAL_MESH_PREFIXES.some((prefix) => mesh.name.startsWith(prefix))
  );
}

interface NatureModel {
  meshes: Mesh[];
  size: Vector3;
}

interface NaturePlacement {
  x: number;
  y?: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotation?: number;
}

async function loadNatureModel(scene: Scene, file: string): Promise<NatureModel | null> {
  const result = await SceneLoader.ImportMeshAsync(
    "",
    `${import.meta.env.BASE_URL}models/nature-kit/`,
    file,
    scene,
  );
  const root = result.meshes[0];

  if (!root) {
    return null;
  }

  const bounds = root.getHierarchyBoundingVectors(true);
  const size = bounds.max.subtract(bounds.min);
  const meshes = result.meshes.filter(
    (mesh): mesh is Mesh => mesh instanceof Mesh && mesh.getTotalVertices() > 0,
  );

  if (meshes.length === 0) {
    return null;
  }

  for (const mesh of result.meshes) {
    mesh.name = `nature-source-${file}-${mesh.name}`;
    mesh.isVisible = false;
    mesh.isPickable = false;
  }

  return {
    meshes,
    size: new Vector3(Math.max(size.x, 0.001), Math.max(size.y, 0.001), Math.max(size.z, 0.001)),
  };
}

function placeNatureModel(
  scene: Scene,
  roomDetails: RoomDetailController,
  model: NatureModel,
  prefix: string,
  placements: readonly NaturePlacement[],
  occluder: boolean,
): void {
  const instances: AbstractMesh[] = [];

  for (const [index, placement] of placements.entries()) {
    const parent = new TransformNode(`${prefix}-${index}`, scene);
    parent.position.set(placement.x, placement.y ?? 0, placement.z);
    parent.rotation.y = placement.rotation ?? 0;
    parent.scaling.set(
      placement.width / model.size.x,
      placement.height / model.size.y,
      placement.depth / model.size.z,
    );

    for (const source of model.meshes) {
      const instance = source.createInstance(`${prefix}-${index}-${source.name}`);
      instance.parent = parent;
      instance.position.copyFrom(source.position);
      instance.rotation.copyFrom(source.rotation);

      if (source.rotationQuaternion) {
        instance.rotationQuaternion = source.rotationQuaternion.clone();
      }

      instance.scaling.copyFrom(source.scaling);
      instance.isPickable = false;
      instance.metadata = { ...(instance.metadata ?? {}), occluder };
      instances.push(instance);
    }
  }

  roomDetails.trackMeshes("island", instances);
}

function zoneIdAt(position: { x: number; z: number }): string | null {
  return findMansionZone(position.x, position.z)?.id ?? null;
}

function createRoomDetailController(scene: Scene): RoomDetailController {
  const details = new Map<string, ZoneDetails>();
  let activeZoneId: string | null | undefined;
  let islandActive = true;

  function detailsFor(zoneId: string): ZoneDetails {
    let entry = details.get(zoneId);

    if (!entry) {
      entry = { meshes: new Set(), lights: new Set(), particles: new Set() };
      details.set(zoneId, entry);
    }

    return entry;
  }

  function setZoneState(zoneId: string, entry: ZoneDetails): void {
    const enabled = zoneId === activeZoneId || (islandActive && zoneId === "island");

    for (const mesh of entry.meshes) {
      mesh.setEnabled(enabled);
    }

    for (const light of entry.lights) {
      light.setEnabled(enabled);
    }

    for (const particles of entry.particles) {
      if (enabled) {
        particles.start();
      } else {
        particles.stop();
      }
    }
  }

  function trackMesh(zoneId: string, mesh: AbstractMesh): void {
    mesh.metadata = { ...(mesh.metadata ?? {}), roomDetailZone: zoneId };
    mesh.freezeWorldMatrix();
    detailsFor(zoneId).meshes.add(mesh);
  }

  const doorMaterial = makePbr(scene, "door-leaf-material", "#241B17", 0.78);
  const doorPanelMaterial = makePbr(scene, "door-panel-material", "#3B2A20", 0.84);
  const doorHandleMaterial = makePbr(scene, "door-handle-material", "#A8863F", 0.42);
  const doors = new Map<
    string,
    { pivot: TransformNode; angle: number; target: number; openAngle: number }
  >();

  for (const door of MANSION_DOORS) {
    const halfWidth = door.width / 2;
    const leafLength = door.width - 0.12;
    const leafCenter = leafLength / 2 + 0.06;
    const alongZ = door.axis === "z";
    const pivot = new TransformNode(`door-pivot-${door.id}`, scene);
    pivot.position.set(
      alongZ ? door.x : door.x - halfWidth,
      1.35,
      alongZ ? door.z - halfWidth : door.z,
    );

    const leaf = MeshBuilder.CreateBox(
      `door-leaf-${door.id}`,
      {
        width: alongZ ? 0.16 : leafLength,
        height: 2.7,
        depth: alongZ ? leafLength : 0.16,
      },
      scene,
    );
    leaf.parent = pivot;
    leaf.position.set(alongZ ? 0 : leafCenter, 0, alongZ ? leafCenter : 0);
    leaf.material = doorMaterial;

    for (const side of [-1, 1]) {
      for (const height of [0.45, -0.45]) {
        const panel = MeshBuilder.CreateBox(
          `door-panel-${door.id}-${side}-${height}`,
          {
            width: alongZ ? 0.04 : leafLength - 0.5,
            height: 0.85,
            depth: alongZ ? leafLength - 0.5 : 0.04,
          },
          scene,
        );
        panel.parent = leaf;
        panel.position.set(alongZ ? side * 0.1 : 0, height, alongZ ? 0 : side * 0.1);
        panel.material = doorPanelMaterial;
      }
    }

    const handle = MeshBuilder.CreateSphere(
      `door-handle-${door.id}`,
      { diameter: 0.1, segments: 8 },
      scene,
    );
    handle.parent = leaf;
    handle.position.set(
      alongZ ? 0.14 : leafLength / 2 - 0.3,
      0,
      alongZ ? leafLength / 2 - 0.3 : 0.14,
    );
    handle.material = doorHandleMaterial;

    doors.set(door.id, { pivot, angle: 0, target: 0, openAngle: -Math.PI / 2 });
  }

  return {
    update(nextZoneId: string | null, nextIslandActive = true): void {
      if (nextZoneId === activeZoneId && nextIslandActive === islandActive) {
        return;
      }

      activeZoneId = nextZoneId;
      islandActive = nextIslandActive;

      for (const [zoneId, entry] of details) {
        setZoneState(zoneId, entry);
      }
    },
    trackMeshes(zoneId: string, meshes: readonly AbstractMesh[]): void {
      for (const mesh of meshes) {
        trackMesh(zoneId, mesh);
      }

      setZoneState(zoneId, detailsFor(zoneId));
    },
    syncDoors(openDoorIds: readonly string[]): void {
      const openDoors = new Set(openDoorIds);

      for (const [id, entry] of doors) {
        entry.target = openDoors.has(id) ? entry.openAngle : 0;
      }
    },
    updateDoors(dt: number): void {
      const factor = 1 - Math.exp(-10 * dt);

      for (const entry of doors.values()) {
        entry.angle =
          Math.abs(entry.target - entry.angle) < 0.001
            ? entry.target
            : entry.angle + (entry.target - entry.angle) * factor;
        entry.pivot.rotation.y = entry.angle;
      }
    },
    classifyStaticDetails(): void {
      for (const mesh of scene.meshes) {
        if (
          mesh.name.startsWith("door-leaf-") ||
          mesh.name.startsWith("door-panel-") ||
          mesh.name.startsWith("door-handle-")
        ) {
          continue;
        }

        mesh.freezeWorldMatrix();

        if (isStructuralMesh(mesh)) {
          continue;
        }

        const zoneId = zoneIdAt(mesh.position);

        if (zoneId) {
          trackMesh(zoneId, mesh);
        }
      }

      for (const light of scene.lights) {
        if (!(light instanceof PointLight)) {
          continue;
        }

        const zoneId = zoneIdAt(light.position);

        if (zoneId) {
          detailsFor(zoneId).lights.add(light);
        }
      }

      for (const particles of scene.particleSystems) {
        if (!(particles.emitter instanceof Vector3)) {
          continue;
        }

        const zoneId = zoneIdAt(particles.emitter);

        if (zoneId) {
          detailsFor(zoneId).particles.add(particles);
        }
      }

      for (const [zoneId, entry] of details) {
        setZoneState(zoneId, entry);
      }
    },
    dispose(): void {
      for (const entry of details.values()) {
        for (const particles of entry.particles) {
          particles.stop();
        }
      }

      details.clear();
      doors.clear();
    },
  };
}

export function buildTestRoom(scene: Scene): RoomDetailController {
  const roomDetails = createRoomDetailController(scene);
  scene.clearColor = new Color4(0.039, 0.071, 0.141, 1);
  scene.ambientColor = new Color3(0.03, 0.03, 0.04);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.035;
  scene.fogColor = Color3.FromHexString("#0C1830");
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType =
    ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.25;
  scene.imageProcessingConfiguration.contrast = 1.12;

  const floorMaterial = makePbr(scene, "floor-material", "#3B2A20", 0.88);
  const wallMaterial = makePbr(scene, "wall-material", "#1F3A2E", 0.92);
  const partitionMaterial = makePbr(scene, "partition-material", "#2E2A24", 0.9);
  const trimMaterial = makePbr(scene, "trim-material", "#A8863F", 0.42);
  const darkWood = makePbr(scene, "dark-wood", "#241B17", 0.78);
  const rugMaterial = makePbr(scene, "rug-material", "#5A1F26", 0.95);
  const feltMaterial = makePbr(scene, "felt-material", "#24483A", 0.95);
  const stoneMaterial = makePbr(scene, "stone-material", "#4A4A46", 0.96);
  const linenMaterial = makePbr(scene, "linen-material", "#D8CBB3", 0.95);
  const porcelainMaterial = makePbr(scene, "porcelain-material", "#E4D6B8", 0.42);
  const metalMaterial = makePbr(scene, "metal-material", "#6E7276", 0.45);
  const glassMaterial = new StandardMaterial("glass-material", scene);
  glassMaterial.diffuseColor = Color3.FromHexString("#BFD6E0");
  glassMaterial.specularColor = Color3.FromHexString("#FFFFFF");
  glassMaterial.alpha = 0.24;
  glassMaterial.backFaceCulling = false;
  const candleMaterial = makeEmissive(scene, "candle-material", "#FFB35C");
  const sandMaterial = makeFlat(scene, "island-sand-material", "#6B5B3E");
  const grassMaterial = makeFlat(scene, "island-grass-material", "#27382B");
  const waterMaterial = makeFlat(scene, "island-water-material", "#0B2130");
  const foliageMaterial = makeFlat(scene, "foliage-material", "#1E3424");

  const water = MeshBuilder.CreateGround("island-water", { width: 110, height: 110 }, scene);
  water.position.y = -0.6;
  water.material = waterMaterial;

  const islandSand = MeshBuilder.CreateCylinder(
    "island-sand",
    { height: 0.16, diameter: 80, tessellation: 64 },
    scene,
  );
  islandSand.position.y = -0.1;
  islandSand.material = sandMaterial;

  const islandGrass = MeshBuilder.CreateCylinder(
    "island-grass",
    { height: 0.16, diameter: 76, tessellation: 64 },
    scene,
  );
  islandGrass.position.y = -0.02;
  islandGrass.material = grassMaterial;

  const warehouseSand = MeshBuilder.CreateCylinder(
    "island-sand-warehouse",
    { height: 0.16, diameter: 20, tessellation: 48 },
    scene,
  );
  warehouseSand.position.set(31, -0.101, -19);
  warehouseSand.material = sandMaterial;

  const warehouseGrass = MeshBuilder.CreateCylinder(
    "island-grass-warehouse",
    { height: 0.16, diameter: 18, tessellation: 48 },
    scene,
  );
  warehouseGrass.position.set(31, -0.021, -19);
  warehouseGrass.material = grassMaterial;

  const islandPaths: Mesh[] = [];

  for (const [id, x, z, width, depth] of [
    ["island-path-south", -7, -22.5, 3.2, 27],
    ["island-path-east", 10, -19, 33, 3.2],
    ["island-path-warehouse", 31, -19, 9, 3.2],
    ["island-path-west", -31.5, -9, 7, 24],
    ["island-path-north", 0, 22.75, 3, 29.5],
    ["island-path-ring-south", 0, -31, 38, 2.6],
    ["island-path-ring-east", 30, -2, 2.6, 34],
    ["island-path-ring-west", -30, -2, 2.6, 34],
    ["island-path-ring-north", 0, 31, 38, 2.6],
  ] as const) {
    islandPaths.push(createPropBox(scene, id, sandMaterial, x, 0.075, z, width, 0.03, depth));
  }

  const mergedPaths = Mesh.MergeMeshes(islandPaths, true, true);

  if (mergedPaths) {
    mergedPaths.name = "island-paths";
    mergedPaths.material = sandMaterial;
  }

  const floor = MeshBuilder.CreateGround("floor", { width: 32, height: 20 }, scene);
  floor.position.x = -6;
  floor.material = floorMaterial;

  const officeFloor = MeshBuilder.CreateGround("office-floor", { width: 6, height: 10 }, scene);
  officeFloor.position.set(13, 0, 5);
  officeFloor.material = floorMaterial;

  const masterBedroomFloor = MeshBuilder.CreateGround(
    "master-bedroom-floor",
    { width: 6, height: 10 },
    scene,
  );
  masterBedroomFloor.position.set(19, 0, 5);
  masterBedroomFloor.material = floorMaterial;

  const ceiling = MeshBuilder.CreateBox("ceiling", { width: 32, height: 0.25, depth: 20 }, scene);
  ceiling.position.set(-6, 6.55, 0);
  ceiling.material = darkWood;

  const officeCeiling = MeshBuilder.CreateBox(
    "office-ceiling",
    { width: 6, height: 0.25, depth: 10 },
    scene,
  );
  officeCeiling.position.set(13, 6.55, 5);
  officeCeiling.material = darkWood;

  const masterBedroomCeiling = MeshBuilder.CreateBox(
    "master-bedroom-ceiling",
    { width: 6, height: 0.25, depth: 10 },
    scene,
  );
  masterBedroomCeiling.position.set(19, 6.55, 5);
  masterBedroomCeiling.material = darkWood;

  const warehouseFloor = MeshBuilder.CreateGround(
    "warehouse-floor",
    { width: 10, height: 10 },
    scene,
  );
  warehouseFloor.position.set(31, 0.005, -19);
  warehouseFloor.material = stoneMaterial;

  const warehouseCeiling = MeshBuilder.CreateBox(
    "warehouse-ceiling",
    { width: 10, height: 0.25, depth: 10 },
    scene,
  );
  warehouseCeiling.position.set(31, 4.8, -19);
  warehouseCeiling.material = darkWood;

  for (const wall of MANSION_WALLS) {
    if (wall.id === "exterior-north") {
      createWallBox(scene, "wall-exterior-north-west", wallMaterial, -22, -10, 0, 6.4, 9.75, 10.25);
      createWallBox(scene, "wall-exterior-north-left", wallMaterial, -10, 5, 0, 6.4, 9.75, 10.25);
      createWallBox(scene, "wall-exterior-north-right", wallMaterial, 9, 10, 0, 6.4, 9.75, 10.25);
      createWallBox(scene, "wall-exterior-north-office", wallMaterial, 10, 16, 0, 6.4, 9.75, 10.25);
      createWallBox(
        scene,
        "wall-exterior-north-master-bedroom",
        wallMaterial,
        16,
        22,
        0,
        6.4,
        9.75,
        10.25,
      );
      createWallBox(scene, "wall-exterior-north-below", wallMaterial, 5, 9, 0, 1.5, 9.75, 10.25);
      createWallBox(scene, "wall-exterior-north-above", wallMaterial, 5, 9, 5.1, 6.4, 9.75, 10.25);
      continue;
    }

    if (wall.id.startsWith("warehouse-")) {
      createWallBox(
        scene,
        `wall-${wall.id}`,
        darkWood,
        wall.minX,
        wall.maxX,
        0,
        4.8,
        wall.minZ,
        wall.maxZ,
      );
      continue;
    }

    createWallBox(
      scene,
      `wall-${wall.id}`,
      wall.kind === "exterior" ? wallMaterial : partitionMaterial,
      wall.minX,
      wall.maxX,
      0,
      6.4,
      wall.minZ,
      wall.maxZ,
    );
  }

  for (const doorway of MANSION_DOORWAYS) {
    const upperWallTop = doorway.id === "warehouse-door" ? 4.8 : 6.4;
    const halfWidth = doorway.width / 2;
    const wallAboveMinX = doorway.axis === "z" ? doorway.x - 0.15 : doorway.x - halfWidth;
    const wallAboveMaxX = doorway.axis === "z" ? doorway.x + 0.15 : doorway.x + halfWidth;
    const wallAboveMinZ = doorway.axis === "z" ? doorway.z - halfWidth : doorway.z - 0.15;
    const wallAboveMaxZ = doorway.axis === "z" ? doorway.z + halfWidth : doorway.z + 0.15;

    createWallBox(
      scene,
      `wall-above-${doorway.id}`,
      doorway.id === "front-door" ? wallMaterial : partitionMaterial,
      wallAboveMinX,
      wallAboveMaxX,
      3,
      upperWallTop,
      wallAboveMinZ,
      wallAboveMaxZ,
    );

    const trimThickness = 0.34;
    const lintelDepth = doorway.axis === "z" ? doorway.width : trimThickness;
    const lintelWidth = doorway.axis === "x" ? doorway.width : trimThickness;
    const lintel = MeshBuilder.CreateBox(
      `door-lintel-${doorway.id}`,
      { width: lintelWidth, height: 0.28, depth: lintelDepth },
      scene,
    );
    lintel.position.set(doorway.x, 2.85, doorway.z);
    lintel.material = trimMaterial;

    const jambPositions =
      doorway.axis === "z"
        ? [
            { x: doorway.x, z: doorway.z - doorway.width / 2 },
            { x: doorway.x, z: doorway.z + doorway.width / 2 },
          ]
        : [
            { x: doorway.x - doorway.width / 2, z: doorway.z },
            { x: doorway.x + doorway.width / 2, z: doorway.z },
          ];

    for (const [index, jambPosition] of jambPositions.entries()) {
      const jamb = MeshBuilder.CreateBox(
        `door-jamb-${doorway.id}-${index}`,
        { width: trimThickness, height: 2.8, depth: trimThickness },
        scene,
      );
      jamb.position.set(jambPosition.x, 1.4, jambPosition.z);
      jamb.material = trimMaterial;
    }
  }

  for (const sign of HUB_DOOR_SIGNS) {
    createRoomSign(scene, sign);
  }

  const baseboardBack = MeshBuilder.CreateBox(
    "baseboard-back",
    { width: 20, height: 0.35, depth: 0.12 },
    scene,
  );
  baseboardBack.position.set(0, 0.35, 9.68);
  baseboardBack.material = trimMaterial;

  const baseboardEastSouth = MeshBuilder.CreateBox(
    "baseboard-east-south",
    { width: 0.12, height: 0.35, depth: 12 },
    scene,
  );
  baseboardEastSouth.position.set(9.68, 0.35, -4);
  baseboardEastSouth.material = trimMaterial;

  const baseboardEastNorth = MeshBuilder.CreateBox(
    "baseboard-east-north",
    { width: 0.12, height: 0.35, depth: 6 },
    scene,
  );
  baseboardEastNorth.position.set(9.68, 0.35, 7);
  baseboardEastNorth.material = trimMaterial;

  const baseboardOfficeSouth = MeshBuilder.CreateBox(
    "baseboard-office-south",
    { width: 6, height: 0.35, depth: 0.12 },
    scene,
  );
  baseboardOfficeSouth.position.set(13, 0.35, 0.32);
  baseboardOfficeSouth.material = trimMaterial;

  const baseboardOfficeEastSouth = MeshBuilder.CreateBox(
    "baseboard-office-east-south",
    { width: 0.12, height: 0.35, depth: 2 },
    scene,
  );
  baseboardOfficeEastSouth.position.set(15.68, 0.35, 1);
  baseboardOfficeEastSouth.material = trimMaterial;

  const baseboardOfficeEastNorth = MeshBuilder.CreateBox(
    "baseboard-office-east-north",
    { width: 0.12, height: 0.35, depth: 6 },
    scene,
  );
  baseboardOfficeEastNorth.position.set(15.68, 0.35, 7);
  baseboardOfficeEastNorth.material = trimMaterial;

  const baseboardDiningWest = MeshBuilder.CreateBox(
    "baseboard-dining-west",
    { width: 0.12, height: 0.35, depth: 12 },
    scene,
  );
  baseboardDiningWest.position.set(-21.68, 0.35, -4);
  baseboardDiningWest.material = trimMaterial;

  for (const prop of ENTRANCE_HALL_PROPS) {
    const width = prop.maxX - prop.minX;
    const depth = prop.maxZ - prop.minZ;
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;

    const body = MeshBuilder.CreateBox(
      `prop-${prop.id}-body`,
      { width, height: prop.height, depth },
      scene,
    );
    body.position.set(x, prop.height / 2, z);
    body.material = darkWood;

    if (prop.kind === "console") {
      const drawer = MeshBuilder.CreateBox(
        `prop-${prop.id}-drawer`,
        { width: width * 0.8, height: 0.12, depth: depth * 0.8 },
        scene,
      );
      drawer.position.set(x, prop.height * 0.68, z);
      drawer.material = trimMaterial;
      continue;
    }

    const top = MeshBuilder.CreateBox(
      `prop-${prop.id}-top`,
      { width: width * 1.1, height: 0.1, depth: depth * 0.9 },
      scene,
    );
    top.position.set(x, prop.height + 0.05, z - depth * 0.08);
    top.rotation.x = -0.25;
    top.material = trimMaterial;
  }

  const rug = MeshBuilder.CreateGround("rug", { width: 5.2, height: 4 }, scene);
  rug.position.set(0.8, 0.02, 0);
  rug.material = rugMaterial;

  const windowBars = [
    { name: "window-frame-left", width: 0.45, height: 3.6, x: 5.225, y: 3.3 },
    { name: "window-frame-right", width: 0.45, height: 3.6, x: 8.775, y: 3.3 },
    { name: "window-frame-bottom", width: 3.2, height: 0.4, x: 7, y: 1.7 },
    { name: "window-frame-top", width: 3.2, height: 0.4, x: 7, y: 4.9 },
  ];

  for (const bar of windowBars) {
    const frame = MeshBuilder.CreateBox(
      bar.name,
      { width: bar.width, height: bar.height, depth: 0.16 },
      scene,
    );
    frame.position.set(bar.x, bar.y, 9.7);
    frame.material = trimMaterial;
  }

  const windowNight = MeshBuilder.CreatePlane(
    "window-night-backdrop",
    { width: 4.2, height: 3.6 },
    scene,
  );
  windowNight.position.set(7, 3.3, 10.85);
  const windowNightMaterial = new StandardMaterial("window-night-material", scene);
  windowNightMaterial.emissiveTexture = new Texture(
    `${import.meta.env.BASE_URL}paintings/night-view.png`,
    scene,
  );
  windowNightMaterial.disableLighting = true;
  windowNight.material = windowNightMaterial;

  const windowBarV = MeshBuilder.CreateBox(
    "window-bar-v",
    { width: 0.08, height: 2.8, depth: 0.12 },
    scene,
  );
  windowBarV.position.set(7, 3.3, 9.52);
  windowBarV.material = trimMaterial;

  const windowBarH = MeshBuilder.CreateBox(
    "window-bar-h",
    { width: 3.2, height: 0.08, depth: 0.12 },
    scene,
  );
  windowBarH.position.set(7, 3.3, 9.5);
  windowBarH.material = trimMaterial;

  const fireplace = MeshBuilder.CreateBox(
    "fireplace",
    { width: 3.4, height: 2.6, depth: 0.7 },
    scene,
  );
  fireplace.position.set(-6.4, 1.3, 9.55);
  fireplace.material = stoneMaterial;

  const fireplaceOpening = MeshBuilder.CreateBox(
    "fireplace-opening",
    { width: 1.8, height: 1.35, depth: 0.15 },
    scene,
  );
  fireplaceOpening.position.set(-6.4, 0.8, 9.15);
  fireplaceOpening.material = darkWood;

  const hearth = MeshBuilder.CreateBox("hearth", { width: 4.2, height: 0.18, depth: 1.2 }, scene);
  hearth.position.set(-6.4, 0.09, 8.85);
  hearth.material = stoneMaterial;

  const mantel = MeshBuilder.CreateBox("mantel", { width: 4, height: 0.2, depth: 1 }, scene);
  mantel.position.set(-6.4, 2.65, 9.1);
  mantel.material = darkWood;

  const logs = [
    { x: -6.68, y: 0.32, z: 9.02, tilt: -0.18 },
    { x: -6.12, y: 0.32, z: 8.98, tilt: 0.18 },
    { x: -6.4, y: 0.5, z: 9.05, tilt: 0.08 },
    { x: -6.4, y: 0.2, z: 8.9, tilt: -0.08 },
  ];

  for (const [index, logData] of logs.entries()) {
    const log = MeshBuilder.CreateCylinder(
      `fireplace-log-${index}`,
      { height: 1.2, diameter: 0.17, tessellation: 8 },
      scene,
    );
    log.rotation.set(0.12, 0, Math.PI / 2 + logData.tilt);
    log.position.set(logData.x, logData.y, logData.z);
    log.material = darkWood;
  }

  const flameTexture = new DynamicTexture(
    "fire-particle-texture",
    { width: 64, height: 64 },
    scene,
  );
  const flameContext = flameTexture.getContext() as CanvasRenderingContext2D;
  const flameGradient = flameContext.createRadialGradient(32, 32, 0, 32, 32, 32);
  flameGradient.addColorStop(0, "rgba(255,255,220,1)");
  flameGradient.addColorStop(0.35, "rgba(255,160,45,0.9)");
  flameGradient.addColorStop(1, "rgba(120,25,0,0)");
  flameContext.clearRect(0, 0, 64, 64);
  flameContext.fillStyle = flameGradient;
  flameContext.fillRect(0, 0, 64, 64);
  flameTexture.update();
  flameTexture.hasAlpha = true;

  const fireParticles = new ParticleSystem("fire-particles", 240, scene);
  fireParticles.particleTexture = flameTexture;
  fireParticles.emitter = new Vector3(-6.4, 0.5, 8.95);
  fireParticles.minEmitBox = new Vector3(-0.35, 0, 0);
  fireParticles.maxEmitBox = new Vector3(0.35, 0, 0);
  fireParticles.color1 = new Color4(1, 0.92, 0.62, 1);
  fireParticles.color2 = new Color4(1, 0.36, 0.08, 0.85);
  fireParticles.colorDead = new Color4(0.35, 0.03, 0, 0);
  fireParticles.minSize = 0.12;
  fireParticles.maxSize = 0.34;
  fireParticles.minLifeTime = 0.35;
  fireParticles.maxLifeTime = 0.85;
  fireParticles.emitRate = 55;
  fireParticles.blendMode = ParticleSystem.BLENDMODE_ADD;
  fireParticles.direction1 = new Vector3(-0.35, 1.1, -0.1);
  fireParticles.direction2 = new Vector3(0.35, 1.8, 0.1);
  fireParticles.minEmitPower = 0.6;
  fireParticles.maxEmitPower = 1.4;
  fireParticles.gravity = new Vector3(0, 0.35, 0);
  fireParticles.minAngularSpeed = -1.5;
  fireParticles.maxAngularSpeed = 1.5;
  fireParticles.updateSpeed = 1 / 60;
  fireParticles.start();

  const fireplaceLight = new PointLight("fireplace-light", new Vector3(-6.4, 1, 8.75), scene);
  fireplaceLight.diffuse = Color3.FromHexString("#FF8A3D");
  fireplaceLight.intensity = 8;
  fireplaceLight.range = 5.5;

  const paintings: readonly { id: string; z: number }[] = [
    { id: "lady-1954", z: -6.2 },
    { id: "island-sunset", z: -2.4 },
    { id: "clocktower", z: 6.4 },
  ];

  for (const painting of paintings) {
    const frame = MeshBuilder.CreateBox(
      `painting-frame-${painting.id}`,
      { width: 0.12, height: 2.6, depth: 2.1 },
      scene,
    );
    frame.position.set(9.68, 3.2, painting.z);
    frame.material = trimMaterial;

    const backing = MeshBuilder.CreateBox(
      `painting-back-${painting.id}`,
      { width: 0.04, height: 2.3, depth: 1.8 },
      scene,
    );
    backing.position.set(9.6, 3.2, painting.z);
    backing.material = darkWood;

    const canvas = MeshBuilder.CreatePlane(
      `painting-canvas-${painting.id}`,
      { width: 1.8, height: 2.3 },
      scene,
    );
    canvas.position.set(9.57, 3.2, painting.z);
    canvas.rotation.y = Math.PI / 2;
    canvas.material = createPaintingMaterial(scene, painting.id);
  }

  const tableTop = MeshBuilder.CreateBox(
    "table-top",
    { width: 4.2, height: 0.18, depth: 2.2 },
    scene,
  );
  tableTop.position.y = 0.98;
  tableTop.material = darkWood;

  const tableLegPositions = [
    [-1.8, -0.85],
    [1.8, -0.85],
    [-1.8, 0.85],
    [1.8, 0.85],
  ];

  for (const [x, z] of tableLegPositions) {
    const leg = MeshBuilder.CreateCylinder(
      "table-leg",
      { height: 0.95, diameter: 0.14, tessellation: 10 },
      scene,
    );
    leg.position.set(x ?? 0, 0.475, z ?? 0);
    leg.material = darkWood;
  }

  const chairSpecs = [
    { x: -1.2, z: 1.9, rotation: 0 },
    { x: 1.2, z: 1.9, rotation: 0 },
    { x: -1.2, z: -1.9, rotation: Math.PI },
    { x: 1.2, z: -1.9, rotation: Math.PI },
  ];

  for (const chairSpec of chairSpecs) {
    const seat = MeshBuilder.CreateBox(
      "chair-seat",
      { width: 0.8, height: 0.12, depth: 0.8 },
      scene,
    );
    seat.position.set(chairSpec.x, 0.55, chairSpec.z);
    seat.rotation.y = chairSpec.rotation;
    seat.material = darkWood;

    const back = MeshBuilder.CreateBox(
      "chair-back",
      { width: 0.8, height: 0.9, depth: 0.12 },
      scene,
    );
    back.position.set(chairSpec.x, 1.05, chairSpec.z + (chairSpec.z > 0 ? 0.34 : -0.34));
    back.rotation.y = chairSpec.rotation;
    back.material = darkWood;
  }

  const gameFelt = MeshBuilder.CreateBox(
    "game-table-felt",
    { width: 3.6, height: 0.03, depth: 1.6 },
    scene,
  );
  gameFelt.position.set(0, 1.085, 0);
  gameFelt.material = feltMaterial;

  for (const [index, cardPosition] of [
    [-1, -0.35],
    [-0.4, 0.25],
    [0.3, -0.4],
    [1, 0.3],
  ].entries()) {
    const card = MeshBuilder.CreateBox(
      `game-card-${index}`,
      { width: 0.24, height: 0.01, depth: 0.34 },
      scene,
    );
    card.position.set(cardPosition[0] ?? 0, 1.11, cardPosition[1] ?? 0);
    card.rotation.y = index * 0.4;
    card.material = stoneMaterial;
  }

  for (const [index, diePosition] of [
    [-0.7, 0.55],
    [0.75, -0.55],
  ].entries()) {
    const die = MeshBuilder.CreateBox(
      `game-die-${index}`,
      { width: 0.14, height: 0.14, depth: 0.14 },
      scene,
    );
    die.position.set(diePosition[0] ?? 0, 1.17, diePosition[1] ?? 0);
    die.rotation.set(0.4, index, 0.2);
    die.material = trimMaterial;
  }

  for (const prop of GAME_ROOM_PROPS) {
    const width = prop.maxX - prop.minX;
    const depth = prop.maxZ - prop.minZ;
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;

    if (prop.kind === "billiards-table") {
      const body = MeshBuilder.CreateBox(
        `prop-${prop.id}-body`,
        { width, height: prop.height * 0.7, depth },
        scene,
      );
      body.position.set(x, (prop.height * 0.7) / 2, z);
      body.material = darkWood;

      const felt = MeshBuilder.CreateBox(
        `prop-${prop.id}-felt`,
        { width: width - 0.24, height: 0.06, depth: depth - 0.24 },
        scene,
      );
      felt.position.set(x, prop.height, z);
      felt.material = feltMaterial;

      for (const [railX, railZ, railWidth, railDepth] of [
        [x, prop.minZ + 0.12, width, 0.24],
        [x, prop.maxZ - 0.12, width, 0.24],
        [prop.minX + 0.12, z, 0.24, depth],
        [prop.maxX - 0.12, z, 0.24, depth],
      ] as const) {
        const rail = MeshBuilder.CreateBox(
          `prop-${prop.id}-rail`,
          { width: railWidth, height: 0.18, depth: railDepth },
          scene,
        );
        rail.position.set(railX, prop.height + 0.12, railZ);
        rail.material = trimMaterial;
      }

      for (const [ballIndex, ballOffset] of [-0.35, 0, 0.35].entries()) {
        const ball = MeshBuilder.CreateSphere(
          `prop-${prop.id}-ball-${ballIndex}`,
          { diameter: 0.16, segments: 10 },
          scene,
        );
        ball.position.set(
          x + ballOffset,
          prop.height + 0.14,
          z + (ballIndex % 2 === 0 ? -0.2 : 0.2),
        );
        ball.material = ballIndex === 1 ? candleMaterial : stoneMaterial;
      }

      continue;
    }

    if (prop.kind === "chess-table") {
      const body = MeshBuilder.CreateBox(
        `prop-${prop.id}-body`,
        { width, height: prop.height, depth },
        scene,
      );
      body.position.set(x, prop.height / 2, z);
      body.material = darkWood;

      const boardSize = Math.min(width, depth) * 0.85;
      const boardTexture = new DynamicTexture(
        `prop-${prop.id}-board-texture`,
        { width: 256, height: 256 },
        scene,
        false,
      );
      const boardContext = boardTexture.getContext() as unknown as CanvasRenderingContext2D;

      for (let row = 0; row < 8; row += 1) {
        for (let column = 0; column < 8; column += 1) {
          boardContext.fillStyle = (row + column) % 2 === 0 ? "#E4D6B8" : "#2E4057";
          boardContext.fillRect(column * 32, row * 32, 32, 32);
        }
      }

      boardTexture.update();

      const boardMaterial = new StandardMaterial(`prop-${prop.id}-board-material`, scene);
      boardMaterial.diffuseTexture = boardTexture;
      boardMaterial.emissiveColor = Color3.White();
      boardMaterial.disableLighting = true;
      boardMaterial.backFaceCulling = false;

      const board = MeshBuilder.CreatePlane(
        `prop-${prop.id}-board`,
        { width: boardSize, height: boardSize },
        scene,
      );
      board.position.set(x, prop.height + 0.06, z);
      board.rotation.x = -Math.PI / 2;
      board.material = boardMaterial;

      for (let piece = 0; piece < 8; piece += 1) {
        const pawn = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-pawn-${piece}`,
          { height: 0.14, diameter: 0.13, tessellation: 10 },
          scene,
        );
        const row = piece < 4 ? 0 : 7;
        const column = piece % 4;
        pawn.position.set(
          x - boardSize / 2 + (boardSize * (column + 0.5)) / 4,
          prop.height + 0.16,
          z - boardSize / 2 + (boardSize * (row + 0.5)) / 8,
        );
        pawn.material = row === 0 ? trimMaterial : stoneMaterial;
      }

      continue;
    }

    if (prop.kind === "dart-stand") {
      const body = MeshBuilder.CreateBox(
        `prop-${prop.id}-body`,
        { width, height: prop.height * 0.82, depth },
        scene,
      );
      body.position.set(x, (prop.height * 0.82) / 2, z);
      body.material = darkWood;

      const top = MeshBuilder.CreateBox(
        `prop-${prop.id}-top`,
        { width: width * 1.08, height: 0.08, depth: depth * 1.08 },
        scene,
      );
      top.position.set(x, prop.height * 0.86, z);
      top.material = trimMaterial;

      for (let dart = 0; dart < 3; dart += 1) {
        const shaft = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-dart-${dart}`,
          { height: 0.34, diameter: 0.035, tessellation: 8 },
          scene,
        );
        shaft.position.set(x - 0.16 + dart * 0.16, prop.height * 0.86 + 0.21, z - 0.1);
        shaft.rotation.z = -0.35;
        shaft.material = trimMaterial;

        const flight = MeshBuilder.CreateBox(
          `prop-${prop.id}-flight-${dart}`,
          { width: 0.12, height: 0.09, depth: 0.02 },
          scene,
        );
        flight.position.set(x - 0.16 + dart * 0.16, prop.height * 0.86 + 0.38, z - 0.1);
        flight.material = dart === 1 ? rugMaterial : candleMaterial;
      }
    }
  }

  for (const [index, diameter] of [0.8, 0.56, 0.32].entries()) {
    const ring = MeshBuilder.CreateCylinder(
      `game-dartboard-${index}`,
      { height: 0.04, diameter, tessellation: 24 },
      scene,
    );
    ring.position.set(3.25, 2.2, 9.72 - index * 0.04);
    ring.rotation.x = Math.PI / 2;
    ring.material = index === 0 ? rugMaterial : index === 1 ? stoneMaterial : trimMaterial;
  }

  const diningRug = MeshBuilder.CreateGround("dining-rug", { width: 7.2, height: 9 }, scene);
  diningRug.position.set(-16, 0.018, -4.5);
  diningRug.material = rugMaterial;

  for (const prop of DINING_ROOM_PROPS) {
    const width = prop.maxX - prop.minX;
    const depth = prop.maxZ - prop.minZ;
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;

    if (prop.kind === "dining-table") {
      const top = MeshBuilder.CreateBox(
        `prop-${prop.id}-top`,
        { width, height: 0.16, depth },
        scene,
      );
      top.position.set(x, prop.height, z);
      top.material = darkWood;

      const legOffsets = [
        [-width / 2 + 0.25, -depth / 2 + 0.25],
        [width / 2 - 0.25, -depth / 2 + 0.25],
        [-width / 2 + 0.25, depth / 2 - 0.25],
        [width / 2 - 0.25, depth / 2 - 0.25],
      ] as const;

      for (const [offsetX, offsetZ] of legOffsets) {
        const leg = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-leg`,
          { height: prop.height - 0.08, diameter: 0.16, tessellation: 10 },
          scene,
        );
        leg.position.set(x + offsetX, (prop.height - 0.08) / 2, z + offsetZ);
        leg.material = darkWood;
      }

      continue;
    }

    if (prop.kind === "dining-chair") {
      const seat = MeshBuilder.CreateBox(
        `prop-${prop.id}-seat`,
        { width, height: 0.14, depth },
        scene,
      );
      seat.position.set(x, 0.54, z);
      seat.material = darkWood;

      const back = MeshBuilder.CreateBox(
        `prop-${prop.id}-back`,
        { width: 0.12, height: 0.85, depth },
        scene,
      );
      back.position.set(x + (x < -16 ? -0.22 : 0.22), 1.02, z);
      back.material = darkWood;

      for (const [legX, legZ] of [
        [-width / 2 + 0.12, -depth / 2 + 0.12],
        [width / 2 - 0.12, -depth / 2 + 0.12],
        [-width / 2 + 0.12, depth / 2 - 0.12],
        [width / 2 - 0.12, depth / 2 - 0.12],
      ] as const) {
        const leg = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-leg`,
          { height: 0.48, diameter: 0.08, tessellation: 8 },
          scene,
        );
        leg.position.set(x + legX, 0.24, z + legZ);
        leg.material = darkWood;
      }

      continue;
    }

    if (prop.kind === "bookshelf") {
      const body = MeshBuilder.CreateBox(
        `prop-${prop.id}-body`,
        { width, height: prop.height, depth },
        scene,
      );
      body.position.set(x, prop.height / 2, z);
      body.material = darkWood;

      for (let shelf = 0; shelf < 3; shelf += 1) {
        const plank = MeshBuilder.CreateBox(
          `prop-${prop.id}-shelf-${shelf}`,
          { width: width * 0.92, height: 0.06, depth: depth * 0.9 },
          scene,
        );
        plank.position.set(x, 0.45 + shelf * 0.6, z);
        plank.material = trimMaterial;
      }

      for (let book = 0; book < 6; book += 1) {
        const volume = MeshBuilder.CreateBox(
          `prop-${prop.id}-book-${book}`,
          { width: 0.12, height: 0.38, depth: depth * 0.65 },
          scene,
        );
        volume.position.set(prop.minX + 0.2 + book * 0.18, 0.72, z);
        volume.material = book % 2 === 0 ? rugMaterial : wallMaterial;
      }

      continue;
    }

    const body = MeshBuilder.CreateBox(
      `prop-${prop.id}-body`,
      { width, height: prop.height, depth },
      scene,
    );
    body.position.set(x, prop.height / 2, z);
    body.material = darkWood;

    const top = MeshBuilder.CreateBox(
      `prop-${prop.id}-top`,
      { width: width * 1.05, height: 0.08, depth: depth * 1.05 },
      scene,
    );
    top.position.set(x, prop.height + 0.04, z);
    top.material = trimMaterial;

    const drawers = 2;
    for (let index = 0; index < drawers; index += 1) {
      const drawer = MeshBuilder.CreateBox(
        `prop-${prop.id}-drawer-${index}`,
        { width: width * 0.26, height: 0.22, depth: 0.04 },
        scene,
      );
      drawer.position.set(
        prop.minX + width * (0.25 + index * 0.25),
        prop.height * 0.58,
        z - depth / 2 - 0.03,
      );
      drawer.material = trimMaterial;
    }
  }

  void SceneLoader.ImportMeshAsync(
    "",
    `${import.meta.env.BASE_URL}models/television_01/`,
    "Television_01_1k.gltf",
    scene,
  )
    .then((result) => {
      const modelRoot = result.meshes[0];
      if (!modelRoot) {
        return;
      }

      const root = new TransformNode("prop-dining-tv-root", scene);

      modelRoot.parent = root;

      for (const mesh of result.meshes) {
        mesh.name = `prop-dining-tv-${mesh.name}`;
        mesh.metadata = { ...(mesh.metadata ?? {}), occluder: true };
        mesh.isPickable = false;
      }

      root.position.set(-21, 0.9, -4.5);
      root.rotation.y = Math.PI / 2;
      root.scaling.setAll(3);
      roomDetails.trackMeshes("dining-room", result.meshes);
    })
    .catch(() => undefined);

  const diningChain = MeshBuilder.CreateCylinder(
    "dining-chandelier-chain",
    { height: 1.4, diameter: 0.05, tessellation: 8 },
    scene,
  );
  diningChain.position.set(-16, 5.7, -4.5);
  diningChain.material = trimMaterial;

  const diningChandelier = MeshBuilder.CreateCylinder(
    "dining-chandelier",
    { height: 0.14, diameter: 1.9, tessellation: 20 },
    scene,
  );
  diningChandelier.position.set(-16, 4.95, -4.5);
  diningChandelier.material = trimMaterial;

  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    const bulb = MeshBuilder.CreateSphere(
      `dining-chandelier-bulb-${index}`,
      { diameter: 0.18, segments: 8 },
      scene,
    );
    bulb.position.set(-16 + Math.cos(angle) * 0.85, 4.85, -4.5 + Math.sin(angle) * 0.85);
    bulb.material = candleMaterial;
  }

  const diningLight = new PointLight("dining-light", new Vector3(-16, 4.6, -4.5), scene);
  diningLight.diffuse = Color3.FromHexString("#FFD9A0");
  diningLight.intensity = 8;
  diningLight.range = 14;

  const loungeRug = MeshBuilder.CreateGround("lounge-rug", { width: 4.4, height: 4.4 }, scene);
  loungeRug.position.set(7, 0.018, -6.5);
  loungeRug.material = rugMaterial;

  for (const prop of LOUNGE_PROPS) {
    const width = prop.maxX - prop.minX;
    const depth = prop.maxZ - prop.minZ;
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;

    if (prop.kind === "coffee-table") {
      const top = MeshBuilder.CreateBox(
        `prop-${prop.id}-top`,
        { width, height: 0.1, depth },
        scene,
      );
      top.position.set(x, prop.height, z);
      top.material = darkWood;

      for (const [offsetX, offsetZ] of [
        [-width / 2 + 0.2, -depth / 2 + 0.2],
        [width / 2 - 0.2, -depth / 2 + 0.2],
        [-width / 2 + 0.2, depth / 2 - 0.2],
        [width / 2 - 0.2, depth / 2 - 0.2],
      ] as const) {
        const leg = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-leg`,
          { height: prop.height - 0.05, diameter: 0.1, tessellation: 8 },
          scene,
        );
        leg.position.set(x + offsetX, (prop.height - 0.05) / 2, z + offsetZ);
        leg.material = darkWood;
      }

      continue;
    }

    const alongZ = depth > width;
    const seat = MeshBuilder.CreateBox(
      `prop-${prop.id}-seat`,
      { width, height: 0.42, depth },
      scene,
    );
    seat.position.set(x, 0.42, z);
    seat.material = darkWood;

    const back = MeshBuilder.CreateBox(
      `prop-${prop.id}-back`,
      alongZ ? { width: 0.14, height: 0.85, depth } : { width, height: 0.85, depth: 0.14 },
      scene,
    );
    back.position.set(alongZ ? x + width / 2 - 0.07 : x, 0.85, alongZ ? z : z - depth / 2 + 0.07);
    back.material = rugMaterial;
  }

  for (const prop of [
    ...KITCHEN_PROPS,
    ...NORTH_HALL_PROPS,
    ...BEDROOM_PROPS,
    ...BATHROOM_PROPS,
    ...OFFICE_PROPS,
    ...MASTER_BEDROOM_PROPS,
    ...WAREHOUSE_PROPS,
  ]) {
    const width = prop.maxX - prop.minX;
    const depth = prop.maxZ - prop.minZ;
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;

    if (prop.kind === "bookshelf") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );

      for (const shelfY of [0.55, 1.05, 1.55, 2.05]) {
        createPropBox(
          scene,
          `prop-${prop.id}-shelf-${shelfY}`,
          trimMaterial,
          x,
          shelfY,
          z,
          width * 0.9,
          0.07,
          depth * 0.9,
        );
      }

      for (let book = 0; book < 4; book += 1) {
        createPropBox(
          scene,
          `prop-${prop.id}-book-${book}`,
          book % 2 === 0 ? rugMaterial : stoneMaterial,
          depth > width ? x : x - width / 2 + 0.28 + book * ((width - 0.5) / 4),
          0.82,
          depth > width ? z - depth / 2 + 0.28 + book * ((depth - 0.5) / 4) : z,
          depth > width ? width * 0.6 : width * 0.2,
          0.42,
          depth > width ? depth * 0.2 : depth * 0.6,
        );
      }

      continue;
    }

    if (
      prop.kind === "kitchen-counter" ||
      prop.kind === "kitchen-island" ||
      prop.kind === "hall-console" ||
      prop.kind === "nightstand" ||
      prop.kind === "desk"
    ) {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-top`,
        prop.kind === "kitchen-counter" || prop.kind === "kitchen-island"
          ? stoneMaterial
          : trimMaterial,
        x,
        prop.height + 0.05,
        z,
        width * 1.06,
        0.1,
        depth * 1.06,
      );

      if (prop.kind === "hall-console" || prop.kind === "nightstand") {
        createPropBox(
          scene,
          `prop-${prop.id}-drawer`,
          trimMaterial,
          x,
          prop.height * 0.68,
          z - depth / 2 - 0.02,
          width * 0.72,
          0.14,
          0.06,
        );
      }

      if (prop.kind === "desk") {
        for (const [offsetX, offsetZ] of [
          [-width / 2 + 0.22, -depth / 2 + 0.22],
          [width / 2 - 0.22, -depth / 2 + 0.22],
          [-width / 2 + 0.22, depth / 2 - 0.22],
          [width / 2 - 0.22, depth / 2 - 0.22],
        ] as const) {
          const leg = MeshBuilder.CreateCylinder(
            `prop-${prop.id}-leg`,
            { height: prop.height - 0.1, diameter: 0.1, tessellation: 8 },
            scene,
          );
          leg.position.set(x + offsetX, (prop.height - 0.1) / 2, z + offsetZ);
          leg.material = metalMaterial;
        }

        createPropBox(
          scene,
          `prop-${prop.id}-drawer`,
          trimMaterial,
          x + width * 0.24,
          prop.height * 0.7,
          z - depth / 2 - 0.02,
          width * 0.34,
          0.18,
          0.06,
        );
      }

      continue;
    }

    if (prop.kind === "stove") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        stoneMaterial,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-top`,
        metalMaterial,
        x,
        prop.height + 0.04,
        z,
        width,
        0.08,
        depth,
      );

      for (const [offsetX, offsetZ] of [
        [-0.16, -0.18],
        [0.16, -0.18],
        [-0.16, 0.18],
        [0.16, 0.18],
      ] as const) {
        const burner = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-burner`,
          { height: 0.02, diameter: 0.16, tessellation: 12 },
          scene,
        );
        burner.position.set(x + offsetX, prop.height + 0.1, z + offsetZ);
        burner.material = darkWood;
      }

      continue;
    }

    if (prop.kind === "sink") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-rim`,
        stoneMaterial,
        x,
        prop.height + 0.04,
        z,
        width,
        0.08,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-basin`,
        feltMaterial,
        x,
        prop.height + 0.02,
        z,
        width * 0.7,
        0.06,
        depth * 0.7,
      );

      const faucet = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-faucet`,
        { height: 0.32, diameter: 0.04, tessellation: 8 },
        scene,
      );
      faucet.position.set(x, prop.height + 0.24, z - depth / 2 + 0.1);
      faucet.material = metalMaterial;

      continue;
    }

    if (prop.kind === "bed") {
      createPropBox(scene, `prop-${prop.id}-frame`, darkWood, x, 0.35, z, width, 0.4, depth);
      createPropBox(
        scene,
        `prop-${prop.id}-mattress`,
        linenMaterial,
        x,
        0.68,
        z,
        width - 0.18,
        0.28,
        depth - 0.18,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-headboard`,
        darkWood,
        x,
        0.78,
        prop.maxZ - 0.08,
        width,
        1.1,
        0.16,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-pillow`,
        linenMaterial,
        x,
        0.88,
        prop.maxZ - 0.48,
        width * 0.62,
        0.12,
        0.42,
      );

      continue;
    }

    if (prop.kind === "wardrobe") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );

      for (const side of [-1, 1]) {
        createPropBox(
          scene,
          `prop-${prop.id}-door-${side}`,
          trimMaterial,
          x + side * width * 0.24,
          prop.height / 2,
          prop.minZ - 0.04,
          width * 0.42,
          prop.height * 0.9,
          0.06,
        );

        const handle = MeshBuilder.CreateSphere(
          `prop-${prop.id}-handle-${side}`,
          { diameter: 0.08, segments: 8 },
          scene,
        );
        handle.position.set(x + side * 0.06, prop.height * 0.52, prop.minZ - 0.1);
        handle.material = metalMaterial;
      }

      continue;
    }

    if (prop.kind === "shower") {
      const trayHeight = 0.14;
      const screenHeight = prop.height - trayHeight;

      createPropBox(
        scene,
        `prop-${prop.id}-tray`,
        porcelainMaterial,
        x,
        trayHeight / 2,
        z,
        width,
        trayHeight,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-screen-south`,
        glassMaterial,
        x,
        trayHeight + screenHeight / 2,
        prop.minZ + 0.04,
        width,
        screenHeight,
        0.04,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-screen-east`,
        glassMaterial,
        prop.maxX - 0.04,
        trayHeight + screenHeight / 2,
        z,
        0.04,
        screenHeight,
        depth,
      );

      const pipe = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-pipe`,
        { height: 1.2, diameter: 0.05, tessellation: 8 },
        scene,
      );
      pipe.position.set(prop.minX + 0.1, 1.4, z);
      pipe.material = metalMaterial;

      const head = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-head`,
        { height: 0.06, diameter: 0.28, tessellation: 12 },
        scene,
      );
      head.position.set(prop.minX + 0.28, 1.96, z);
      head.material = metalMaterial;

      const drain = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-drain`,
        { height: 0.02, diameter: 0.14, tessellation: 12 },
        scene,
      );
      drain.position.set(x, trayHeight + 0.01, z);
      drain.material = metalMaterial;

      createPropBox(
        scene,
        `prop-${prop.id}-mat`,
        linenMaterial,
        prop.maxX + 0.55,
        0.03,
        z,
        0.85,
        0.04,
        1.3,
      );

      const rail = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-rail`,
        { height: 1.1, diameter: 0.04, tessellation: 8 },
        scene,
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(-11.5, 1.55, 2.22);
      rail.material = metalMaterial;

      for (const offset of [-0.28, 0.28]) {
        createPropBox(
          scene,
          `prop-${prop.id}-towel-${offset}`,
          linenMaterial,
          -11.5 + offset,
          1.16,
          2.24,
          0.44,
          0.62,
          0.05,
        );
      }

      createPropBox(
        scene,
        `prop-${prop.id}-shelf`,
        trimMaterial,
        -10.28,
        1.15,
        2.75,
        0.22,
        0.05,
        0.7,
      );

      for (const [offset, bottleMaterial] of [
        [-0.18, stoneMaterial],
        [0.16, feltMaterial],
      ] as const) {
        const bottle = MeshBuilder.CreateCylinder(
          `prop-${prop.id}-bottle-${offset}`,
          { height: 0.22, diameter: 0.09, tessellation: 10 },
          scene,
        );
        bottle.position.set(-10.28, 1.29, 2.75 + offset);
        bottle.material = bottleMaterial;
      }

      continue;
    }

    if (prop.kind === "bathtub") {
      createPropBox(
        scene,
        `prop-${prop.id}-outer`,
        stoneMaterial,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );
      createPropBox(
        scene,
        `prop-${prop.id}-water`,
        feltMaterial,
        x,
        prop.height + 0.02,
        z,
        width - 0.34,
        0.08,
        depth - 0.34,
      );

      for (const [offsetX, offsetZ, rimWidth, rimDepth] of [
        [x, prop.minZ + 0.08, width, 0.16],
        [x, prop.maxZ - 0.08, width, 0.16],
        [prop.minX + 0.08, z, 0.16, depth],
        [prop.maxX - 0.08, z, 0.16, depth],
      ] as const) {
        createPropBox(
          scene,
          `prop-${prop.id}-rim`,
          porcelainMaterial,
          offsetX,
          prop.height + 0.1,
          offsetZ,
          rimWidth,
          0.12,
          rimDepth,
        );
      }

      continue;
    }

    if (prop.kind === "toilet") {
      const base = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-base`,
        { height: 0.42, diameter: Math.min(width, depth) * 0.95, tessellation: 16 },
        scene,
      );
      base.position.set(x, 0.21, z);
      base.material = porcelainMaterial;

      createPropBox(
        scene,
        `prop-${prop.id}-tank`,
        porcelainMaterial,
        x,
        0.62,
        prop.maxZ - 0.12,
        width,
        0.42,
        depth * 0.5,
      );

      const seat = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-seat`,
        { height: 0.06, diameter: Math.min(width, depth) * 0.85, tessellation: 16 },
        scene,
      );
      seat.position.set(x, 0.45, z);
      seat.material = feltMaterial;

      continue;
    }

    if (prop.kind === "washbasin") {
      const pedestal = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-pedestal`,
        { height: prop.height * 0.7, diameter: 0.18, tessellation: 12 },
        scene,
      );
      pedestal.position.set(x, (prop.height * 0.7) / 2, z);
      pedestal.material = porcelainMaterial;

      const bowl = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-bowl`,
        { height: 0.18, diameter: Math.min(width, depth) * 0.95, tessellation: 16 },
        scene,
      );
      bowl.position.set(x, prop.height, z);
      bowl.material = porcelainMaterial;

      const water = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-water`,
        { height: 0.03, diameter: Math.min(width, depth) * 0.68, tessellation: 16 },
        scene,
      );
      water.position.set(x, prop.height + 0.11, z);
      water.material = feltMaterial;

      continue;
    }

    if (prop.kind === "crate") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );

      for (const [bandIndex, bandY] of [0.18, prop.height - 0.18].entries()) {
        createPropBox(
          scene,
          `prop-${prop.id}-band-${bandIndex}`,
          trimMaterial,
          x,
          bandY,
          z - depth / 2 - 0.03,
          width * 0.92,
          0.1,
          0.06,
        );
      }

      continue;
    }

    if (prop.kind === "warehouse-shelf") {
      createPropBox(
        scene,
        `prop-${prop.id}-body`,
        darkWood,
        x,
        prop.height / 2,
        z,
        width,
        prop.height,
        depth,
      );

      for (const [shelfIndex, shelfY] of [0.6, 1.2, 1.8, 2.4].entries()) {
        createPropBox(
          scene,
          `prop-${prop.id}-shelf-${shelfIndex}`,
          metalMaterial,
          x,
          shelfY,
          z,
          width * 1.05,
          0.08,
          depth * 0.96,
        );
      }

      continue;
    }

    if (prop.kind === "office-chair") {
      createPropBox(scene, `prop-${prop.id}-seat`, darkWood, x, 0.58, z, width, 0.16, depth);
      createPropBox(
        scene,
        `prop-${prop.id}-back`,
        rugMaterial,
        x,
        0.98,
        prop.maxZ - 0.08,
        width,
        0.7,
        0.14,
      );

      const stem = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-stem`,
        { height: 0.5, diameter: 0.09, tessellation: 10 },
        scene,
      );
      stem.position.set(x, 0.28, z);
      stem.material = metalMaterial;

      const base = MeshBuilder.CreateCylinder(
        `prop-${prop.id}-base`,
        { height: 0.08, diameter: Math.max(width, depth) * 0.9, tessellation: 12 },
        scene,
      );
      base.position.set(x, 0.05, z);
      base.material = metalMaterial;
    }
  }

  const radioX = 16.45;
  const radioZ = 9.35;
  createPropBox(scene, "prop-master-radio-body", darkWood, radioX, 0.93, radioZ, 0.62, 0.34, 0.28);
  createPropBox(
    scene,
    "prop-master-radio-grille",
    feltMaterial,
    radioX - 0.12,
    0.94,
    radioZ - 0.15,
    0.28,
    0.2,
    0.04,
  );
  createPropBox(
    scene,
    "prop-master-radio-dial",
    trimMaterial,
    radioX + 0.19,
    0.96,
    radioZ - 0.15,
    0.12,
    0.12,
    0.04,
  );

  const radioAntenna = MeshBuilder.CreateCylinder(
    "prop-master-radio-antenna",
    { height: 0.55, diameter: 0.03, tessellation: 8 },
    scene,
  );
  radioAntenna.position.set(radioX + 0.25, 1.35, radioZ + 0.08);
  radioAntenna.rotation.z = -0.18;
  radioAntenna.material = metalMaterial;

  const treeTrunks: Mesh[] = [];
  const treeCanopies: Mesh[] = [];

  for (const prop of ISLAND_TREES) {
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;
    const trunkHeight = prop.height * 0.55;
    const trunk = MeshBuilder.CreateCylinder(
      `island-tree-${prop.id}-trunk`,
      { height: trunkHeight, diameter: 0.5, tessellation: 8 },
      scene,
    );
    trunk.position.set(x, trunkHeight / 2, z);
    trunk.material = darkWood;
    treeTrunks.push(trunk);

    for (const [layer, offsetY, scale, offsetX, offsetZ] of [
      [0, trunkHeight + 0.35, 0.9, 0, 0],
      [1, trunkHeight + 1, 0.68, 0.3, 0.18],
    ] as const) {
      const canopy = MeshBuilder.CreateSphere(
        `island-tree-${prop.id}-canopy-${layer}`,
        { diameter: 2.4 * scale, segments: 8 },
        scene,
      );
      canopy.position.set(x + offsetX, offsetY, z + offsetZ);
      canopy.material = foliageMaterial;
      treeCanopies.push(canopy);
    }
  }

  const mergedTrunks = Mesh.MergeMeshes(treeTrunks, true, true);

  if (mergedTrunks) {
    mergedTrunks.name = "island-foliage-trunks";
    mergedTrunks.material = darkWood;
  }

  const mergedCanopies = Mesh.MergeMeshes(treeCanopies, true, true);

  if (mergedCanopies) {
    mergedCanopies.name = "island-foliage-canopies";
    mergedCanopies.material = foliageMaterial;
  }

  const islandRocks: Mesh[] = [];

  for (const prop of ISLAND_ROCKS) {
    const x = (prop.minX + prop.maxX) / 2;
    const z = (prop.minZ + prop.maxZ) / 2;
    const rock = MeshBuilder.CreateSphere(
      `island-rock-${prop.id}`,
      { diameter: prop.height * 2, segments: 6 },
      scene,
    );
    rock.position.set(x, prop.height * 0.35, z);
    rock.scaling.set(1, 0.55, 0.85);
    rock.material = stoneMaterial;
    islandRocks.push(rock);
  }

  const mergedRocks = Mesh.MergeMeshes(islandRocks, true, true);

  if (mergedRocks) {
    mergedRocks.name = "island-rocks";
    mergedRocks.material = stoneMaterial;
  }

  const islandAmbientMeshes: AbstractMesh[] = [];
  let islandLanternIndex = 0;

  const addIslandLantern = (x: number, z: number, groundY = 0.06): void => {
    const index = islandLanternIndex++;
    const base = MeshBuilder.CreateCylinder(
      `island-lantern-${index}-base`,
      { height: 0.18, diameter: 0.34, tessellation: 10 },
      scene,
    );
    base.position.set(x, groundY + 0.09, z);
    base.material = metalMaterial;

    const post = MeshBuilder.CreateCylinder(
      `island-lantern-${index}-post`,
      { height: 1.9, diameter: 0.1, tessellation: 8 },
      scene,
    );
    post.position.set(x, groundY + 1.13, z);
    post.material = metalMaterial;

    const globe = MeshBuilder.CreateSphere(
      `island-lantern-${index}-globe`,
      { diameter: 0.26, segments: 10 },
      scene,
    );
    globe.position.set(x, groundY + 2.2, z);
    globe.material = candleMaterial;

    const cap = MeshBuilder.CreateCylinder(
      `island-lantern-${index}-cap`,
      { height: 0.1, diameter: 0.4, tessellation: 8 },
      scene,
    );
    cap.position.set(x, groundY + 2.37, z);
    cap.material = metalMaterial;

    islandAmbientMeshes.push(base, post, globe, cap);
  };

  for (const [x, z] of [
    [-9.1, -28],
    [-4.9, -28],
    [-9.1, -16],
    [-4.9, -16],
    [-14, -20.5],
    [8, -20.5],
    [0, 16],
    [24, -20.5],
  ] as const) {
    addIslandLantern(x, z);
  }

  const dockDeck = createPropBox(
    scene,
    "island-dock-deck",
    darkWood,
    -7,
    0.12,
    -43.5,
    2.6,
    0.16,
    7.6,
  );
  const dockBeamWest = createPropBox(
    scene,
    "island-dock-beam-west",
    darkWood,
    -8.1,
    0.02,
    -43.5,
    0.18,
    0.18,
    7.4,
  );
  const dockBeamEast = createPropBox(
    scene,
    "island-dock-beam-east",
    darkWood,
    -5.9,
    0.02,
    -43.5,
    0.18,
    0.18,
    7.4,
  );
  islandAmbientMeshes.push(dockDeck, dockBeamWest, dockBeamEast);

  for (const [index, [x, z]] of (
    [
      [-8.2, -40.2],
      [-5.8, -40.2],
      [-8.2, -46.8],
      [-5.8, -46.8],
    ] as const
  ).entries()) {
    const post = MeshBuilder.CreateCylinder(
      `island-dock-post-${index}`,
      { height: 1.5, diameter: 0.24, tessellation: 10 },
      scene,
    );
    post.position.set(x, -0.12, z);
    post.material = darkWood;
    islandAmbientMeshes.push(post);
  }

  addIslandLantern(-7, -40.4, 0.26);

  roomDetails.trackMeshes("island", islandAmbientMeshes);

  const load = (file: string) => loadNatureModel(scene, file).catch(() => null);
  const scatteredIslandPoints = (count: number, offset: number) =>
    Array.from({ length: count }, (_, index) => {
      const angle = index * 2.399963229728653 + offset;
      const radius = 16 + ((index * 17) % 25);
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius - 4,
        rotation: angle,
      };
    }).filter(
      (point) =>
        findMansionZone(point.x, point.z)?.id === "island" && Math.hypot(point.x, point.z) < 39,
    );

  void (async () => {
    const models = await Promise.all([
      load("tree_oak.glb"),
      load("tree_pineTallA.glb"),
      load("tree_pineRoundA.glb"),
      load("tree_default.glb"),
    ]);
    const loaded: NatureModel[] = [];

    for (const model of models) {
      if (!model) {
        return;
      }

      loaded.push(model);
    }

    const treeWidths = [3.2, 1.95, 2.55, 2.9];

    for (const [variant, model] of loaded.entries()) {
      const placements = ISLAND_TREES.flatMap((prop, index): NaturePlacement[] =>
        index % loaded.length !== variant
          ? []
          : [
              {
                x: (prop.minX + prop.maxX) / 2,
                y: 0.06,
                z: (prop.minZ + prop.maxZ) / 2,
                width: treeWidths[variant] ?? 2.7,
                height: prop.height,
                depth: treeWidths[variant] ?? 2.7,
                rotation: index * 0.7,
              },
            ],
      );
      placeNatureModel(scene, roomDetails, model, `island-tree-${variant}`, placements, true);
    }

    mergedTrunks?.setEnabled(false);
    mergedCanopies?.setEnabled(false);
  })();

  void load("rock_largeA.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = ISLAND_ROCKS.map((prop, index) => ({
      x: (prop.minX + prop.maxX) / 2,
      y: 0.06,
      z: (prop.minZ + prop.maxZ) / 2,
      width: (prop.maxX - prop.minX) * 1.15,
      height: prop.height,
      depth: (prop.maxZ - prop.minZ) * 1.15,
      rotation: index * 0.9,
    }));
    placeNatureModel(scene, roomDetails, model, "island-rock", placements, true);
    mergedRocks?.setEnabled(false);
  });

  void load("rock_smallFlatA.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = scatteredIslandPoints(12, 2.4).map((point) => ({
      ...point,
      y: 0.065,
      width: 0.55,
      height: 0.16,
      depth: 0.5,
    }));
    placeNatureModel(scene, roomDetails, model, "island-pebble", placements, false);
  });

  void Promise.all([load("grass_large.glb"), load("grass_leafsLarge.glb")]).then(
    ([grass, leafs]) => {
      if (grass) {
        const placements: NaturePlacement[] = scatteredIslandPoints(18, 0.3).map((point) => ({
          ...point,
          y: 0.06,
          width: 0.7,
          height: 0.45,
          depth: 0.7,
        }));
        placeNatureModel(scene, roomDetails, grass, "island-grass-tuft", placements, false);
      }

      if (leafs) {
        const placements: NaturePlacement[] = scatteredIslandPoints(16, 1.7).map((point) => ({
          ...point,
          y: 0.06,
          width: 0.65,
          height: 0.3,
          depth: 0.65,
        }));
        placeNatureModel(scene, roomDetails, leafs, "island-grass-leaf", placements, false);
      }
    },
  );

  const flowerFiles = [
    ["flower_purpleA.glb", 0.4],
    ["flower_yellowA.glb", 1.8],
    ["flower_redA.glb", 3.1],
  ] as const;

  for (const [file, offset] of flowerFiles) {
    void load(file).then((model) => {
      if (!model) {
        return;
      }

      const placements: NaturePlacement[] = scatteredIslandPoints(8, offset).map((point) => ({
        ...point,
        y: 0.06,
        width: 0.28,
        height: 0.36,
        depth: 0.28,
      }));
      placeNatureModel(scene, roomDetails, model, `island-${file}`, placements, false);
    });
  }

  void load("crops_dirtRow.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = [
      ...Array.from({ length: 10 }, (_, index) => ({
        x: -7,
        y: 0.095,
        z: -33 + index * 2.45,
        width: 2.1,
        height: 0.05,
        depth: 1.2,
        rotation: Math.PI / 2,
      })),
      ...Array.from({ length: 12 }, (_, index) => ({
        x: -18 + index * 2.6,
        y: 0.095,
        z: -19,
        width: 2.1,
        height: 0.05,
        depth: 1.2,
        rotation: 0,
      })),
    ];
    placeNatureModel(scene, roomDetails, model, "island-dirt-path", placements, false);
  });

  void load("crops_dirtSingle.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = scatteredIslandPoints(10, 4.6).map((point) => ({
      ...point,
      y: 0.095,
      width: 0.65,
      height: 0.08,
      depth: 0.55,
    }));
    placeNatureModel(scene, roomDetails, model, "island-dirt-patch", placements, false);
  });

  void Promise.all([load("canoe.glb"), load("canoe_paddle.glb")]).then(([canoe, paddle]) => {
    if (canoe) {
      const placements: NaturePlacement[] = [
        { x: -10.2, y: -0.55, z: -45.2, width: 0.9, height: 0.5, depth: 3.2, rotation: 0 },
        { x: 31, y: -0.02, z: 32, width: 0.9, height: 0.5, depth: 3.2, rotation: -1.1 },
      ];
      placeNatureModel(scene, roomDetails, canoe, "island-canoe", placements, true);
    }

    if (paddle) {
      const placements: NaturePlacement[] = [
        { x: -10.1, y: -0.45, z: -45.2, width: 0.16, height: 0.12, depth: 1.5, rotation: 0.2 },
        { x: 30.3, y: 0.02, z: 32.8, width: 0.16, height: 0.12, depth: 1.5, rotation: -0.8 },
      ];
      placeNatureModel(scene, roomDetails, paddle, "island-paddle", placements, false);
    }
  });

  void load("path_wood.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = Array.from({ length: 7 }, (_, index) => ({
      x: -7,
      y: 0.18,
      z: -40.2 - index * 1.15,
      width: 2.5,
      height: 0.08,
      depth: 1.15,
    }));
    placeNatureModel(scene, roomDetails, model, "island-dock-plank", placements, false);
  });

  void load("fence_planks.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = [18, 20, 22, 24].map((x) => ({
      x,
      y: 0.06,
      z: -23.5,
      width: 2,
      height: 1.1,
      depth: 0.2,
    }));
    placeNatureModel(scene, roomDetails, model, "island-fence", placements, false);
  });

  void load("sign.glb").then((model) => {
    if (!model) {
      return;
    }

    placeNatureModel(
      scene,
      roomDetails,
      model,
      "island-dock-sign",
      [{ x: -4.3, y: 0.06, z: -39.7, width: 0.9, height: 1.25, depth: 0.2, rotation: -0.45 }],
      false,
    );
  });

  void load("log.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = [
      { x: 14.4, y: 0.06, z: -6.2, width: 0.55, height: 0.45, depth: 1.8, rotation: 0.35 },
      { x: 17.1, y: 0.06, z: -7.2, width: 0.55, height: 0.45, depth: 1.8, rotation: -0.2 },
    ];
    placeNatureModel(scene, roomDetails, model, "island-log-seat", placements, false);
  });

  void load("log_stack.glb").then((model) => {
    if (!model) {
      return;
    }

    placeNatureModel(
      scene,
      roomDetails,
      model,
      "island-log-stack",
      [{ x: 24, y: 0.06, z: -9, width: 1.3, height: 0.85, depth: 1.6, rotation: 0.15 }],
      false,
    );
  });

  void load("plant_bushLarge.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = scatteredIslandPoints(14, 5.2).map((point) => ({
      ...point,
      y: 0.06,
      width: 1.2,
      height: 0.65,
      depth: 1.2,
    }));
    placeNatureModel(scene, roomDetails, model, "island-bush", placements, false);
  });

  void load("stump_old.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = [
      { x: 13.2, y: 0.06, z: -4.6, width: 0.7, height: 0.52, depth: 0.7, rotation: 0.2 },
      { x: 18.3, y: 0.06, z: -5.4, width: 0.65, height: 0.48, depth: 0.65, rotation: -0.4 },
      { x: 15.7, y: 0.06, z: -9.2, width: 0.6, height: 0.45, depth: 0.6, rotation: 0.9 },
    ];
    placeNatureModel(scene, roomDetails, model, "island-stump", placements, false);
  });

  void load("mushroom_redGroup.glb").then((model) => {
    if (!model) {
      return;
    }

    const placements: NaturePlacement[] = [
      { x: 13.5, y: 0.06, z: -4.3, width: 0.4, height: 0.35, depth: 0.4 },
      { x: 18.6, y: 0.06, z: -5.1, width: 0.36, height: 0.32, depth: 0.36 },
    ];
    placeNatureModel(scene, roomDetails, model, "island-mushroom", placements, false);
  });

  const kitchenLight = new PointLight("kitchen-light", new Vector3(-19, 4.5, 6), scene);
  kitchenLight.diffuse = Color3.FromHexString("#FFD9A0");
  kitchenLight.intensity = 4;
  kitchenLight.range = 8;

  const northHallLight = new PointLight("north-hall-light", new Vector3(-14.75, 4.5, 6), scene);
  northHallLight.diffuse = Color3.FromHexString("#FFE0B0");
  northHallLight.intensity = 3;
  northHallLight.range = 7;

  const bedroomLight = new PointLight("bedroom-light", new Vector3(-11.8, 4.5, 4.5), scene);
  bedroomLight.diffuse = Color3.FromHexString("#FFC98A");
  bedroomLight.intensity = 4;
  bedroomLight.range = 7;

  const bathroomLight = new PointLight("bathroom-light", new Vector3(-11.7, 4.5, 8.5), scene);
  bathroomLight.diffuse = Color3.FromHexString("#C9D4E0");
  bathroomLight.intensity = 3;
  bathroomLight.range = 6;

  const officeLight = new PointLight("office-light", new Vector3(13, 4.5, 5), scene);
  officeLight.diffuse = Color3.FromHexString("#FFE0B0");
  officeLight.intensity = 5;
  officeLight.range = 9;

  const masterBedroomLight = new PointLight("master-bedroom-light", new Vector3(19, 4.5, 5), scene);
  masterBedroomLight.diffuse = Color3.FromHexString("#FFC98A");
  masterBedroomLight.intensity = 4.5;
  masterBedroomLight.range = 8;

  const warehouseLight = new PointLight("warehouse-light", new Vector3(31, 3.6, -19), scene);
  warehouseLight.diffuse = Color3.FromHexString("#D8CBB3");
  warehouseLight.intensity = 4;
  warehouseLight.range = 9;

  const loungeLight = new PointLight("lounge-light", new Vector3(7, 4.6, -6.5), scene);
  loungeLight.diffuse = Color3.FromHexString("#FFD9A0");
  loungeLight.intensity = 4;
  loungeLight.range = 8;

  const chain = MeshBuilder.CreateCylinder(
    "chandelier-chain",
    { height: 1.4, diameter: 0.05, tessellation: 8 },
    scene,
  );
  chain.position.set(0, 5.7, 0);
  chain.material = trimMaterial;

  const chandelier = MeshBuilder.CreateCylinder(
    "chandelier",
    { height: 0.14, diameter: 1.5, tessellation: 20 },
    scene,
  );
  chandelier.position.set(0, 4.95, 0);
  chandelier.material = trimMaterial;

  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    const bulb = MeshBuilder.CreateSphere(
      `chandelier-bulb-${index}`,
      { diameter: 0.18, segments: 8 },
      scene,
    );
    bulb.position.set(Math.cos(angle) * 0.65, 4.85, Math.sin(angle) * 0.65);
    bulb.material = candleMaterial;
  }

  const entranceChain = MeshBuilder.CreateCylinder(
    "entrance-chandelier-chain",
    { height: 1.2, diameter: 0.04, tessellation: 8 },
    scene,
  );
  entranceChain.position.set(-7, 5.75, -5.5);
  entranceChain.material = trimMaterial;

  const entranceChandelier = MeshBuilder.CreateCylinder(
    "entrance-chandelier",
    { height: 0.14, diameter: 1.3, tessellation: 20 },
    scene,
  );
  entranceChandelier.position.set(-7, 5.05, -5.5);
  entranceChandelier.material = trimMaterial;

  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    const bulb = MeshBuilder.CreateSphere(
      `entrance-chandelier-bulb-${index}`,
      { diameter: 0.16, segments: 8 },
      scene,
    );
    bulb.position.set(-7 + Math.cos(angle) * 0.55, 4.95, -5.5 + Math.sin(angle) * 0.55);
    bulb.material = candleMaterial;
  }

  const ambient = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.38;
  ambient.diffuse = Color3.FromHexString("#C9D4E0");
  ambient.groundColor = Color3.FromHexString("#241B17");

  const moonlight = new DirectionalLight("moonlight", new Vector3(-0.4, -1, 0.3), scene);
  moonlight.position = new Vector3(8, 9, -8);
  moonlight.intensity = 1.1;
  moonlight.diffuse = Color3.FromHexString("#9FB6D8");

  const windowLight = new PointLight("window-light", new Vector3(7, 3.2, 8.8), scene);
  windowLight.intensity = 9;
  windowLight.range = 9;
  windowLight.diffuse = Color3.FromHexString("#8FB4D8");

  const chandelierLight = new PointLight("chandelier-light", new Vector3(0, 4.6, 0), scene);
  chandelierLight.intensity = 14;
  chandelierLight.range = 15;
  chandelierLight.diffuse = Color3.FromHexString("#FFB35C");

  const fireLight = new PointLight("fire-light", new Vector3(-6.4, 1, 8.6), scene);
  fireLight.intensity = 10;
  fireLight.range = 8;
  fireLight.diffuse = Color3.FromHexString("#FF7A3D");

  const entranceLight = new PointLight("entrance-light", new Vector3(-7, 4.6, -5.5), scene);
  entranceLight.intensity = 9;
  entranceLight.range = 9;
  entranceLight.diffuse = Color3.FromHexString("#FFB35C");

  const boardLight = new PointLight("entrance-board-light", new Vector3(-9.2, 2.6, -4.7), scene);
  boardLight.intensity = 3;
  boardLight.range = 4;
  boardLight.diffuse = Color3.FromHexString("#7FD1B9");

  const panelLight = new PointLight("entrance-panel-light", new Vector3(-2.7, 2.6, -8.4), scene);
  panelLight.intensity = 3;
  panelLight.range = 4;
  panelLight.diffuse = Color3.FromHexString("#7FD1B9");

  const occluderPrefixes = [
    "wall-",
    "door-lintel-",
    "door-jamb-",
    "door-leaf-",
    "door-panel-",
    "room-sign-",
    "baseboard-",
    "front-door-",
    "prop-",
    "window-frame",
    "fireplace",
    "hearth",
    "mantel",
    "painting-frame",
    "painting-canvas",
    "table-",
    "chair-",
    "ceiling",
    "office-ceiling",
    "master-bedroom-ceiling",
    "warehouse-ceiling",
  ];

  roomDetails.classifyStaticDetails();

  for (const mesh of scene.meshes) {
    if (occluderPrefixes.some((prefix) => mesh.name.startsWith(prefix))) {
      const metadata = mesh.metadata as Record<string, unknown> | null;
      mesh.metadata = { ...(metadata ?? {}), occluder: true };
    }
  }

  // Fusionar mallas interiores opacas por zona y material para reducir draw calls
  const byZoneAndMaterial = new Map<string, Map<Material | null, AbstractMesh[]>>();

  for (const mesh of scene.meshes) {
    const metadata = mesh.metadata as Record<string, unknown> | null;
    const zoneId = metadata?.roomDetailZone as string | undefined;
    if (!zoneId) continue;
    if (metadata?.occluder === true) continue;
    const material = mesh.material;
    if (
      material &&
      typeof material.needAlphaBlending === "function" &&
      material.needAlphaBlending()
    )
      continue;
    const byMat = byZoneAndMaterial.get(zoneId) ?? new Map<Material | null, AbstractMesh[]>();
    const group = byMat.get(material) ?? [];
    group.push(mesh);
    byMat.set(material, group);
    byZoneAndMaterial.set(zoneId, byMat);
  }

  for (const [zoneId, byMat] of byZoneAndMaterial) {
    for (const [material, group] of byMat) {
      if (group.length <= 1) continue;
      const m = Mesh.MergeMeshes(group as Mesh[], true, true);

      if (m) {
        m.name = `interior-merged-${zoneId}-${material?.name ?? "unknown"}`;
        m.metadata = { roomDetailZone: zoneId };
        m.computeWorldMatrix(true);
        m.freezeWorldMatrix();
        m.doNotSyncBoundingInfo = true;
      }
    }
  }

  roomDetails.update(null);

  return roomDetails;
}
