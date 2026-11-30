import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

import { propUrl, type PropSpec } from "./props";

let loaderReady: Promise<unknown> | null = null;

function ensureGltfLoader(): Promise<unknown> {
  loaderReady ??= Promise.all([
    import("@babylonjs/loaders/glTF/glTFFileLoader"),
    import("@babylonjs/loaders/glTF/2.0"),
  ]);
  return loaderReady;
}

async function loadProp(scene: Scene, spec: PropSpec): Promise<boolean> {
  const container = await LoadAssetContainerAsync(propUrl(spec.id), scene, {
    pluginOptions: {
      gltf: {
        extensionOptions: {
          KHR_materials_transmission: { enabled: false },
        },
      },
    },
  });

  if (scene.isDisposed) {
    container.dispose();
    return false;
  }

  container.addAllToScene();

  const holder = new TransformNode(`prop-${spec.id}`, scene);
  const [x, y, z] = spec.position;
  holder.position.set(x, 0, z);
  holder.rotation.y = spec.rotationY ?? 0;
  holder.scaling.setAll(spec.scale ?? 1);

  for (const node of container.rootNodes) {
    node.parent = holder;
  }

  const { min, max } = holder.getHierarchyBoundingVectors(true);
  holder.position.y = spec.anchor === "ceiling" ? y - max.y : y - min.y;
  holder.computeWorldMatrix(true);

  for (const mesh of container.meshes) {
    mesh.isPickable = false;
    mesh.computeWorldMatrix(true);
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
  }

  for (const material of container.materials) {
    material.freeze();
  }

  holder.freezeWorldMatrix();
  return true;
}

export async function loadProps(scene: Scene, specs: readonly PropSpec[]): Promise<number> {
  await ensureGltfLoader();

  const results = await Promise.allSettled(specs.map((spec) => loadProp(scene, spec)));
  let loaded = 0;

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      loaded += Number(result.value);
    } else if (!scene.isDisposed) {
      console.error(`Prop ${specs[index]?.id ?? index} failed to load`, result.reason);
    }
  });

  return loaded;
}
