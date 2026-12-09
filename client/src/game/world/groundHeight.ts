import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";

const GROUND_NAMES =
  /^(island-(grass|sand|paths|plaza|steps|dock|dirt-path|dirt-patch)|facade-(landing|step))/;
const PROBE_TOP = 0.6;

interface GroundPatch {
  mesh: AbstractMesh;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function createGroundProbe(scene: Scene): (x: number, z: number) => number {
  const ray = new Ray(new Vector3(0, PROBE_TOP, 0), new Vector3(0, -1, 0), PROBE_TOP);
  let patches: GroundPatch[] = [];
  let known = -1;

  return (x, z) => {
    if (scene.meshes.length !== known) {
      known = scene.meshes.length;
      patches = [];

      for (const mesh of scene.meshes) {
        if (!GROUND_NAMES.test(mesh.name)) {
          continue;
        }

        const info = mesh.getBoundingInfo();
        info.update(mesh.computeWorldMatrix(true));
        const box = info.boundingBox;

        patches.push({
          mesh,
          minX: box.minimumWorld.x,
          maxX: box.maximumWorld.x,
          minZ: box.minimumWorld.z,
          maxZ: box.maximumWorld.z,
        });
      }
    }

    ray.origin.set(x, PROBE_TOP, z);
    let height = 0;

    for (const patch of patches) {
      if (x < patch.minX || x > patch.maxX || z < patch.minZ || z > patch.maxZ) {
        continue;
      }

      const hit = ray.intersectsMesh(patch.mesh, false);

      if (hit.hit) {
        height = Math.max(height, PROBE_TOP - hit.distance);
      }
    }

    return height;
  };
}
