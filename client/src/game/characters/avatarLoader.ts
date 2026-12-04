import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Material } from "@babylonjs/core/Materials/material";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

import type { AvatarFactory, AvatarInstance } from "./AvatarLibrary";

const MODEL_URL = `${import.meta.env.BASE_URL}models/characters/business-man.glb`;
const TARGET_HEIGHT = 1.78;
const WALK_SPEED = 1.6;
const RUN_SPEED = 5.5;
const TINTED = new Set(["Suit", "Tie"]);

type Clip = "idle" | "walk" | "run" | "death";

const CLIP_NAMES: Record<Clip, string> = {
  idle: "Idle",
  walk: "Walk",
  run: "Run",
  death: "Death",
};

async function ensureGltfLoader(): Promise<void> {
  await Promise.all([
    import("@babylonjs/loaders/glTF/glTFFileLoader"),
    import("@babylonjs/loaders/glTF/2.0"),
  ]);
}

function clipName(group: AnimationGroup): string {
  const name = group.name;
  const bar = name.lastIndexOf("|");
  return bar >= 0 ? name.slice(bar + 1) : name;
}

function createPalette(scene: Scene, container: AssetContainer) {
  const originals = new Map<string, PBRMaterial>();

  for (const material of container.materials) {
    if (material instanceof PBRMaterial && TINTED.has(material.name)) {
      originals.set(material.name, material);
    }
  }

  const cache = new Map<string, Map<string, Material>>();

  const tinted = (name: string, color: string): Material | null => {
    const original = originals.get(name);

    if (!original) {
      return null;
    }

    let byColor = cache.get(color);

    if (!byColor) {
      byColor = new Map();
      cache.set(color, byColor);
    }

    const existing = byColor.get(name);

    if (existing) {
      return existing;
    }

    const team = Color3.FromHexString(color);
    const material = original.clone(`avatar-${name}-${color}`);
    material.albedoColor =
      name === "Tie"
        ? team.scale(0.9)
        : Color3.Lerp(Color3.FromHexString("#14121A"), team.scale(0.55), 0.5);
    material.roughness = name === "Tie" ? 0.45 : 0.75;
    byColor.set(name, material);
    return material;
  };

  const multiCache = new Map<string, MultiMaterial>();

  return (mesh: AbstractMesh, color: string): void => {
    const material = mesh.material;

    if (!material) {
      return;
    }

    if (material instanceof MultiMaterial) {
      const key = `${material.name}-${color}`;
      let multi = multiCache.get(key);

      if (!multi) {
        multi = new MultiMaterial(`avatar-multi-${key}`, scene);
        multi.subMaterials = material.subMaterials.map((sub) =>
          sub ? (tinted(sub.name, color) ?? sub) : sub,
        );
        multiCache.set(key, multi);
      }

      mesh.material = multi;
      return;
    }

    const metadata = mesh.metadata as { avatarMaterial?: string } | null;
    const name = metadata?.avatarMaterial ?? material.name;

    if (TINTED.has(name)) {
      mesh.metadata = { ...metadata, avatarMaterial: name };
      mesh.material = tinted(name, color) ?? material;
    }
  };
}

export async function loadAvatarFactory(scene: Scene): Promise<AvatarFactory | null> {
  try {
    await ensureGltfLoader();
    const container = await LoadAssetContainerAsync(MODEL_URL, scene);

    if (scene.isDisposed) {
      container.dispose();
      return null;
    }

    const probe = container.instantiateModelsToScene((name) => `avatar-probe-${name}`, false);
    const probeRoot = probe.rootNodes[0];
    let scale = 1;

    if (probeRoot instanceof TransformNode) {
      const { min, max } = probeRoot.getHierarchyBoundingVectors(true);
      const height = max.y - min.y;
      scale = height > 0.01 ? TARGET_HEIGHT / height : 1;
    }

    probe.dispose();
    const paint = createPalette(scene, container);
    let counter = 0;

    return (parent, color): AvatarInstance | null => {
      const id = counter++;
      const entries = container.instantiateModelsToScene((name) => `avatar-${id}-${name}`, false);
      const holder = new TransformNode(`avatar-${id}`, scene);
      holder.parent = parent;
      holder.scaling.setAll(scale);

      for (const node of entries.rootNodes) {
        node.parent = holder;
      }

      const meshes = holder.getChildMeshes(false);

      for (const mesh of meshes) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        mesh.alwaysSelectAsActiveMesh = true;
        paint(mesh, color);
      }

      const clips = new Map<Clip, AnimationGroup>();

      for (const group of entries.animationGroups) {
        group.stop();
        const clip = (Object.keys(CLIP_NAMES) as Clip[]).find(
          (key) => CLIP_NAMES[key] === clipName(group),
        );

        if (clip) {
          clips.set(clip, group);
        } else {
          group.dispose();
        }
      }

      const weights: Record<Clip, number> = { idle: 1, walk: 0, run: 0, death: 0 };

      for (const clip of ["idle", "walk", "run"] as const) {
        const group = clips.get(clip);

        if (group) {
          group.start(true, 1);
          group.setWeightForAllAnimatables(weights[clip]);
        }
      }

      let wasDown = false;

      return {
        animate(speed, airborne, down, dt) {
          const death = clips.get("death");

          if (down !== wasDown) {
            wasDown = down;

            if (down && death) {
              death.start(false, 1.2);
            } else {
              death?.stop();
            }
          }

          const targets: Record<Clip, number> = down
            ? { idle: 0, walk: 0, run: 0, death: 1 }
            : speed < 0.25 && !airborne
              ? { idle: 1, walk: 0, run: 0, death: 0 }
              : speed < WALK_SPEED + 1.2 && !airborne
                ? { idle: 0, walk: 1, run: 0, death: 0 }
                : { idle: 0, walk: 0, run: 1, death: 0 };
          const blend = down ? 1 : Math.min(1, dt * 10);

          for (const clip of Object.keys(weights) as Clip[]) {
            weights[clip] += (targets[clip] - weights[clip]) * blend;
            clips.get(clip)?.setWeightForAllAnimatables(weights[clip]);
          }

          const walk = clips.get("walk");

          if (walk) {
            walk.speedRatio = Math.max(0.7, Math.min(1.6, speed / WALK_SPEED));
          }

          const run = clips.get("run");

          if (run) {
            run.speedRatio = Math.max(0.8, Math.min(1.3, speed / RUN_SPEED));
          }
        },
        setColor(next) {
          for (const mesh of meshes) {
            paint(mesh, next);
          }
        },
        dispose() {
          entries.dispose();
          holder.dispose(false, false);
        },
      };
    };
  } catch (error) {
    console.info("Character model unavailable, using procedural bodies", error);
    return null;
  }
}
