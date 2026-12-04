import { PLAYER_SPEED } from "@island-cases/shared";
import { describe, expect, it } from "vitest";

import { RUN_CLIP_SPEED, cycleRate, locomotionWeights, playbackVariation } from "./locomotion";

describe("locomotion blend", () => {
  it("idles when still and runs fully at player speed", () => {
    expect(locomotionWeights(0, false)).toEqual({ idle: 1, walk: 0, run: 0 });
    expect(locomotionWeights(PLAYER_SPEED, false)).toEqual({ idle: 0, walk: 0, run: 1 });
  });

  it("blends walk and run in between and always sums to one", () => {
    for (const speed of [0.3, 1, 1.7, 2.2, 3]) {
      const weights = locomotionWeights(speed, false);
      expect(weights.idle + weights.walk + weights.run).toBeCloseTo(1);
    }

    const middle = locomotionWeights(2.1, false);
    expect(middle.walk).toBeGreaterThan(0);
    expect(middle.run).toBeGreaterThan(0);
  });

  it("plays the run clip at the real ground speed", () => {
    const runLength = 0.933;
    const ratio = cycleRate(PLAYER_SPEED, false, 1.333, runLength) * runLength;
    expect(ratio).toBeCloseTo(PLAYER_SPEED / RUN_CLIP_SPEED);
  });

  it("keeps the playback variation within 8 %", () => {
    expect(playbackVariation(() => 0)).toBeCloseTo(0.92);
    expect(playbackVariation(() => 1)).toBeCloseTo(1.08);
  });
});
