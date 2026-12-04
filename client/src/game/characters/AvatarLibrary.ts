import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

export interface AvatarInstance {
  animate: (speed: number, airborne: boolean, down: boolean, dt: number) => void;
  setColor: (color: string) => void;
  setNumber: (value: number | null) => void;
  dispose: () => void;
}

export type AvatarFactory = (parent: TransformNode, color: string) => AvatarInstance | null;
