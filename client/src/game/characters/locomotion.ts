export const WALK_CLIP_SPEED = 0.95;
export const RUN_CLIP_SPEED = 3;
export const PLAYBACK_VARIATION = 0.08;

const MOVE_START = 0.1;
const MOVE_FULL = 0.6;
const RUN_START = 1.5;
const RUN_FULL = 2.7;

export interface LocomotionWeights {
  idle: number;
  walk: number;
  run: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function runMix(speed: number, airborne: boolean): number {
  return airborne ? 1 : clamp01((speed - RUN_START) / (RUN_FULL - RUN_START));
}

export function locomotionWeights(speed: number, airborne: boolean): LocomotionWeights {
  const moving = airborne ? 1 : clamp01((speed - MOVE_START) / (MOVE_FULL - MOVE_START));
  const mix = runMix(speed, airborne);
  return { idle: 1 - moving, walk: moving * (1 - mix), run: moving * mix };
}

export function cycleRate(
  speed: number,
  airborne: boolean,
  walkLength: number,
  runLength: number,
): number {
  const mix = runMix(speed, airborne);
  const walkRate = speed / WALK_CLIP_SPEED / walkLength;
  const runRate = speed / RUN_CLIP_SPEED / runLength;
  return walkRate + (runRate - walkRate) * mix;
}

export function playbackVariation(random: () => number = Math.random): number {
  return 1 + (random() * 2 - 1) * PLAYBACK_VARIATION;
}
