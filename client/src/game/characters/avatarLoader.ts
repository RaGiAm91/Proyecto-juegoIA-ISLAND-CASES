import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Skeleton } from "@babylonjs/core/Bones/skeleton";
import type { Scene } from "@babylonjs/core/scene";

import { PLAYER_HEIGHT } from "@island-cases/shared";

import type { AvatarFactory, AvatarInstance } from "./AvatarLibrary";
import { type Bones, createMaskedKit } from "./maskedKit";

const MODEL_URL = `${import.meta.env.BASE_URL}models/characters/masked-uniform.glb`;
const WALK_SPEED = 1.6;
const RUN_SPEED = 4.5;
const FOOT_CLEARANCE = 0.025;

type Clip = "idle" | "walk" | "run" | "death";

const CLIP_NAMES: Record<Clip, string> = {
  idle: "Idle",
  walk: "Walk",
  run: "Run",
  death: "Death",
};

const BONE_NAMES: Record<keyof Bones, string> = {
  head: "Head",
  chest: "spine_03",
  upperArmL: "upperarm_l",
  lowerArmL: "lowerarm_l",
  upperArmR: "upperarm_r",
  lowerArmR: "lowerarm_r",
};

function findBones(skeleton: Skeleton | undefined): Bones | null {
  if (!skeleton) {
    return null;
  }

  const result: Partial<Bones> = {};

  for (const key of Object.keys(BONE_NAMES) as (keyof Bones)[]) {
    const bone = skeleton.bones.find((candidate) =>
      candidate.getTransformNode()?.name.endsWith(`-${BONE_NAMES[key]}`),
    );

    if (!bone?.getTransformNode()) {
      return null;
    }

    result[key] = bone;
  }

  return result as Bones;
}

async function ensureGltfLoader(): Promise<void> {
  await Promise.all([
    import("@babylonjs/loaders/glTF/glTFFileLoader"),
    import("@babylonjs/loaders/glTF/2.0"),
  ]);
}

function clipName(group: AnimationGroup): string {
  const name = group.name;
  const bar = name.lastIndexOf("|");
  return (bar >= 0 ? name.slice(bar + 1) : name).replace(/^avatar-\d+-/, "");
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
    let lift = 0;

    if (probeRoot instanceof TransformNode) {
      const { min, max } = probeRoot.getHierarchyBoundingVectors(true);
      const height = max.y - min.y;
      scale = height > 0.01 ? PLAYER_HEIGHT / height : 1;
      lift = (FOOT_CLEARANCE - min.y) * scale;
    }

    probe.dispose();
    const kit = createMaskedKit(scene);
    let counter = 0;

    return (parent, color): AvatarInstance | null => {
      const id = counter++;
      const entries = container.instantiateModelsToScene((name) => `avatar-${id}-${name}`, false);
      const holder = new TransformNode(`avatar-${id}`, scene);
      holder.parent = parent;
      holder.scaling.setAll(scale);
      holder.position.y = lift;

      for (const node of entries.rootNodes) {
        node.parent = holder;
      }

      const meshes = holder.getChildMeshes(false);

      for (const mesh of meshes) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        mesh.alwaysSelectAsActiveMesh = true;
      }

      const skin = meshes.find((mesh) => mesh.skeleton);
      const bones = findBones(entries.skeletons[0]);
      const accessories = skin && bones ? kit(holder, skin, bones, color) : null;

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
      const clipNames: Clip[] = ["idle", "walk", "run", "death"];
      const targetsDown: Record<Clip, number> = { idle: 0, walk: 0, run: 0, death: 1 };
      const targetsIdle: Record<Clip, number> = { idle: 1, walk: 0, run: 0, death: 0 };
      const targetsWalk: Record<Clip, number> = { idle: 0, walk: 1, run: 0, death: 0 };
      const targetsRun: Record<Clip, number> = { idle: 0, walk: 0, run: 1, death: 0 };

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

          const targets = down
            ? targetsDown
            : speed < 0.25 && !airborne
              ? targetsIdle
              : speed < WALK_SPEED && !airborne
                ? targetsWalk
                : targetsRun;
          const blend = down ? 1 : Math.min(1, dt * 10);

          for (const clip of clipNames) {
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
          accessories?.setColor(next);
        },
        setNumber(value) {
          accessories?.setNumber(value);
        },
        dispose() {
          accessories?.dispose();
          entries.dispose();
          holder.dispose(false, false);
        },
      };
    };
  } catch (error) {
    console.info("Masked character model unavailable, using procedural bodies", error);
    return null;
  }
}
