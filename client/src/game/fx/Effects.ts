import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Meshes/Builders/torusBuilder";

import type { CameraRig } from "../scenes/CameraRig";

interface Ring {
  mesh: Mesh;
  material: StandardMaterial;
  age: number;
  life: number;
}

function sparkTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture("fx-spark", { width: 64, height: 64 }, scene, false);
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.6)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

export class Effects {
  private readonly texture: DynamicTexture;
  private readonly rings: Ring[] = [];
  private readonly warmRing: Mesh;
  private aberration = 0;
  private slowTime = 0;
  private prevAberrationAmount = -1;
  private prevContrast = -1;
  private prevExposure = -1;

  get timeScale(): number {
    return this.slowTime > 0 ? 0.35 : 1;
  }

  constructor(
    private readonly scene: Scene,
    private readonly rig: CameraRig,
    private readonly pipeline: DefaultRenderingPipeline | null,
  ) {
    this.texture = sparkTexture(scene);
    this.warmRing = this.prewarm();
  }

  private prewarm(): Mesh {
    const system = new ParticleSystem("fx-prewarm", 1, this.scene);
    system.particleTexture = this.texture;
    system.blendMode = ParticleSystem.BLENDMODE_ADD;
    system.isReady();
    system.dispose(false);

    const mesh = MeshBuilder.CreateTorus(
      "fx-prewarm-ring",
      { diameter: 1, thickness: 0.06, tessellation: 8 },
      this.scene,
    );
    const material = new StandardMaterial("fx-prewarm-ring-material", this.scene);
    material.emissiveColor = Color3.White();
    material.disableLighting = true;
    material.alpha = 0.5;
    mesh.material = material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    material.forceCompilation(mesh);
    return mesh;
  }

  burst(position: Vector3, colors: [string, string], count = 90, power = 6, life = 1.2): void {
    const system = new ParticleSystem(`fx-burst-${Math.random()}`, count, this.scene);
    system.particleTexture = this.texture;
    system.emitter = position.clone();
    system.minEmitBox = new Vector3(-0.3, 0, -0.3);
    system.maxEmitBox = new Vector3(0.3, 1.6, 0.3);
    system.color1 = Color4.FromHexString(`${colors[0]}FF`);
    system.color2 = Color4.FromHexString(`${colors[1]}FF`);
    system.colorDead = new Color4(0, 0, 0, 0);
    system.minSize = 0.08;
    system.maxSize = 0.32;
    system.minLifeTime = life * 0.4;
    system.maxLifeTime = life;
    system.emitRate = count * 8;
    system.manualEmitCount = count;
    system.blendMode = ParticleSystem.BLENDMODE_ADD;
    system.gravity = new Vector3(0, -6, 0);
    system.direction1 = new Vector3(-1, 1.6, -1);
    system.direction2 = new Vector3(1, 3, 1);
    system.minEmitPower = power * 0.4;
    system.maxEmitPower = power;
    system.updateSpeed = 0.016;
    system.disposeOnStop = true;
    system.targetStopDuration = life;
    system.start();
  }

  ring(position: Vector3, color: string, radius = 2.4, life = 0.45): void {
    const mesh = MeshBuilder.CreateTorus(
      `fx-ring-${Math.random()}`,
      { diameter: 1, thickness: 0.06, tessellation: 40 },
      this.scene,
    );
    const material = new StandardMaterial(`fx-ring-material-${Math.random()}`, this.scene);
    material.emissiveColor = Color3.FromHexString(color);
    material.disableLighting = true;
    mesh.material = material;
    mesh.position.copyFrom(position);
    mesh.position.y += 0.15;
    mesh.isPickable = false;
    mesh.scaling.setAll(0.4);
    mesh.metadata = { radius };
    this.rings.push({ mesh, material, age: 0, life });
  }

  elimination(position: Vector3, near: boolean, local: boolean): void {
    this.burst(position, ["#FF3B4E", "#F3D98B"], local ? 160 : 100, 7, 1.4);
    this.ring(position, "#FF3B4E", 3.2, 0.6);

    if (near || local) {
      this.rig.shake(local ? 0.09 : 0.05, local ? 0.6 : 0.35);
      this.aberration = 1;
    }
  }

  update(dt: number): void {
    if (this.slowTime > 0) {
      this.slowTime = Math.max(0, this.slowTime - dt);
    }

    this.aberration = Math.max(0, this.aberration - dt * 1.4);

    if (this.pipeline) {
      const aberrationAmount = this.aberration * 70;
      if (aberrationAmount !== this.prevAberrationAmount) {
        this.pipeline.chromaticAberration.aberrationAmount = aberrationAmount;
        this.prevAberrationAmount = aberrationAmount;
      }
      const contrast = 1.25 + this.aberration * 0.4;
      if (contrast !== this.prevContrast) {
        this.pipeline.imageProcessing.contrast = contrast;
        this.prevContrast = contrast;
      }
      const exposure = 1.15 - this.aberration * 0.2;
      if (exposure !== this.prevExposure) {
        this.pipeline.imageProcessing.exposure = exposure;
        this.prevExposure = exposure;
      }
    }

    for (let index = this.rings.length - 1; index >= 0; index -= 1) {
      const ring = this.rings[index];

      if (!ring) {
        continue;
      }

      ring.age += dt;
      const t = ring.age / ring.life;
      const radius = (ring.mesh.metadata as { radius: number }).radius;
      ring.mesh.scaling.setAll(0.4 + t * radius * 2);
      ring.material.alpha = Math.max(0, 1 - t);

      if (t >= 1) {
        ring.mesh.dispose();
        ring.material.dispose();
        this.rings.splice(index, 1);
      }
    }
  }

  dispose(): void {
    for (const ring of this.rings) {
      ring.mesh.dispose();
      ring.material.dispose();
    }

    this.rings.length = 0;
    this.warmRing.material?.dispose();
    this.warmRing.dispose();
    this.texture.dispose();
  }
}
