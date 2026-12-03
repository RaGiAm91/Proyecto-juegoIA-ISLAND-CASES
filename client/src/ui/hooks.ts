import { useEffect, useRef, useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safe / 60);
  return `${minutes}:${String(safe % 60).padStart(2, "0")}`;
}

export function usePhase(): string {
  return useGame((state) => state.snapshot?.phase ?? "LOBBY");
}

export function useTimer(): { timer: number; duration: number } {
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);
  return { timer, duration };
}

export function useCountdownBeeps(active: boolean, timer: number, from = 5): void {
  const last = useRef(Math.ceil(timer));

  useEffect(() => {
    const whole = Math.ceil(timer);

    if (active && whole !== last.current && whole > 0 && whole <= from) {
      sfx.tick(whole <= 3);
    }

    last.current = whole;
  }, [active, from, timer]);
}

export function useKey(
  code: string,
  handler: (event: KeyboardEvent) => void,
  enabled = true,
): void {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const listener = (event: KeyboardEvent): void => {
      if (event.code === code && !event.repeat && !(event.target instanceof HTMLInputElement)) {
        ref.current(event);
      }
    };

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [code, enabled]);
}

export function useHeldKey(code: string): boolean {
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const down = (event: KeyboardEvent): void => {
      if (event.code === code && !(event.target instanceof HTMLInputElement)) {
        setHeld(true);
      }
    };
    const up = (event: KeyboardEvent): void => {
      if (event.code === code) {
        setHeld(false);
      }
    };
    const blur = (): void => setHeld(false);

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [code]);

  return held;
}

export function useElapsed(key: unknown): number {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const loop = (): void => {
      setElapsed((performance.now() - start) / 1000);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return elapsed;
}
