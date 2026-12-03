import type { Scene } from "@babylonjs/core/scene";

import type { AvatarFactory } from "./AvatarLibrary";

export async function loadAvatarFactory(scene: Scene): Promise<AvatarFactory | null> {
  return scene.isDisposed ? null : null;
}
