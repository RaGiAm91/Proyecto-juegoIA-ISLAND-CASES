import {
  applyMovement,
  ARENAS,
  CLUES,
  findMansionZone,
  findNearbyClosedDoor,
  findNearbyClue,
  findNearbyHubInteractable,
  findNearbyMansionDetail,
  gameSpeedFactor,
  getActiveMansionObstacles,
  HOST_POSITION,
  HUB_INTERACTABLES,
  INPUT_SEND_RATE,
  isFloorAt,
  isGameId,
  isMansionTourPhase,
  lerpAngle,
  LOCAL_CORRECTION_RATE,
  LOCAL_CORRECTION_THRESHOLD,
  MATCH_PHASES,
  PLAYER_SPEED,
  REMOTE_INTERPOLATION_RATE,
  ROOM_BOUNDS,
  SNAP_DISTANCE,
  smoothingFactor,
  START_ROOM_ID,
  stepVertical,
  teamColor,
} from "@island-cases/shared";
import type {
  ClueDefinition,
  FxEvent,
  GameId,
  HubInteractable,
  MansionDetail,
  MansionDoor,
  MatchPhase,
  MatchStateView,
  PlayerView,
} from "@island-cases/shared";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Engine } from "@babylonjs/core/Engines/engine";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { Scene } from "@babylonjs/core/scene";

import { ArenaManager } from "../arenas/ArenaManager";
import { AmbientAudio } from "../audio/AmbientAudio";
import { FireAudio } from "../audio/FireAudio";
import { sfx } from "../audio/Sfx";
import { loadAvatarFactory } from "../characters/avatarLoader";
import type { AvatarFactory } from "../characters/AvatarLibrary";
import { createCharacter, type CharacterView } from "../characters/CharacterView";
import { Effects } from "../fx/Effects";
import { InputController } from "../input/InputController";
import type { NetworkClient } from "../net/NetworkClient";
import { useGame } from "../store";
import { buildExterior, type Exterior } from "../world/buildExterior";
import { buildIsland } from "../world/buildIsland";
import { buildSky } from "../world/buildSky";
import { createGroundProbe } from "../world/groundHeight";
import { buildTestRoom, type RoomDetailController } from "../world/buildTestRoom";
import { createHostNpc, type HostNpc } from "../world/HostNpc";
import { createLobbyNight, type LobbyNight } from "../world/LobbyNight";
import { loadProps } from "../world/loadProps";
import { MANSION_PROPS } from "../world/props";
import { CAMERA_SENSITIVITY, CameraRig } from "./CameraRig";
import { freeCameraAnchor } from "./spectatorCamera";

export { CAMERA_SENSITIVITY };

export interface SceneStats {
  fps: number;
  players: number;
}

export type InteractionFocus =
  | { kind: "clue"; clue: ClueDefinition }
  | { kind: "hub"; interactable: HubInteractable }
  | { kind: "door"; door: MansionDoor }
  | { kind: "detail"; detail: MansionDetail }
  | { kind: "action"; label: string };

const OCCLUSION_MIN_VISIBILITY = 0.28;
const OCCLUSION_FADE_SECONDS = 0.18;
const OCCLUSION_CLEARANCE = 0.25;
const ZERO_AXES: { moveX: number; moveZ: number } = { moveX: 0, moveZ: 0 };
const MOVING_PHASES: ReadonlySet<MatchPhase> = new Set([
  MATCH_PHASES.LOBBY,
  MATCH_PHASES.INTRO,
  MATCH_PHASES.BRIEFING,
  MATCH_PHASES.VOTE,
  MATCH_PHASES.ROOM_PLAY,
  MATCH_PHASES.FINAL,
]);
const LABEL_RANGE = 8;
const CROWDED_PHASES: ReadonlySet<MatchPhase> = new Set([
  MATCH_PHASES.BRIEFING,
  MATCH_PHASES.VOTE,
  MATCH_PHASES.ROOM_INTRO,
  MATCH_PHASES.ROOM_RESULT,
]);
const ACTION_GAMES: Readonly<Record<string, string>> = {
  throne: "Empujar",
  "black-card": "Quitarle la carta a tu pareja",
};

interface CharacterEntry {
  view: CharacterView;
  isLocal: boolean;
  speed: number;
  y: number;
  lastX: number;
  lastZ: number;
  ground: number;
  team: number;
  partner: boolean;
}

interface DebugSnapshot {
  propsLoaded: number;
  local: {
    x: number;
    y: number;
    z: number;
    alive: boolean;
    spectating: boolean;
    spectatorTarget: string;
  } | null;
  authoritative: { x: number; z: number } | null;
  remote: Array<{ sessionId: string; x: number; z: number; alive: boolean }>;
  cameraTarget: { x: number; z: number } | null;
  cameraAlpha: number;
  cameraBeta: number;
  pointerLocked: boolean;
  occludedMeshes: string[];
  viewedArena: string | null;
}

type DebugWindow = Window & {
  __islandCasesDebug?: {
    getSnapshot: () => DebugSnapshot;
    setPlayerPosition: (x: number, z: number) => void;
    setCameraAlpha: (alpha: number) => void;
    scene: () => Scene;
  };
};

export class MatchScene {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly rig: CameraRig;
  private readonly input = new InputController();
  private readonly arenas: ArenaManager;
  private readonly effects: Effects;
  private readonly host: HostNpc;
  private readonly lobbyNight: LobbyNight;
  private readonly pipeline: DefaultRenderingPipeline;
  private readonly shadows: ShadowGenerator | null;
  private readonly moon: DirectionalLight | null;
  private readonly roomDetails: RoomDetailController;
  private readonly occluders: AbstractMesh[];
  private readonly exterior: Exterior;
  private readonly characters = new Map<string, CharacterEntry>();
  private readonly groundAt: (x: number, z: number) => number;
  private readonly clueMarkers: Array<{ id: string; zoneId: string | null; mesh: Mesh }> = [];
  private readonly hubMarkers: Array<{ id: string; zoneId: string | null; mesh: Mesh }> = [];
  private readonly fireAudio = new FireAudio();
  private readonly ambientAudio = new AmbientAudio();
  private readonly knownOpenDoors = new Set<string>();
  private readonly vertical = { y: 0, vy: 0 };
  private avatar: AvatarFactory | null = null;
  private fireplaceLight: PointLight | null = null;
  private propsLoaded = 0;
  private fireTime = 0;
  private localSessionId: string | null = null;
  private localView: CharacterView | null = null;
  private interactionBlocked = false;
  private lastArena = "";
  private snapCamera = true;
  private viewedArena: GameId | null = null;
  private statsAccumulator = 0;
  private inputTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;
  private doorsInitialized = false;
  private currentAxes = ZERO_AXES;
  private spectateIndex = 0;
  private lastPhase = "";
  private cinematicTime = 0;
  private readonly occlusionRay = new Ray(Vector3.Zero(), Vector3.Zero());
  private readonly occlusionTmpVec = new Vector3();

  private readonly resizeHandler = (): void => this.engine.resize();
  private readonly audioStartHandler = (): void => {
    this.fireAudio.start();
    this.ambientAudio.start();
    sfx.unlock();
    window.removeEventListener("pointerdown", this.audioStartHandler);
    window.removeEventListener("keydown", this.audioStartHandler);
  };

  private readonly debugApi = {
    getSnapshot: (): DebugSnapshot => this.getDebugSnapshot(),
    setPlayerPosition: (x: number, z: number): void => this.network.sendDebugSetPosition(x, z),
    setCameraAlpha: (alpha: number): void => {
      this.rig.camera.alpha = alpha;
      this.rig.camera.inertialAlphaOffset = 0;
    },
    scene: (): Scene => this.scene,
    showcase: (
      items: {
        x: number;
        y?: number;
        z: number;
        rotation: number;
        team: number;
        number: number;
        speed?: number;
      }[],
    ): number => {
      for (const item of items) {
        const view = createCharacter(this.scene, {
          name: `Muestra ${item.number}`,
          teamColor: teamColor(item.team),
          isLocal: false,
          bot: true,
          partner: false,
          avatar: this.avatar,
        });
        view.root.position.set(item.x, item.y ?? 0, item.z);
        view.root.rotation.y = item.rotation;
        view.setNumber(item.number);
        view.setLabel(0);
        this.scene.onBeforeRenderObservable.add(() =>
          view.setMoving(item.speed ?? 0, false, this.engine.getDeltaTime() / 1000),
        );
      }

      return items.length;
    },
  };

  constructor(
    canvas: HTMLCanvasElement,
    private readonly network: NetworkClient,
  ) {
    this.engine = new Engine(canvas, true, {
      antialias: false,
      stencil: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    this.engine.setHardwareScalingLevel(Math.max(1, 1 / Math.min(window.devicePixelRatio, 1.5)));

    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.roomDetails = buildTestRoom(this.scene);
    buildIsland(this.scene);
    buildSky(this.scene);
    this.exterior = buildExterior(this.scene);
    this.roomDetails.trackMeshes("island", this.exterior.meshes);
    void loadProps(this.scene, MANSION_PROPS).then((count) => {
      this.propsLoaded = count;
    });
    this.occluders = this.scene.meshes.filter((mesh) => mesh.metadata?.occluder === true);

    const fireplace = this.scene.lights.find((entry) => entry.name === "fireplace-light");
    this.fireplaceLight = fireplace instanceof PointLight ? fireplace : null;
    const moon = this.scene.lights.find((entry) => entry.name === "moonlight");
    this.moon = moon instanceof DirectionalLight ? moon : null;

    this.groundAt = createGroundProbe(this.scene);
    this.rig = new CameraRig(
      this.scene,
      canvas,
      () => !this.interactionBlocked && !useGame.getState().menuOpen,
    );
    this.rig.setSensitivity(useGame.getState().settings.sensitivity);

    const pipeline = new DefaultRenderingPipeline("main-pipeline", true, this.scene, [
      this.rig.camera,
    ]);
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = true;
    pipeline.bloomThreshold = 0.72;
    pipeline.bloomWeight = 0.38;
    pipeline.bloomKernel = 48;
    pipeline.bloomScale = 0.5;
    pipeline.chromaticAberrationEnabled = true;
    pipeline.chromaticAberration.aberrationAmount = 0;
    pipeline.grainEnabled = true;
    pipeline.grain.intensity = 7;
    pipeline.grain.animated = true;
    pipeline.imageProcessingEnabled = true;
    pipeline.imageProcessing.toneMappingEnabled = true;
    pipeline.imageProcessing.toneMappingType = 1;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 2.4;
    pipeline.imageProcessing.vignetteColor.set(0, 0, 0, 0);
    pipeline.imageProcessing.contrast = 1.25;
    pipeline.imageProcessing.exposure = 1.15;

    this.pipeline = pipeline;
    this.effects = new Effects(this.scene, this.rig, pipeline);
    this.arenas = new ArenaManager(this.scene);
    this.host = createHostNpc(this.scene);

    if (this.moon) {
      this.moon.intensity = 1.6;
      const generator = new ShadowGenerator(1024, this.moon);
      generator.usePercentageCloserFiltering = true;
      generator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      generator.bias = 0.002;
      generator.darkness = 0.35;
      this.shadows = generator;
    } else {
      this.shadows = null;
    }

    this.lobbyNight = createLobbyNight(this.scene);

    for (const mesh of this.scene.meshes) {
      if (/floor|island-grass|island-sand|island-paths|plaza/.test(mesh.name)) {
        mesh.receiveShadows = true;
      }
    }

    this.createMarkers();

    window.addEventListener("pointerdown", this.audioStartHandler);
    window.addEventListener("keydown", this.audioStartHandler);
    window.addEventListener("resize", this.resizeHandler);

    if (import.meta.env.DEV) {
      (window as DebugWindow).__islandCasesDebug = this.debugApi;
    }

    void loadAvatarFactory(this.scene).then((factory) => {
      if (!this.disposed && factory) {
        this.avatar = factory;
        this.rebuildCharacters();
      }
    });

    this.engine.runRenderLoop(() => this.render());
    this.inputTimer = setInterval(() => this.sendCurrentInput(), 1000 / INPUT_SEND_RATE);
  }

  private createMarkers(): void {
    const clueMaterial = new StandardMaterial("clue-marker-material", this.scene);
    clueMaterial.emissiveColor = Color3.FromHexString("#C9A45C");
    clueMaterial.disableLighting = true;

    for (const clue of CLUES) {
      const mesh = MeshBuilder.CreateSphere(
        `clue-marker-${clue.id}`,
        { diameter: 0.16, segments: 8 },
        this.scene,
      );
      mesh.position.set(clue.x, 1.1, clue.z);
      mesh.material = clueMaterial;
      mesh.isPickable = false;
      this.clueMarkers.push({
        id: clue.id,
        zoneId: findMansionZone(clue.x, clue.z)?.id ?? null,
        mesh,
      });
    }

    const hubMaterial = new StandardMaterial("hub-marker-material", this.scene);
    hubMaterial.emissiveColor = Color3.FromHexString("#7FD1B9");
    hubMaterial.disableLighting = true;

    for (const interactable of HUB_INTERACTABLES) {
      const mesh = MeshBuilder.CreateSphere(
        `hub-marker-${interactable.id}`,
        { diameter: 0.2, segments: 8 },
        this.scene,
      );
      mesh.position.set(interactable.x, 1.35, interactable.z);
      mesh.material = hubMaterial;
      mesh.isPickable = false;
      this.hubMarkers.push({
        id: interactable.id,
        zoneId: findMansionZone(interactable.x, interactable.z)?.id ?? null,
        mesh,
      });
    }
  }

  private get localState(): PlayerView | undefined {
    return this.localSessionId ? this.network.state?.players.get(this.localSessionId) : undefined;
  }

  private canMove(state: MatchStateView | null, me: PlayerView | undefined): boolean {
    if (
      !state ||
      !me ||
      !me.alive ||
      me.downed ||
      this.interactionBlocked ||
      useGame.getState().menuOpen
    ) {
      return false;
    }

    if (state.phase === MATCH_PHASES.LOBBY && state.timer > 0) {
      return false;
    }

    return MOVING_PHASES.has(state.phase) && this.vertical.y > -0.5;
  }

  private sendCurrentInput(): void {
    if (this.disposed || !this.network.state) {
      return;
    }

    const me = this.localState;

    if (!me?.alive) {
      return;
    }

    const yaw = this.localView?.root.rotation.y ?? 0;
    const allowed = this.canMove(this.network.state, me);
    const axes = allowed ? this.currentAxes : ZERO_AXES;
    this.network.sendInput({ ...axes, yaw, jump: allowed && this.input.jumpHeld });
  }

  addPlayer(sessionId: string, player: PlayerView, isLocal: boolean): void {
    if (this.characters.has(sessionId)) {
      return;
    }

    const partner = this.isPartner(sessionId, player);
    const view = createCharacter(this.scene, {
      name: player.name,
      teamColor: teamColor(player.team),
      isLocal,
      bot: player.bot,
      partner,
      avatar: this.avatar,
    });
    view.root.position.set(player.x, player.y, player.z);
    view.root.rotation.y = player.rotation;
    this.registerShadow(view);
    this.characters.set(sessionId, {
      view,
      isLocal,
      speed: 0,
      y: player.y,
      lastX: player.x,
      lastZ: player.z,
      ground: 0,
      team: player.team,
      partner,
    });

    if (isLocal) {
      this.localSessionId = sessionId;
      this.localView = view;
      this.snapCamera = true;
      this.rig.faceYaw(0);
    }
  }

  removePlayer(sessionId: string): void {
    const entry = this.characters.get(sessionId);

    if (!entry) {
      return;
    }

    entry.view.dispose();
    this.characters.delete(sessionId);

    if (this.localSessionId === sessionId) {
      this.localSessionId = null;
      this.localView = null;
    }
  }

  onFx(event: FxEvent): void {
    const entry = this.characters.get(event.id);
    const position = entry ? entry.view.root.position.clone() : new Vector3(event.x, 0, event.z);
    const local = event.id === this.localSessionId;
    const target = this.rig.camera.target;
    const near = Vector3.Distance(position, target) < 14;

    switch (event.kind) {
      case "eliminated":
      case "shot":
        if (event.kind === "eliminated") {
          this.effects.elimination(position, near, local);
          sfx.elimination(near || local);
        } else {
          this.effects.burst(
            position.add(new Vector3(0, 1.2, 0)),
            ["#FFFFFF", "#FF3B4E"],
            40,
            4,
            0.5,
          );
          sfx.shot();
        }
        break;
      case "downed":
        this.effects.burst(position, ["#FF7A3D", "#F3D98B"], 50, 4, 0.8);
        this.effects.ring(position, "#FF7A3D", 2.2);
        sfx.downed();

        if (local) {
          this.rig.shake(0.06, 0.4);
        }
        break;
      case "revived":
        this.effects.burst(position, ["#7CF0B1", "#F3D98B"], 70, 3, 1.1);
        this.effects.ring(position, "#7CF0B1", 2.6);
        sfx.revived();
        break;
      case "pass":
        this.effects.burst(
          position.add(new Vector3(0, 1.6, 0)),
          ["#E0663F", "#1A1015"],
          30,
          3,
          0.6,
        );
        sfx.pass();
        break;
      case "shove":
        this.effects.ring(position, "#B07CE0", 2.4, 0.35);
        sfx.shove();
        break;
      case "finish":
        this.effects.burst(position, ["#F3D98B", "#7CF0B1"], 60, 5, 1);

        if (local) {
          sfx.finish();
        }
        break;
      case "spared":
        this.effects.burst(position, ["#F3D98B", "#FFFFFF"], 80, 5, 1.4);
        break;
      default:
        break;
    }
  }

  setInteractionBlocked(blocked: boolean): void {
    this.interactionBlocked = blocked;

    if (blocked) {
      this.rig.releasePointer();
      this.input.consumeInteract();
      useGame.getState().set({ focus: null });
    }
  }

  setCameraSensitivity(value: number): void {
    this.rig.setSensitivity(value);
  }

  releasePointer(): void {
    this.rig.releasePointer();
  }

  setVolume(volume: number): void {
    this.ambientAudio.setMasterVolume(volume);
    sfx.setVolume(volume);
    this.fireAudio.setMasterVolume(volume);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.engine.stopRenderLoop();

    if (this.inputTimer) {
      clearInterval(this.inputTimer);
      this.inputTimer = null;
    }

    window.removeEventListener("resize", this.resizeHandler);
    window.removeEventListener("pointerdown", this.audioStartHandler);
    window.removeEventListener("keydown", this.audioStartHandler);
    this.fireAudio.dispose();
    this.ambientAudio.dispose();
    this.rig.dispose();
    this.input.dispose();

    if ((window as DebugWindow).__islandCasesDebug === this.debugApi) {
      delete (window as DebugWindow).__islandCasesDebug;
    }

    for (const entry of this.characters.values()) {
      entry.view.dispose();
    }

    this.characters.clear();
    this.effects.dispose();
    this.arenas.dispose();
    this.host.dispose();
    this.exterior.dispose();
    this.roomDetails.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }

  private isPartner(sessionId: string, player: PlayerView): boolean {
    const me = this.localState;
    return Boolean(
      me && sessionId !== this.localSessionId && me.team >= 0 && me.team === player.team,
    );
  }

  private registerShadow(view: CharacterView): void {
    if (!this.shadows) {
      return;
    }

    for (const mesh of view.body.getChildMeshes()) {
      this.shadows.addShadowCaster(mesh, false);
    }
  }

  private rebuildCharacters(): void {
    const state = this.network.state;

    if (!state) {
      return;
    }

    for (const [id, entry] of [...this.characters]) {
      const player = state.players.get(id);
      this.removePlayer(id);

      if (player) {
        this.addPlayer(id, player, entry.isLocal);
      }
    }
  }

  private render(): void {
    if (this.disposed) {
      return;
    }

    const realDt = Math.min(this.engine.getDeltaTime() / 1000, 0.1);
    const visualDt = realDt * this.effects.timeScale;
    const state = this.network.state;

    if (state && state.phase !== this.lastPhase) {
      if (this.lastPhase === MATCH_PHASES.BRIEFING) {
        this.rig.setRadiusOverride(null);
        this.snapCamera = true;
      }

      this.lastPhase = state.phase;
      this.cinematicTime = 0;

      if (state.phase === MATCH_PHASES.BRIEFING || state.phase === MATCH_PHASES.FINAL) {
        this.rig.faceYaw(0);
      }
    }

    this.updateLocal(realDt, state);
    this.updateSpectatorCamera(realDt, state);

    const target = this.rig.camera.target;
    this.viewedArena = this.arenas.update(
      visualDt,
      state,
      this.localSessionId ?? "",
      target.x,
      target.z,
    );
    const zone = this.viewedArena ? null : findMansionZone(target.x, target.z);
    const zoneId = zone?.id ?? null;
    const indoor = Boolean(this.viewedArena) || (zoneId !== null && zoneId !== "island");

    this.rig.setIndoor(indoor && !this.viewedArena);
    this.rig.setBounds(
      this.viewedArena
        ? this.arenas.cameraBounds(this.viewedArena)
        : zone && zone.id !== "island"
          ? {
              minX: zone.minX + 0.35,
              maxX: zone.maxX - 0.35,
              minZ: zone.minZ + 0.35,
              maxZ: zone.maxZ - 0.35,
            }
          : null,
    );
    this.roomDetails.update(zoneId, !this.viewedArena);
    this.exterior.setActive(zoneId === "island");
    this.exterior.update(realDt);
    this.ambientAudio.setZone(
      this.viewedArena ? `arena:${this.viewedArena}` : zoneId,
      state?.phase ?? null,
    );
    this.updateEnvironment(zoneId);

    const openDoors = state?.openDoors ?? [];
    this.roomDetails.syncDoors(openDoors);
    this.syncDoorAudio(openDoors);
    this.roomDetails.updateDoors(realDt);
    this.syncCharacters(visualDt, realDt, state, zoneId);
    this.syncMarkers(state, zoneId);
    this.host.setEnabled(
      !this.viewedArena &&
        (zoneId === START_ROOM_ID || zoneId === "library" || zoneId === "main-hall"),
    );
    this.host.update(
      realDt,
      state?.phase === MATCH_PHASES.BRIEFING,
      this.localView
        ? { x: this.localView.root.position.x, z: this.localView.root.position.z }
        : null,
    );
    this.updateOcclusion(realDt);
    this.updateFire(realDt);
    this.updateShadowFrustum();
    this.effects.update(realDt);
    this.rig.update(realDt);
    this.scene.render();

    this.statsAccumulator += realDt;

    if (this.statsAccumulator >= 0.5) {
      this.statsAccumulator = 0;
      useGame
        .getState()
        .set({ stats: { fps: Math.round(this.engine.getFps()), players: this.characters.size } });
    }
  }

  private updateEnvironment(zoneId: string | null): void {
    const outdoors = !this.viewedArena && (zoneId === "island" || zoneId === null);
    const lobby = this.network.state?.phase === MATCH_PHASES.LOBBY;
    this.lobbyNight.set(lobby);
    this.pipeline.imageProcessing.vignetteWeight = lobby ? 1.8 : 2.4;
    const density = this.viewedArena ? 0.012 : outdoors ? (lobby ? 0.01 : 0.016) : 0.028;
    this.scene.fogDensity += (density - this.scene.fogDensity) * 0.08;
  }

  private updateShadowFrustum(): void {
    if (!this.moon) {
      return;
    }

    const target = this.rig.camera.target;
    this.moon.position.set(target.x + 12, 30, target.z - 9);
  }

  private updateLocal(dt: number, state: MatchStateView | null): void {
    const local = this.localView;
    const me = this.localState;

    if (!local || !state || !me) {
      return;
    }

    if (!me.alive) {
      this.currentAxes = ZERO_AXES;
      return;
    }

    if (this.interactionBlocked) {
      this.input.consumeInteract();

      if (this.input.consumeCancel()) {
        useGame.getState().set({ hubPanel: null });
        this.setInteractionBlocked(false);
      }
    }

    const arenaChanged = me.arena !== this.lastArena;
    const errorX = me.x - local.root.position.x;
    const errorZ = me.z - local.root.position.z;
    const errorSq = errorX * errorX + errorZ * errorZ;

    if (arenaChanged || errorSq > SNAP_DISTANCE * SNAP_DISTANCE) {
      local.root.position.set(me.x, me.y, me.z);
      local.root.rotation.y = me.rotation;
      this.vertical.y = me.y;
      this.vertical.vy = 0;
      this.lastArena = me.arena;
      this.snapCamera = true;

      if (arenaChanged) {
        this.rig.faceYaw(me.rotation);
      }
    }

    if (state.phase === MATCH_PHASES.BRIEFING) {
      this.currentAxes = ZERO_AXES;
      local.root.position.y = this.vertical.y;
      this.briefingCamera(dt);
      return;
    }

    const allowed = this.canMove(state, me);
    const axes = allowed
      ? this.rig.worldAxes(this.input.getAxes().moveX, this.input.getAxes().moveZ)
      : ZERO_AXES;
    this.currentAxes = axes;
    const arena = isGameId(me.arena) ? ARENAS[me.arena] : null;
    const partner = this.partnerOf(state, me);
    const speed = PLAYER_SPEED * (arena ? gameSpeedFactor(state.gameId, me, partner) : 1);

    if (axes.moveX !== 0 || axes.moveZ !== 0) {
      local.root.rotation.y = lerpAngle(
        local.root.rotation.y,
        Math.atan2(axes.moveX, axes.moveZ),
        Math.min(1, dt * 14),
      );
      applyMovement(
        local.root.position,
        axes,
        speed,
        dt,
        ROOM_BOUNDS,
        arena ? arena.obstacles : getActiveMansionObstacles(state.openDoors),
        arena?.area ?? null,
      );
    }

    if (errorSq > LOCAL_CORRECTION_THRESHOLD * LOCAL_CORRECTION_THRESHOLD) {
      const correction = smoothingFactor(LOCAL_CORRECTION_RATE, dt);
      local.root.position.x += (me.x - local.root.position.x) * correction;
      local.root.position.z += (me.z - local.root.position.z) * correction;
    }

    if (me.y < -0.5 || me.downed) {
      this.vertical.y += (me.y - this.vertical.y) * Math.min(1, dt * 12);
      this.vertical.vy = 0;
    } else {
      const supported = arena
        ? isFloorAt(state.gameId, state.game, local.root.position.x, local.root.position.z)
        : true;
      stepVertical(this.vertical, allowed && this.input.jumpHeld, supported, dt);

      if (Math.abs(this.vertical.y - me.y) > 1.5) {
        this.vertical.y = me.y;
      }
    }

    local.root.position.y = this.vertical.y;
    this.rig.follow(
      local.root.position.x,
      Math.max(-2, this.vertical.y),
      local.root.position.z,
      dt,
      this.snapCamera,
    );
    this.snapCamera = false;

    if (this.input.consumeCancel() && this.rig.pointerLocked) {
      this.rig.releasePointer();
    }

    this.updateInteraction(state, me, local.root.position.x, local.root.position.z);
  }

  private briefingCamera(dt: number): void {
    this.cinematicTime += dt;
    this.rig.follow(HOST_POSITION.x, 0.55, HOST_POSITION.z, dt, this.snapCamera);
    this.snapCamera = false;
    this.rig.setRadiusOverride(4.8);
    const camera = this.rig.camera;
    const blend = Math.min(1, dt * 1.6);
    const alpha = -Math.PI / 2 + Math.sin(this.cinematicTime * 0.22) * 0.24;
    camera.alpha += (alpha - camera.alpha) * blend;
    camera.beta += (1.34 - camera.beta) * blend;
  }

  private updateInteraction(state: MatchStateView, me: PlayerView, x: number, z: number): void {
    const store = useGame.getState();

    if (this.interactionBlocked) {
      return;
    }

    if (me.arena) {
      const label = ACTION_GAMES[state.gameId];
      const focus: InteractionFocus | null =
        label && state.phase === MATCH_PHASES.ROOM_PLAY ? { kind: "action", label } : null;

      if (store.focus?.kind !== focus?.kind) {
        store.set({ focus });
      }

      if (this.input.consumeInteract() && focus) {
        this.network.sendAction();
      }

      return;
    }

    const openDoors = state.openDoors;
    const door = findNearbyClosedDoor(x, z, openDoors);
    const hub = door ? null : findNearbyHubInteractable(x, z);
    const clue = door || hub ? null : findNearbyClue(x, z);
    const detail =
      door || hub || clue || !isMansionTourPhase(state.phase)
        ? null
        : findNearbyMansionDetail(x, z);
    const focus: InteractionFocus | null = door
      ? { kind: "door", door }
      : hub
        ? { kind: "hub", interactable: hub }
        : clue
          ? { kind: "clue", clue }
          : detail
            ? { kind: "detail", detail }
            : null;
    const previous = store.focus;
    const changed =
      previous?.kind !== focus?.kind ||
      (previous?.kind === "door" && focus?.kind === "door" && previous.door.id !== focus.door.id) ||
      (previous?.kind === "hub" &&
        focus?.kind === "hub" &&
        previous.interactable.id !== focus.interactable.id) ||
      (previous?.kind === "clue" && focus?.kind === "clue" && previous.clue.id !== focus.clue.id) ||
      (previous?.kind === "detail" &&
        focus?.kind === "detail" &&
        previous.detail.id !== focus.detail.id);

    if (changed) {
      store.set({ focus });
    }

    if (!this.input.consumeInteract()) {
      return;
    }

    if (door) {
      this.network.sendDoorInteract(door.id);
    } else if (hub) {
      this.network.sendHubInteract(hub.id);
    } else if (clue) {
      this.network.sendInspect(clue.id);
      sfx.clue();
    } else if (detail) {
      store.set({ detail: { ...detail } });
    }
  }

  private partnerOf(state: MatchStateView, me: PlayerView): PlayerView | undefined {
    if (me.team < 0) {
      return undefined;
    }

    for (const [id, player] of state.players) {
      if (id !== this.localSessionId && player.team === me.team) {
        return player;
      }
    }

    return undefined;
  }

  private spectateCandidates(state: MatchStateView): string[] {
    return [...state.players.entries()]
      .filter(([id, player]) => id !== this.localSessionId && player.alive)
      .sort((a, b) => a[1].team - b[1].team)
      .map(([id]) => id);
  }

  private updateSpectatorCamera(dt: number, state: MatchStateView | null): void {
    const me = this.localState;

    if (!state || !me || me.alive) {
      return;
    }

    const store = useGame.getState();
    let { targetId, free } = store.spectating;
    const candidates = this.spectateCandidates(state);

    if (this.input.consume("KeyF")) {
      free = !free;
    }

    const next = this.input.consume("KeyE");
    const previous = this.input.consume("KeyQ");

    if (candidates.length > 0 && (next || previous || !candidates.includes(targetId))) {
      if (!candidates.includes(targetId)) {
        const preferred =
          me.spectatorTarget && candidates.includes(me.spectatorTarget)
            ? me.spectatorTarget
            : candidates[0];
        this.spectateIndex = Math.max(0, candidates.indexOf(preferred ?? ""));
      } else {
        this.spectateIndex =
          (candidates.indexOf(targetId) + (next ? 1 : -1) + candidates.length) % candidates.length;
      }

      targetId = candidates[this.spectateIndex] ?? "";
      free = next || previous ? false : free;
    }

    if (targetId !== store.spectating.targetId || free !== store.spectating.free) {
      store.set({ spectating: { targetId, free } });
    }

    if (free || !targetId) {
      const anchor = freeCameraAnchor(state, this.rig.camera.target.x, this.rig.camera.target.z);

      if (anchor) {
        this.rig.camera.target.x = anchor.x;
        this.rig.camera.target.z = anchor.z;
        this.rig.camera.target.y = Math.max(this.rig.camera.target.y, 2);
      }

      const axes = this.input.getAxes();
      const world = this.rig.worldAxes(axes.moveX, axes.moveZ);
      const vertical =
        Number(this.input.isDown("Space")) -
        Number(this.input.isDown("ShiftLeft") || this.input.isDown("ShiftRight"));
      this.rig.fly(world.moveX, world.moveZ, vertical, dt);
      return;
    }

    const entry = this.characters.get(targetId);
    const target = state.players.get(targetId);

    if (entry) {
      this.rig.follow(
        entry.view.root.position.x,
        Math.max(-2, entry.view.root.position.y),
        entry.view.root.position.z,
        dt,
      );
    } else if (target) {
      this.rig.follow(target.x, target.y, target.z, dt);
    }
  }

  private sameSpace(x: number, z: number, zoneId: string | null): boolean {
    const arena = this.arenas.viewedArena(x, z);

    if (this.viewedArena || arena) {
      return arena === this.viewedArena;
    }

    const zone = findMansionZone(x, z)?.id ?? null;
    return zone === zoneId || zone === "island" || zoneId === "island" || zoneId === null;
  }

  private syncCharacters(
    visualDt: number,
    realDt: number,
    state: MatchStateView | null,
    zoneId: string | null,
  ): void {
    if (!state) {
      return;
    }

    const smoothing = smoothingFactor(REMOTE_INTERPOLATION_RATE, visualDt);
    const target = this.rig.camera.target;
    const crowded = CROWDED_PHASES.has(state.phase);

    for (const [sessionId, entry] of this.characters) {
      const player = state.players.get(sessionId);

      if (!player) {
        continue;
      }

      const root = entry.view.root;

      if (!entry.isLocal) {
        const dx = player.x - root.position.x;
        const dz = player.z - root.position.z;

        if (dx * dx + dz * dz > SNAP_DISTANCE * SNAP_DISTANCE) {
          root.position.set(player.x, player.y, player.z);
        } else {
          root.position.x += dx * smoothing;
          root.position.z += dz * smoothing;
          root.position.y += (player.y - root.position.y) * smoothing;
        }

        root.rotation.y = lerpAngle(root.rotation.y, player.rotation, smoothing);
      }

      const partner = this.isPartner(sessionId, player);

      if (entry.team !== player.team || entry.partner !== partner) {
        entry.team = player.team;
        entry.partner = partner;
        entry.view.setTeamColor(teamColor(player.team));
        entry.view.setIdentity(teamColor(player.team), partner);
      }

      entry.view.setNumber(player.slot > 0 ? player.slot : null);

      const visible =
        player.alive && (entry.isLocal || this.sameSpace(root.position.x, root.position.z, zoneId));
      entry.view.setVisible(visible);

      const moving = visible || entry.isLocal;
      if (moving) {
        const moved =
          Math.hypot(root.position.x - entry.lastX, root.position.z - entry.lastZ) /
          Math.max(realDt, 0.001);
        entry.speed += (moved - entry.speed) * Math.min(1, realDt * 10);
        entry.lastX = root.position.x;
        entry.lastZ = root.position.z;
        entry.view.setMoving(entry.speed, root.position.y > 0.05, visualDt);
        entry.ground +=
          (this.groundAt(root.position.x, root.position.z) - entry.ground) *
          Math.min(1, realDt * 18);
        entry.view.setGround(entry.ground);
      } else {
        entry.lastX = root.position.x;
        entry.lastZ = root.position.z;
      }

      entry.view.setState({
        alive: player.alive,
        downed: player.downed,
        carrying: player.carrying,
        safe: player.safe,
      });

      if (visible && !entry.isLocal) {
        const distance = Math.hypot(root.position.x - target.x, root.position.z - target.z);
        const eye = this.rig.camera.position;
        const fromCamera = Math.hypot(root.position.x - eye.x, root.position.z - eye.z);
        const nearCamera = Math.max(0, Math.min(1, (fromCamera - 2.5) / 1.5));
        const opacity =
          (partner ? 1 : crowded ? 0 : Math.max(0, Math.min(1, (LABEL_RANGE - distance) / 2.5))) *
          nearCamera;
        entry.view.setLabel(opacity);
      }
    }
  }

  private syncMarkers(state: MatchStateView | null, zoneId: string | null): void {
    const me = this.localState;
    const discovered =
      me && me.team >= 0 ? (state?.teams.get(String(me.team))?.discoveredClues ?? []) : [];

    for (const marker of this.clueMarkers) {
      marker.mesh.setEnabled(
        !this.viewedArena && marker.zoneId === zoneId && !discovered.includes(marker.id),
      );
    }

    for (const marker of this.hubMarkers) {
      marker.mesh.setEnabled(!this.viewedArena && marker.zoneId === zoneId);
    }
  }

  private updateOcclusion(dt: number): void {
    if (this.viewedArena) {
      return;
    }

    const camera = this.rig.camera;
    const from = camera.position;
    const to = camera.target;
    const targetDistance = Vector3.Distance(from, to);
    this.occlusionRay.origin.copyFrom(from);
    this.occlusionTmpVec.copyFrom(to).subtractInPlace(from);
    this.occlusionRay.direction.copyFrom(this.occlusionTmpVec).normalize();
    const step = dt / OCCLUSION_FADE_SECONDS;
    const dirX = this.occlusionRay.direction.x;
    const dirY = this.occlusionRay.direction.y;
    const dirZ = this.occlusionRay.direction.z;
    const lengthSq = dirX * dirX + dirY * dirY + dirZ * dirZ || 1;

    for (const mesh of this.occluders) {
      if (!mesh.isEnabled()) {
        continue;
      }

      if (mesh.visibility >= 1) {
        const sphere = mesh.getBoundingInfo().boundingSphere;
        const px = sphere.centerWorld.x - from.x;
        const py = sphere.centerWorld.y - from.y;
        const pz = sphere.centerWorld.z - from.z;
        const along = Math.min(1, Math.max(0, (px * dirX + py * dirY + pz * dirZ) / lengthSq));
        const gapX = px - dirX * along;
        const gapY = py - dirY * along;
        const gapZ = pz - dirZ * along;
        const radius = sphere.radiusWorld + OCCLUSION_CLEARANCE;

        if (gapX * gapX + gapY * gapY + gapZ * gapZ > radius * radius) {
          continue;
        }
      }

      const hit = this.occlusionRay.intersectsMesh(mesh, false);
      const blocking = hit.hit && hit.distance < targetDistance - OCCLUSION_CLEARANCE;
      const destination = blocking ? OCCLUSION_MIN_VISIBILITY : 1;
      const current = mesh.visibility;

      mesh.visibility =
        Math.abs(destination - current) <= step
          ? destination
          : current + Math.sign(destination - current) * step;
    }
  }

  private updateFire(dt: number): void {
    this.fireTime += dt;

    if (this.fireplaceLight) {
      const flicker = Math.sin(this.fireTime * 11) * Math.sin(this.fireTime * 4.7 + 1.3);
      this.fireplaceLight.intensity = 8 * (0.92 + flicker * 0.08);
    }

    const local = this.localView?.root.position;
    const distance = local ? Math.hypot(local.x + 6.4, local.z - 8.75) : Infinity;
    this.fireAudio.setVolume(Math.max(0, 1 - distance / 7));
  }

  private syncDoorAudio(openDoors: readonly string[]): void {
    if (!this.doorsInitialized) {
      for (const id of openDoors) {
        this.knownOpenDoors.add(id);
      }

      this.doorsInitialized = true;
      return;
    }

    const changed =
      openDoors.some((id) => !this.knownOpenDoors.has(id)) ||
      [...this.knownOpenDoors].some((id) => !openDoors.includes(id));

    if (!changed) {
      return;
    }

    this.knownOpenDoors.clear();

    for (const id of openDoors) {
      this.knownOpenDoors.add(id);
    }

    sfx.door();
  }

  private getDebugSnapshot(): DebugSnapshot {
    const state = this.network.state;
    const me = this.localState;
    const remote: DebugSnapshot["remote"] = [];

    for (const [sessionId, entry] of this.characters) {
      if (!entry.isLocal) {
        remote.push({
          sessionId,
          x: entry.view.root.position.x,
          z: entry.view.root.position.z,
          alive: state?.players.get(sessionId)?.alive ?? true,
        });
      }
    }

    return {
      propsLoaded: this.propsLoaded,
      local: this.localView
        ? {
            x: this.localView.root.position.x,
            y: this.localView.root.position.y,
            z: this.localView.root.position.z,
            alive: me?.alive ?? true,
            spectating: me?.spectating ?? false,
            spectatorTarget: me?.spectatorTarget ?? "",
          }
        : null,
      authoritative: me ? { x: me.x, z: me.z } : null,
      remote,
      cameraTarget: { x: this.rig.camera.target.x, z: this.rig.camera.target.z },
      cameraAlpha: this.rig.camera.alpha,
      cameraBeta: this.rig.camera.beta,
      pointerLocked: this.rig.pointerLocked,
      occludedMeshes: this.occluders
        .filter((mesh) => mesh.visibility < 0.9)
        .map((mesh) => mesh.name),
      viewedArena: this.viewedArena,
    };
  }
}
