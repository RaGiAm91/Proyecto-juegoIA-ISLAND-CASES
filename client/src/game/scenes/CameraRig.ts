import { smoothingFactor } from "@island-cases/shared";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector2, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";

export const CAMERA_SENSITIVITY = {
  default: 0.35,
  min: 0.1,
  max: 1,
  step: 0.05,
} as const;

const POINTER_SENSITIVITY = 0.0022;
const FOLLOW_RATE = 10;
const TARGET_HEIGHT = 1.4;
const MIN_BETA = 0.38;
const MAX_BETA = 1.5;
const DEFAULT_BETA = 1.3;
const INDOOR_RADIUS = 7;
const OUTDOOR_RADIUS = 12;
const MIN_RADIUS = 3.2;
const COLLISION_RADIUS = 1.2;

export interface CameraBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class CameraRig {
  readonly camera: ArcRotateCamera;
  pointerLocked = false;
  private sensitivity: number = CAMERA_SENSITIVITY.default;
  private shakeAmount = 0;
  private shakeTime = 0;
  private lastPointer: { x: number; y: number } | null = null;
  private readonly offset = new Vector2(0, 0);
  private desiredRadius = 7.2;
  private limitRadius = OUTDOOR_RADIUS;
  private bounds: CameraBounds | null = null;
  private radiusOverride: number | null = null;
  private readonly followDestination = new Vector3();
  private readonly followLerpResult = new Vector3();

  private readonly pointerMoveHandler = (event: PointerEvent): void => {
    if (!this.pointerLocked && event.buttons === 0) {
      this.lastPointer = { x: event.clientX, y: event.clientY };
      return;
    }

    const deltaX = this.pointerLocked
      ? event.movementX
      : this.lastPointer
        ? event.clientX - this.lastPointer.x
        : 0;
    const deltaY = this.pointerLocked
      ? event.movementY
      : this.lastPointer
        ? event.clientY - this.lastPointer.y
        : 0;

    this.camera.inertialAlphaOffset -= deltaX * POINTER_SENSITIVITY * this.sensitivity;
    this.camera.inertialBetaOffset -= deltaY * POINTER_SENSITIVITY * this.sensitivity;
    this.lastPointer = { x: event.clientX, y: event.clientY };
  };

  private readonly pointerLockChangeHandler = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.canvas.style.cursor = this.pointerLocked ? "none" : "";
    this.lastPointer = null;
  };

  private readonly pointerDownHandler = (): void => {
    if (!this.pointerLocked && this.lockAllowed()) {
      Promise.resolve(this.canvas.requestPointerLock()).catch(() => undefined);
    }
  };

  constructor(
    scene: Scene,
    private readonly canvas: HTMLCanvasElement,
    private readonly lockAllowed: () => boolean,
  ) {
    this.camera = new ArcRotateCamera(
      "third-person-camera",
      -Math.PI / 2,
      DEFAULT_BETA,
      7.2,
      new Vector3(-7, TARGET_HEIGHT, -24),
      scene,
    );
    this.camera.inputs.clear();
    this.camera.lowerRadiusLimit = COLLISION_RADIUS;
    this.camera.upperRadiusLimit = OUTDOOR_RADIUS;
    this.camera.lowerBetaLimit = MIN_BETA;
    this.camera.upperBetaLimit = MAX_BETA;
    this.camera.inertia = 0.7;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 600;
    this.camera.fov = 0.9;
    this.camera.targetScreenOffset = this.offset;

    canvas.addEventListener("pointermove", this.pointerMoveHandler);
    canvas.addEventListener("pointerdown", this.pointerDownHandler);
    canvas.addEventListener("wheel", this.wheelHandler, { passive: true });
    document.addEventListener("pointerlockchange", this.pointerLockChangeHandler);
  }

  private readonly wheelHandler = (event: WheelEvent): void => {
    const next = this.desiredRadius + Math.sign(event.deltaY) * 0.8;
    this.desiredRadius = Math.min(this.limitRadius, Math.max(MIN_RADIUS, next));
  };

  setSensitivity(value: number): void {
    const clamped = Math.min(CAMERA_SENSITIVITY.max, Math.max(CAMERA_SENSITIVITY.min, value));
    this.sensitivity = Number.isFinite(clamped) ? clamped : CAMERA_SENSITIVITY.default;
  }

  getSensitivity(): number {
    return this.sensitivity;
  }

  releasePointer(): void {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
  }

  setIndoor(indoor: boolean): void {
    this.limitRadius = indoor ? INDOOR_RADIUS : OUTDOOR_RADIUS;
  }

  setRadiusOverride(radius: number | null): void {
    this.radiusOverride = radius;
  }

  setBounds(bounds: CameraBounds | null): void {
    this.bounds = bounds;
  }

  private boundedRadius(): number {
    const bounds = this.bounds;

    if (!bounds) {
      return Infinity;
    }

    const target = this.camera.target;
    const sinBeta = Math.sin(this.camera.beta);
    const dirX = Math.cos(this.camera.alpha) * sinBeta;
    const dirZ = Math.sin(this.camera.alpha) * sinBeta;
    let radius = Infinity;

    if (dirX > 1e-4) {
      radius = Math.min(radius, (bounds.maxX - target.x) / dirX);
    } else if (dirX < -1e-4) {
      radius = Math.min(radius, (bounds.minX - target.x) / dirX);
    }

    if (dirZ > 1e-4) {
      radius = Math.min(radius, (bounds.maxZ - target.z) / dirZ);
    } else if (dirZ < -1e-4) {
      radius = Math.min(radius, (bounds.minZ - target.z) / dirZ);
    }

    return Math.max(COLLISION_RADIUS, radius);
  }

  follow(x: number, y: number, z: number, dt: number, snap = false): void {
    const destination = this.followDestination;
    destination.set(x, y + TARGET_HEIGHT, z);

    if (snap || Vector3.DistanceSquared(this.camera.target, destination) > 400) {
      this.camera.target.copyFrom(destination);
      return;
    }

    const amount = smoothingFactor(FOLLOW_RATE, dt);
    Vector3.LerpToRef(this.camera.target, destination, amount, this.followLerpResult);
    this.camera.target.copyFrom(this.followLerpResult);
  }

  fly(moveX: number, moveZ: number, vertical: number, dt: number): void {
    const forward = this.camera.getForwardRay().direction;
    forward.y = 0;

    if (forward.lengthSquared() > 0.0001) {
      forward.normalize();
    }

    const right = Vector3.Cross(Vector3.Up(), forward).normalize();
    const speed = 11 * dt;
    const delta = forward.scale(moveZ * speed).addInPlace(right.scale(moveX * speed));
    delta.y = vertical * speed;
    this.camera.target.addInPlace(delta);
    this.camera.target.y = Math.min(40, Math.max(0.5, this.camera.target.y));
  }

  faceYaw(yaw: number): void {
    this.camera.alpha = -yaw - Math.PI / 2;
  }

  shake(amount: number, seconds = 0.35): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
    this.shakeTime = Math.max(this.shakeTime, seconds);
  }

  update(dt: number): void {
    const wanted = Math.min(
      this.radiusOverride ?? Math.min(this.desiredRadius, this.limitRadius),
      this.boundedRadius(),
    );
    const current = this.camera.radius;
    this.camera.inertialRadiusOffset = 0;
    this.camera.radius =
      wanted < current ? wanted : current + (wanted - current) * Math.min(1, dt * 3);

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const strength = this.shakeAmount * Math.max(0, this.shakeTime) * 3;
      this.offset.set((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    } else if (this.offset.x !== 0 || this.offset.y !== 0) {
      this.offset.set(0, 0);
      this.shakeAmount = 0;
    }
  }

  worldAxes(moveX: number, moveZ: number): { moveX: number; moveZ: number } {
    if (moveX === 0 && moveZ === 0) {
      return { moveX: 0, moveZ: 0 };
    }

    const forward = this.camera.getForwardRay().direction;
    forward.y = 0;

    if (forward.lengthSquared() < 0.0001) {
      forward.set(0, 0, 1);
    } else {
      forward.normalize();
    }

    const right = Vector3.Cross(Vector3.Up(), forward).normalize();
    const desired = forward.scale(moveZ).addInPlace(right.scale(moveX));

    if (desired.lengthSquared() > 0.0001) {
      desired.normalize();
    }

    return { moveX: desired.x, moveZ: desired.z };
  }

  dispose(): void {
    this.canvas.removeEventListener("pointermove", this.pointerMoveHandler);
    this.canvas.removeEventListener("pointerdown", this.pointerDownHandler);
    this.canvas.removeEventListener("wheel", this.wheelHandler);
    document.removeEventListener("pointerlockchange", this.pointerLockChangeHandler);
    this.releasePointer();
    this.canvas.style.cursor = "";
  }
}
