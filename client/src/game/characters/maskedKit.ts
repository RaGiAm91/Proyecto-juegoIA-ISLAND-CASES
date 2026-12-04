import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Bone } from "@babylonjs/core/Bones/bone";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import "@babylonjs/core/Meshes/Builders/planeBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";
import "@babylonjs/core/Meshes/Builders/torusBuilder";
import "@babylonjs/core/Meshes/instancedMesh";

type Part = "mask" | "eyes" | "trim" | "band" | "epaulette";

const TEAM_PARTS: readonly Part[] = ["trim", "band", "epaulette"];
const ATLAS_COLUMNS = 5;
const ATLAS_ROWS = 4;
const ATLAS_CELL = 128;
const FACE_HEIGHT = 1.68;
const FACE_DEPTH = 0.07;
const BACK_DEPTH = -0.16;
export const MAX_BACK_NUMBER = ATLAS_COLUMNS * ATLAS_ROWS;

export interface Bones {
  head: Bone;
  chest: Bone;
  upperArmL: Bone;
  lowerArmL: Bone;
  upperArmR: Bone;
  lowerArmR: Bone;
}

export interface KitInstance {
  setColor: (color: string) => void;
  setNumber: (value: number | null) => void;
  dispose: () => void;
}

interface Anchor {
  node: TransformNode;
  bindWorld: Matrix;
  position: Vector3;
}

interface Placement {
  part: Part;
  parent: TransformNode;
  mesh: InstancedMesh;
}

function hidden(mesh: Mesh): Mesh {
  mesh.isVisible = false;
  mesh.isPickable = false;
  return mesh;
}

function buildAtlas(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture(
    "back-number-atlas",
    { width: ATLAS_COLUMNS * ATLAS_CELL, height: ATLAS_ROWS * ATLAS_CELL },
    scene,
    true,
  );
  const context = texture.getContext() as unknown as CanvasRenderingContext2D;
  context.clearRect(0, 0, ATLAS_COLUMNS * ATLAS_CELL, ATLAS_ROWS * ATLAS_CELL);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 108px 'Josefin Sans', 'Arial Black', sans-serif";
  context.lineJoin = "round";

  for (let index = 0; index < MAX_BACK_NUMBER; index += 1) {
    const x = (index % ATLAS_COLUMNS) * ATLAS_CELL + ATLAS_CELL / 2;
    const y = Math.floor(index / ATLAS_COLUMNS) * ATLAS_CELL + ATLAS_CELL / 2 + 8;
    context.fillStyle = "#FFFFFF";
    context.fillText(String(index + 1), x, y, ATLAS_CELL - 10);
  }

  texture.hasAlpha = true;
  texture.update(true);
  return texture;
}

export function createMaskedKit(scene: Scene) {
  const porcelain = new PBRMaterial("mask-porcelain", scene);
  porcelain.albedoColor = Color3.FromHexString("#EDE7DC");
  porcelain.roughness = 0.22;
  porcelain.metallic = 0;
  porcelain.emissiveColor = Color3.FromHexString("#2A2724");

  const hollow = new StandardMaterial("mask-hollow", scene);
  hollow.diffuseColor = Color3.Black();
  hollow.specularColor = Color3.Black();
  hollow.disableLighting = true;

  const mask = hidden(
    MeshBuilder.CreateSphere("mask-source", { diameter: 1, segments: 18, slice: 0.5 }, scene),
  );
  mask.rotation.x = Math.PI / 2;
  mask.bakeCurrentTransformIntoVertices();
  mask.material = porcelain;

  const eyes = hidden(
    Mesh.MergeMeshes(
      [-1, 1].map((side) => {
        const eye = MeshBuilder.CreateSphere(
          `mask-eye-${side}`,
          { diameter: 1, segments: 8 },
          scene,
        );
        eye.scaling.set(0.28, 0.13, 0.12);
        eye.rotation.z = side * 0.22;
        eye.position.set(side * 0.2, 0.12, 0.47);
        return eye;
      }),
      true,
    ) as Mesh,
  );
  eyes.name = "mask-eyes-source";
  eyes.material = hollow;

  const sources = new Map<string, Mesh>();
  const teamMaterials = new Map<string, StandardMaterial>();
  const numberMaterials = new Map<string, StandardMaterial>();
  const atlas = buildAtlas(scene);

  const teamMaterial = (color: string): StandardMaterial => {
    let material = teamMaterials.get(color);

    if (!material) {
      const team = Color3.FromHexString(color);
      material = new StandardMaterial(`kit-team-${color}`, scene);
      material.diffuseColor = team.scale(0.6);
      material.emissiveColor = team.scale(0.55);
      material.specularColor = new Color3(0.15, 0.15, 0.15);
      teamMaterials.set(color, material);
    }

    return material;
  };

  const numberMaterial = (color: string): StandardMaterial => {
    let material = numberMaterials.get(color);

    if (!material) {
      material = new StandardMaterial(`kit-number-${color}`, scene);
      material.diffuseColor = Color3.Black();
      material.specularColor = Color3.Black();
      material.emissiveColor = Color3.FromHexString(color);
      material.opacityTexture = atlas;
      material.disableLighting = true;
      numberMaterials.set(color, material);
    }

    return material;
  };

  const source = (part: Part, color: string): Mesh => {
    if (part === "mask") {
      return mask;
    }

    if (part === "eyes") {
      return eyes;
    }

    const key = `${part}-${color}`;
    let mesh = sources.get(key);

    if (!mesh) {
      if (part === "trim") {
        const brow = MeshBuilder.CreateTorus(
          `kit-trim-${color}`,
          { diameter: 1, thickness: 0.1, tessellation: 28 },
          scene,
        );
        brow.rotation.x = Math.PI / 2;
        brow.bakeCurrentTransformIntoVertices();
        const rims = [-1, 1].map((side) => {
          const rim = MeshBuilder.CreateTorus(
            `kit-rim-${side}`,
            { diameter: 0.34, thickness: 0.07, tessellation: 16 },
            scene,
          );
          rim.rotation.x = Math.PI / 2;
          rim.scaling.set(1, 1, 0.55);
          rim.rotation.z = side * 0.22;
          rim.position.set(side * 0.2, 0.12, 0.47);
          return rim;
        });
        mesh = Mesh.MergeMeshes([brow, ...rims], true) as Mesh;
      } else if (part === "band") {
        mesh = MeshBuilder.CreateCylinder(
          `kit-band-${color}`,
          { diameter: 1, height: 1, tessellation: 12 },
          scene,
        );
      } else {
        mesh = MeshBuilder.CreateSphere(
          `kit-epaulette-${color}`,
          { diameter: 1, segments: 10, slice: 0.55 },
          scene,
        );
      }

      mesh.name = key;
      mesh.material = teamMaterial(color);
      hidden(mesh);
      sources.set(key, mesh);
    }

    return mesh;
  };

  const attach = (
    node: TransformNode,
    holder: TransformNode,
    anchor: Anchor,
    position: Vector3,
    scaling: Vector3,
    rotation: Quaternion,
  ): void => {
    const local = Matrix.Compose(scaling, rotation, position).multiply(holder.getWorldMatrix());
    const offset = local.multiply(anchor.bindWorld.clone().invert());
    node.parent = anchor.node;
    node.rotationQuaternion ??= Quaternion.Identity();
    offset.decompose(node.scaling, node.rotationQuaternion, node.position);
  };

  const place = (
    part: Part,
    color: string,
    holder: TransformNode,
    anchor: Anchor,
    position: Vector3,
    scaling: Vector3,
    rotation: Quaternion,
  ): Placement => {
    const mesh = source(part, color).createInstance(`${part}-${holder.name}`);
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    attach(mesh, holder, anchor, position, scaling, rotation);
    return { part, parent: anchor.node, mesh };
  };

  return (holder: TransformNode, skin: AbstractMesh, bones: Bones, color: string): KitInstance => {
    holder.computeWorldMatrix(true);
    skin.computeWorldMatrix(true);
    const toHolder = holder.getWorldMatrix().clone().invert();
    const anchor = (bone: Bone): Anchor => {
      const node = bone.getTransformNode() as TransformNode;
      const bindWorld = bone
        .getAbsoluteInverseBindMatrix()
        .clone()
        .invert()
        .multiply(skin.getWorldMatrix());
      const position = Vector3.TransformCoordinates(Vector3.Zero(), bindWorld.multiply(toHolder));
      return { node, bindWorld, position };
    };
    const head = anchor(bones.head);
    const chest = anchor(bones.chest);
    const identity = Quaternion.Identity();
    const faceCenter = new Vector3(0, FACE_HEIGHT, FACE_DEPTH);
    const faceSize = new Vector3(0.21, 0.27, 0.15);
    const placements: Placement[] = [
      place("mask", color, holder, head, faceCenter, faceSize, identity),
      place("eyes", color, holder, head, faceCenter, faceSize, identity),
      place(
        "trim",
        color,
        holder,
        head,
        faceCenter,
        new Vector3(faceSize.x * 1.02, faceSize.y * 1.02, faceSize.z),
        identity,
      ),
    ];

    for (const [upperBone, lowerBone] of [
      [bones.upperArmL, bones.lowerArmL],
      [bones.upperArmR, bones.lowerArmR],
    ] as const) {
      const upper = anchor(upperBone);
      const end = anchor(lowerBone).position;
      const start = upper.position;
      const direction = end.subtract(start).normalize();
      const along = Quaternion.Identity();
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction, along);
      placements.push(
        place(
          "band",
          color,
          holder,
          upper,
          Vector3.Lerp(start, end, 0.3),
          new Vector3(0.13, 0.17, 0.13),
          along,
        ),
      );
      placements.push(
        place(
          "epaulette",
          color,
          holder,
          upper,
          Vector3.Lerp(start, end, 0.06).add(new Vector3(0, 0.03, 0)),
          new Vector3(0.15, 0.09, 0.14),
          Quaternion.Identity(),
        ),
      );
    }

    const number = MeshBuilder.CreatePlane(
      `back-number-${holder.name}`,
      { width: 0.34, height: 0.34, updatable: true },
      scene,
    );
    number.isPickable = false;
    number.alwaysSelectAsActiveMesh = true;
    number.material = numberMaterial(color);
    attach(
      number,
      holder,
      chest,
      new Vector3(0, chest.position.y - 0.02, BACK_DEPTH),
      Vector3.One(),
      identity,
    );
    number.setEnabled(false);
    let currentNumber: number | null = null;

    const setNumber = (value: number | null): void => {
      if (value === currentNumber) {
        return;
      }

      currentNumber = value;

      if (value === null || value < 1 || value > MAX_BACK_NUMBER) {
        number.setEnabled(false);
        return;
      }

      const index = value - 1;
      const u0 = (index % ATLAS_COLUMNS) / ATLAS_COLUMNS;
      const u1 = u0 + 1 / ATLAS_COLUMNS;
      const v1 = 1 - Math.floor(index / ATLAS_COLUMNS) / ATLAS_ROWS;
      const v0 = v1 - 1 / ATLAS_ROWS;
      number.updateVerticesData(VertexBuffer.UVKind, [u0, v0, u1, v0, u1, v1, u0, v1]);
      number.setEnabled(true);
    };

    return {
      setColor(next) {
        number.material = numberMaterial(next);

        for (const placement of placements) {
          if (!TEAM_PARTS.includes(placement.part)) {
            continue;
          }

          const old = placement.mesh;
          const fresh = source(placement.part, next).createInstance(old.name);
          fresh.isPickable = false;
          fresh.alwaysSelectAsActiveMesh = true;
          fresh.parent = placement.parent;
          fresh.position.copyFrom(old.position);
          fresh.scaling.copyFrom(old.scaling);
          fresh.rotationQuaternion = old.rotationQuaternion?.clone() ?? null;
          old.dispose();
          placement.mesh = fresh;
        }
      },
      setNumber,
      dispose() {
        for (const placement of placements) {
          placement.mesh.dispose();
        }

        number.dispose();
      },
    };
  };
}
