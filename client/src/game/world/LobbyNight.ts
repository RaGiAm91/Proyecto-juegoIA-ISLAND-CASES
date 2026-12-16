import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";

import { createSkyTexture } from "./buildSky";

const SKY = ["#030824", "#0A1A55", "#1D3C8E", "#3560B0", "#0C1838", "#060D20"] as const;

const FLAT_COLORS: Record<string, string> = {
  "island-grass-material": "#1D3A4C",
  "island-sand-material": "#47506E",
  "island-water-material": "#0B2A58",
};

export interface LobbyNight {
  set: (active: boolean) => void;
}

export function createLobbyNight(scene: Scene): LobbyNight {
  const changes: Array<(night: boolean) => void> = [];
  const swap = <T>(day: T, night: T, apply: (value: T) => void): void => {
    changes.push((active) => apply(active ? night : day));
  };

  const ambient = scene.getLightByName("ambient");

  if (ambient instanceof HemisphericLight) {
    swap(ambient.intensity, 0.7, (value) => (ambient.intensity = value));
    swap(ambient.diffuse, Color3.FromHexString("#5F82E6"), (value) => (ambient.diffuse = value));
    swap(
      ambient.groundColor,
      Color3.FromHexString("#1C2646"),
      (value) => (ambient.groundColor = value),
    );
  }

  const moon = scene.getLightByName("moonlight");

  if (moon instanceof DirectionalLight) {
    swap(moon.intensity, 2.1, (value) => (moon.intensity = value));
    swap(moon.diffuse, Color3.FromHexString("#6C92FF"), (value) => (moon.diffuse = value));
  }

  swap(scene.fogColor, Color3.FromHexString("#122459"), (value) => (scene.fogColor = value));
  swap(scene.clearColor, new Color4(0.04, 0.09, 0.27, 1), (value) => (scene.clearColor = value));

  for (const [name, color] of Object.entries(FLAT_COLORS)) {
    const material = scene.getMaterialByName(name);

    if (material instanceof StandardMaterial) {
      swap(
        material.emissiveColor,
        Color3.FromHexString(color),
        (value) => (material.emissiveColor = value),
      );
    }
  }

  const sky = scene.getMaterialByName("sky-material");

  if (sky instanceof StandardMaterial) {
    swap(
      sky.emissiveTexture,
      createSkyTexture(scene, "lobby-sky-texture", SKY),
      (value) => (sky.emissiveTexture = value),
    );
  }

  let active = false;

  return {
    set(next) {
      if (next === active) {
        return;
      }

      active = next;

      for (const change of changes) {
        change(next);
      }
    },
  };
}
