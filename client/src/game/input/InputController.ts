import type { MovementAxes } from "@island-cases/shared";

type InputChangeHandler = () => void;

const EDGE_KEYS = new Set(["KeyE", "KeyQ", "KeyF", "Escape", "Space", "Tab"]);

export class InputController {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  enabled = true;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.isTextTarget(event.target)) {
      return;
    }

    if (event.code === "Space" || event.code === "Tab") {
      event.preventDefault();
    }

    this.keys.add(event.code);

    if (EDGE_KEYS.has(event.code) && !event.repeat) {
      this.pressed.add(event.code);
    }

    this.onChange?.();
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
    this.onChange?.();
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.pressed.clear();
    this.onChange?.();
  };

  constructor(private readonly onChange?: InputChangeHandler) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  consume(code: string): boolean {
    const requested = this.pressed.has(code);
    this.pressed.delete(code);
    return requested;
  }

  consumeInteract(): boolean {
    return this.consume("KeyE");
  }

  consumeCancel(): boolean {
    return this.consume("Escape");
  }

  isDown(code: string): boolean {
    return this.enabled && this.keys.has(code);
  }

  get jumpHeld(): boolean {
    return this.isDown("Space");
  }

  getAxes(): MovementAxes {
    if (!this.enabled) {
      return { moveX: 0, moveZ: 0 };
    }

    const right = Number(this.keys.has("KeyD") || this.keys.has("ArrowRight"));
    const left = Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
    const forward = Number(this.keys.has("KeyW") || this.keys.has("ArrowUp"));
    const back = Number(this.keys.has("KeyS") || this.keys.has("ArrowDown"));

    return { moveX: right - left, moveZ: forward - back };
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.keys.clear();
    this.pressed.clear();
  }

  private isTextTarget(target: EventTarget | null): boolean {
    return (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    );
  }
}
