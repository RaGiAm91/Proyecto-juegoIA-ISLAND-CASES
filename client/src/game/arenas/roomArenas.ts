import {
  ARENAS,
  BALLROOM,
  CLOCK,
  GAME_INFO,
  lerpAngle,
  RED_LIGHT,
  teamColor,
  THRONE,
  throneCircle,
} from "@island-cases/shared";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

import {
  abyss,
  artMaterial,
  box,
  cardBanner,
  chandelier,
  glow,
  lerp,
  PALETTE,
  pbr,
  roomShell,
  type ArenaFrame,
  type ArenaInstance,
} from "./common";

const RED_LIGHT_COLOR = Color3.FromHexString("#FF2B3A");
const WARN_COLOR = Color3.FromHexString("#FFB347");
const GREEN_COLOR = Color3.FromHexString("#4BE08A");
const GOLD_BASE = Color3.FromHexString(PALETTE.gold);
const GOLD_SCALED = GOLD_BASE.scale(0.55);
const RED_CARD_COLOR = Color3.FromHexString("#E0663F");
const tempColor = new Color3();

function hostPortraitTexture(scene: Scene, watching: boolean): DynamicTexture {
  const texture = new DynamicTexture(
    `host-portrait-${watching}`,
    { width: 512, height: 640 },
    scene,
    true,
  );
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  const gradient = ctx.createRadialGradient(256, 300, 40, 256, 320, 380);
  gradient.addColorStop(0, "#3A2A30");
  gradient.addColorStop(1, "#0C0A0E");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 640);

  if (!watching) {
    ctx.fillStyle = "#151116";
    ctx.beginPath();
    ctx.ellipse(256, 330, 150, 200, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0A0809";
    ctx.fillRect(150, 90, 212, 120);
    ctx.fillRect(110, 200, 292, 20);
  } else {
    ctx.fillStyle = "#D8CDBA";
    ctx.beginPath();
    ctx.ellipse(256, 330, 140, 190, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0A0809";
    ctx.fillRect(150, 90, 212, 120);
    ctx.fillRect(110, 200, 292, 20);
    ctx.fillStyle = "#18131A";
    ctx.beginPath();
    ctx.moveTo(140, 300);
    ctx.quadraticCurveTo(256, 250, 372, 300);
    ctx.quadraticCurveTo(256, 380, 140, 300);
    ctx.fill();
    ctx.fillStyle = "#FF2B3A";
    ctx.shadowColor = "#FF2B3A";
    ctx.shadowBlur = 30;
    for (const x of [205, 307]) {
      ctx.beginPath();
      ctx.arc(x, 305, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#3A2A30";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(206, 450);
    ctx.quadraticCurveTo(256, 470, 306, 450);
    ctx.stroke();
  }

  ctx.strokeStyle = "#C9A45C";
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 494, 622);
  texture.update();
  return texture;
}

export function buildRedLightArena(scene: Scene): ArenaInstance {
  const arena = ARENAS["red-light"];
  const info = GAME_INFO["red-light"];
  const root = new TransformNode("arena-red-light", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const halfX = RED_LIGHT.halfWidth;
  const halfZ = RED_LIGHT.portraitZ + 1;

  roomShell(scene, "red-light", root, halfX + 0.4, halfZ, info.accent, { height: 10 });
  const runner = box(
    scene,
    "red-light-runner",
    root,
    pbr(scene, "red-light-runner-material", PALETTE.crimson, 0.9),
    { w: 5, h: 0.02, d: halfZ * 2 - 2 },
    { x: 0, y: 0.01, z: 0 },
  );
  runner.receiveShadows = true;
  box(
    scene,
    "red-light-start",
    root,
    glow(scene, "red-light-start-material", "#E9DFC9", 0.8),
    { w: halfX * 2, h: 0.03, d: 0.25 },
    { x: 0, y: 0.03, z: RED_LIGHT.startZ },
  );
  box(
    scene,
    "red-light-finish",
    root,
    glow(scene, "red-light-finish-material", PALETTE.brightGold, 1.4),
    { w: halfX * 2, h: 0.04, d: 0.5 },
    { x: 0, y: 0.03, z: RED_LIGHT.finishZ },
  );

  const paintings = ["lady-1954", "clocktower", "night-view", "island-sunset", "mansion-at-night"];

  for (let index = 0; index < 8; index += 1) {
    const z = -22 + index * 6.5;

    for (const side of [-1, 1]) {
      const frame = box(
        scene,
        `red-light-frame-${index}-${side}`,
        root,
        pbr(scene, `red-light-frame-material-${index}-${side}`, PALETTE.gold, 0.3, 0.9),
        { w: 0.12, h: 2.6, d: 2.1 },
        { x: side * (halfX - 0.05), y: 3.4, z },
      );
      const canvas = MeshBuilder.CreatePlane(
        `red-light-painting-${index}-${side}`,
        { width: 1.8, height: 2.3 },
        scene,
      );
      const texture = new Texture(
        `${import.meta.env.BASE_URL}paintings/${paintings[(index + (side > 0 ? 2 : 0)) % paintings.length]}.png`,
        scene,
      );
      canvas.material = artMaterial(
        scene,
        `red-light-painting-material-${index}-${side}`,
        texture,
        0.55,
      );
      canvas.parent = frame;
      canvas.position.x = -side * 0.08;
      canvas.rotation.y = (side * Math.PI) / 2;
    }
  }

  const portrait = new TransformNode("red-light-portrait", scene);
  portrait.parent = root;
  portrait.position.set(0, 5.4, RED_LIGHT.portraitZ - 0.5);
  const face = MeshBuilder.CreatePlane(
    "red-light-portrait-face",
    { width: 5.4, height: 6.8 },
    scene,
  );
  face.material = artMaterial(
    scene,
    "red-light-portrait-face-material",
    hostPortraitTexture(scene, true),
    0.9,
  );
  face.parent = portrait;
  const back = MeshBuilder.CreatePlane(
    "red-light-portrait-back",
    { width: 5.4, height: 6.8 },
    scene,
  );
  back.material = artMaterial(
    scene,
    "red-light-portrait-back-material",
    hostPortraitTexture(scene, false),
    0.75,
  );
  back.parent = portrait;
  back.rotation.y = Math.PI;

  const mood = new PointLight("red-light-mood", new Vector3(0, 7, 0), scene);
  mood.parent = root;
  mood.intensity = 50;
  mood.range = 60;
  chandelier(scene, "red-light-a", root, { x: 0, y: 8, z: -14 }, "#FFD9A0", 28, 22);
  chandelier(scene, "red-light-b", root, { x: 0, y: 8, z: 10 }, "#FFD9A0", 28, 22);
  let turn = Math.PI;

  return {
    root,
    update(frame: ArenaFrame): void {
      const light = frame.state.gameId === "red-light" ? frame.state.game.tag : "green";
      const target = light === "red" ? 0 : light === "warn" ? Math.PI * 0.5 : Math.PI;
      turn = lerp(turn, target, Math.min(1, frame.dt * (light === "green" ? 3 : 9)));
      portrait.rotation.y = turn;
      const targetColor =
        light === "red" ? RED_LIGHT_COLOR : light === "warn" ? WARN_COLOR : GREEN_COLOR;
      Color3.LerpToRef(
        mood.diffuse,
        targetColor,
        Math.min(1, frame.dt * 8),
        mood.diffuse,
      );
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}

function clockFaceTexture(scene: Scene): DynamicTexture {
  const size = 1024;
  const texture = new DynamicTexture("clock-face", { width: size, height: size }, scene, true);
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 60, c, c, c);
  gradient.addColorStop(0, "#2B2230");
  gradient.addColorStop(0.85, "#17121A");
  gradient.addColorStop(1, "#0B090C");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#C9A45C";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, c - 120, 0, Math.PI * 2);
  ctx.stroke();
  const numerals = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  ctx.fillStyle = "#E9DFC9";
  ctx.font = "700 64px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  numerals.forEach((numeral, index) => {
    const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(numeral, c + Math.cos(angle) * (c - 70), c + Math.sin(angle) * (c - 70));
  });

  for (let tick = 0; tick < 60; tick += 1) {
    const angle = (tick / 60) * Math.PI * 2;
    const inner = tick % 5 === 0 ? c - 150 : c - 135;
    ctx.lineWidth = tick % 5 === 0 ? 6 : 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(angle) * inner, c + Math.sin(angle) * inner);
    ctx.lineTo(c + Math.cos(angle) * (c - 122), c + Math.sin(angle) * (c - 122));
    ctx.stroke();
  }

  texture.update();
  return texture;
}

export function buildClockArena(scene: Scene): ArenaInstance {
  const arena = ARENAS["clock-sweep"];
  const info = GAME_INFO["clock-sweep"];
  const root = new TransformNode("arena-clock", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const half = arena.area.maxX - arena.centerX;

  roomShell(scene, "clock", root, half + 4, half + 4, info.accent, { floor: false, height: 14 });
  abyss(scene, "clock", root, half * 2 + 8, "#40101A");
  cardBanner(scene, "clock", root, info, { x: 0, y: 7, z: half + 3.6 }, 0, 1.1);

  const face = MeshBuilder.CreateCylinder(
    "clock-face-disc",
    { diameter: CLOCK.radius * 2, height: 0.5, tessellation: 96 },
    scene,
  );
  const faceMaterial = new StandardMaterial("clock-face-material", scene);
  faceMaterial.diffuseTexture = clockFaceTexture(scene);
  faceMaterial.emissiveColor = new Color3(0.32, 0.3, 0.34);
  faceMaterial.specularColor = Color3.Black();
  face.material = faceMaterial;
  face.position.y = -0.25;
  face.parent = root;
  face.receiveShadows = true;

  const rim = MeshBuilder.CreateTorus(
    "clock-rim",
    { diameter: CLOCK.radius * 2, thickness: 0.35, tessellation: 96 },
    scene,
  );
  rim.material = pbr(scene, "clock-rim-material", PALETTE.gold, 0.3, 0.9);
  rim.parent = root;
  rim.position.y = -0.05;

  const hub = MeshBuilder.CreateCylinder(
    "clock-hub",
    { diameter: CLOCK.hubRadius * 2, height: 1.6, tessellation: 32 },
    scene,
  );
  hub.material = pbr(scene, "clock-hub-material", PALETTE.gold, 0.28, 0.95);
  hub.position.y = 0.8;
  hub.parent = root;

  const hands = [0, 1].map((index) => {
    const pivot = new TransformNode(`clock-hand-pivot-${index}`, scene);
    pivot.parent = root;
    pivot.position.y = CLOCK.handHeight * 0.55;
    const material = glow(
      scene,
      `clock-hand-material-${index}`,
      index === 0 ? "#FF4D5E" : "#FFB347",
      1.2,
    );
    const blade = MeshBuilder.CreateBox(
      `clock-hand-${index}`,
      { width: CLOCK.radius - CLOCK.hubRadius + 0.6, height: 0.38, depth: 0.28 },
      scene,
    );
    blade.material = material;
    blade.parent = pivot;
    blade.position.x = (CLOCK.radius + CLOCK.hubRadius) / 2;
    const tip = MeshBuilder.CreateCylinder(
      `clock-hand-tip-${index}`,
      { diameterTop: 0, diameterBottom: 0.8, height: 1, tessellation: 4 },
      scene,
    );
    tip.material = material;
    tip.parent = blade;
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = (CLOCK.radius - CLOCK.hubRadius) / 2 + 0.6;
    return { pivot, angle: index === 0 ? 0 : Math.PI };
  });

  const gearMaterial = pbr(scene, "clock-gear-material", "#5A4630", 0.4, 0.8);
  const gears = [-1, 1].map((side) => {
    const gear = MeshBuilder.CreateTorus(
      `clock-gear-${side}`,
      { diameter: 7, thickness: 0.6, tessellation: 12 },
      scene,
    );
    gear.material = gearMaterial;
    gear.parent = root;
    gear.position.set(side * (half + 1), 6, half + 1);
    gear.rotation.x = Math.PI / 2;
    return gear;
  });

  chandelier(scene, "clock-main", root, { x: 0, y: 10, z: 0 }, "#FFB98A", 55, 40);

  return {
    root,
    update(frame: ArenaFrame): void {
      const active = frame.state.gameId === "clock-sweep";
      const targets = [frame.state.game.a, frame.state.game.b];
      const second = active && frame.state.game.c > 0.5;

      hands.forEach((hand, index) => {
        if (active) {
          hand.angle = lerpAngle(hand.angle, targets[index] ?? 0, Math.min(1, frame.dt * 18));
        }

        hand.pivot.rotation.y = -hand.angle;
        hand.pivot.setEnabled(active && (index === 0 || second));
      });

      gears.forEach((gear, index) => {
        gear.rotation.y += frame.dt * (index === 0 ? 0.4 : -0.4);
      });
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}

export function buildThroneArena(scene: Scene): ArenaInstance {
  const arena = ARENAS.throne;
  const info = GAME_INFO.throne;
  const root = new TransformNode("arena-throne", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const half = THRONE.halfSize;

  roomShell(scene, "throne", root, half + 7, half + 7, info.accent, { floor: false, height: 13 });
  abyss(scene, "throne", root, half * 2 + 14, "#2A1040");
  cardBanner(scene, "throne", root, info, { x: 0, y: 6.5, z: half + 6.6 }, 0, 1.15);

  const platform = box(
    scene,
    "throne-platform",
    root,
    pbr(scene, "throne-platform-material", "#1C1820", 0.3, 0.2),
    { w: half * 2, h: 1.2, d: half * 2 },
    { x: 0, y: -0.6, z: 0 },
  );
  platform.receiveShadows = true;
  const edge = pbr(scene, "throne-edge", PALETTE.gold, 0.3, 0.9);

  for (const [w, d, x, z] of [
    [half * 2, 0.2, 0, half],
    [half * 2, 0.2, 0, -half],
    [0.2, half * 2, half, 0],
    [0.2, half * 2, -half, 0],
  ] as const) {
    box(scene, `throne-edge-${x}-${z}`, root, edge, { w, h: 0.1, d }, { x, y: 0.02, z });
  }

  const dais = MeshBuilder.CreateCylinder(
    "throne-dais",
    { diameter: 2, height: 0.08, tessellation: 64 },
    scene,
  );
  const daisMaterial = glow(scene, "throne-dais-material", PALETTE.gold, 0.5);
  dais.material = daisMaterial;
  dais.parent = root;
  dais.position.y = 0.02;
  dais.scaling.set(THRONE.hillRadius, 1, THRONE.hillRadius);
  const ghost = MeshBuilder.CreateTorus(
    "throne-next",
    { diameter: 2, thickness: 0.08, tessellation: 64 },
    scene,
  );
  const ghostMaterial = glow(scene, "throne-next-material", "#FFFFFF", 0.8);
  ghost.material = ghostMaterial;
  ghost.parent = root;
  ghost.position.y = 0.08;
  ghost.isVisible = false;

  const crown = new TransformNode("throne-crown", scene);
  crown.parent = root;
  crown.position.y = 6;
  const crownMaterial = pbr(scene, "throne-crown-material", PALETTE.gold, 0.2, 1);
  const band = MeshBuilder.CreateCylinder(
    "throne-crown-band",
    { diameter: 2.4, height: 0.7, tessellation: 32 },
    scene,
  );
  band.material = crownMaterial;
  band.parent = crown;

  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2;
    const spike = MeshBuilder.CreateCylinder(
      `throne-crown-spike-${index}`,
      { diameterTop: 0, diameterBottom: 0.45, height: 0.9, tessellation: 4 },
      scene,
    );
    spike.material = crownMaterial;
    spike.parent = crown;
    spike.position.set(Math.cos(angle) * 1.1, 0.75, Math.sin(angle) * 1.1);
  }

  const beam = new PointLight("throne-beam", new Vector3(0, 4, 0), scene);
  beam.parent = root;
  beam.intensity = 40;
  beam.range = 18;
  chandelier(scene, "throne-a", root, { x: -8, y: 10, z: -8 }, "#E3C6FF", 30, 28);
  chandelier(scene, "throne-b", root, { x: 8, y: 10, z: 8 }, "#E3C6FF", 30, 28);

  return {
    root,
    update(frame: ArenaFrame): void {
      const active = frame.state.gameId === "throne";
      const holder = active ? frame.state.game.n - 1 : -1;
      const contested = active && frame.state.game.tag === "contested";
      const closing = active && frame.state.game.cue === "closing";
      const color = closing
        ? "#FF4D5E"
        : holder >= 0
          ? teamColor(holder)
          : contested
            ? "#FF4D5E"
            : PALETTE.gold;
      const pulse =
        0.5 + Math.abs(Math.sin(frame.time * (closing ? 14 : contested ? 10 : 2))) * 0.6;
      const stage = active ? frame.state.game.c : 0;
      const seed = active ? frame.state.game.b : 0;
      const current = throneCircle(stage, seed);
      const target = Vector3.Lerp(
        dais.position,
        new Vector3(current.x, 0.02, current.z),
        Math.min(1, frame.dt * 6),
      );
      dais.position.copyFrom(target);
      const radius = dais.scaling.x + (current.radius - dais.scaling.x) * Math.min(1, frame.dt * 6);
      dais.scaling.set(radius, 1, radius);
      beam.position.set(dais.position.x, 4, dais.position.z);
      ghost.isVisible = closing;

      if (closing) {
        const next = throneCircle(stage + 1, seed);
        ghost.position.set(next.x, 0.08, next.z);
        ghost.scaling.set(next.radius, 1, next.radius);
        ghostMaterial.alpha = 0.4 + Math.abs(Math.sin(frame.time * 6)) * 0.6;
      }

      const colorRgb = Color3.FromHexString(color);
      colorRgb.scaleToRef(pulse, daisMaterial.emissiveColor);
      beam.diffuse = colorRgb;
      crown.rotation.y += frame.dt * 0.6;
      crown.position.y = 6 + Math.sin(frame.time * 1.5) * 0.3;
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}

export function buildBallroomArena(scene: Scene): ArenaInstance {
  const arena = ARENAS["black-card"];
  const info = GAME_INFO["black-card"];
  const root = new TransformNode("arena-black-card", scene);
  root.position.set(arena.centerX, 0, arena.centerZ);
  const half = BALLROOM.halfSize;

  roomShell(scene, "ballroom", root, half + 0.3, half + 0.3, info.accent, { height: 10 });
  const parquet = box(
    scene,
    "ballroom-parquet",
    root,
    pbr(scene, "ballroom-parquet-material", "#3B2418", 0.35, 0.05),
    { w: half * 2 - 1, h: 0.02, d: half * 2 - 1 },
    { x: 0, y: 0.005, z: 0 },
  );
  parquet.receiveShadows = true;
  const inlay = glow(scene, "ballroom-inlay", PALETTE.gold, 0.55);
  const star = MeshBuilder.CreateTorus(
    "ballroom-star",
    { diameter: 8, thickness: 0.12, tessellation: 64 },
    scene,
  );
  star.material = inlay;
  star.parent = root;
  star.position.y = 0.03;

  const mirror = pbr(scene, "ballroom-mirror", "#B8C4D6", 0.05, 1);

  for (let index = 0; index < 4; index += 1) {
    for (const side of [-1, 1]) {
      const offset = -half + 4 + index * ((half * 2 - 8) / 3);
      box(
        scene,
        `ballroom-mirror-x-${index}-${side}`,
        root,
        mirror,
        { w: 2.2, h: 3.6, d: 0.06 },
        { x: offset, y: 3.6, z: side * (half + 0.05) },
      );
      box(
        scene,
        `ballroom-mirror-z-${index}-${side}`,
        root,
        mirror,
        { w: 0.06, h: 3.6, d: 2.2 },
        { x: side * (half + 0.05), y: 3.6, z: offset },
      );
    }
  }

  const pillarMaterial = pbr(scene, "ballroom-pillar", "#E8DFCF", 0.3, 0.05);
  const capital = pbr(scene, "ballroom-capital", PALETTE.gold, 0.3, 0.9);

  for (const [x, z] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const) {
    const pillar = MeshBuilder.CreateCylinder(
      `ballroom-pillar-${x}-${z}`,
      { diameter: BALLROOM.pillarHalf * 2, height: 9, tessellation: 24 },
      scene,
    );
    pillar.material = pillarMaterial;
    pillar.parent = root;
    pillar.position.set(x * BALLROOM.pillarOffset, 3.9, z * BALLROOM.pillarOffset);
    box(
      scene,
      `ballroom-capital-${x}-${z}`,
      root,
      capital,
      { w: 1.9, h: 0.4, d: 1.9 },
      { x: x * BALLROOM.pillarOffset, y: 0.2, z: z * BALLROOM.pillarOffset },
    );
  }

  cardBanner(scene, "ballroom", root, info, { x: 0, y: 5.2, z: half - 0.4 }, 0, 0.9);
  chandelier(scene, "ballroom-main", root, { x: 0, y: 8, z: 0 }, "#FFB98A", 60, 34);

  return {
    root,
    update(frame: ArenaFrame): void {
      const wave = frame.state.gameId === "black-card" && frame.state.game.tag === "wave";
      const fuse = frame.state.game.a;
      const urgency = wave ? Math.max(0, 1 - fuse / 10) : 0;
      const redScale = 0.6 + Math.abs(Math.sin(frame.time * (4 + urgency * 10))) * 0.8;
      RED_CARD_COLOR.scaleToRef(redScale, tempColor);
      Color3.LerpToRef(GOLD_SCALED, tempColor, urgency, inlay.emissiveColor);
      star.rotation.y += frame.dt * (0.1 + urgency);
    },
    dispose(): void {
      root.dispose(false, true);
    },
  };
}
