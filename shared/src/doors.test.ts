import { describe, expect, it } from "vitest";

import {
  CLOSED_DOOR_OBSTACLES,
  findNearbyClosedDoor,
  isDoorInRange,
  MANSION_DOORS,
} from "./doors.js";
import { MANSION_DOORWAYS } from "./mansion.js";

const diningDoor = MANSION_DOORS.find((door) => door.id === "dining-door");

describe("mansion doors", () => {
  it("defines one door for each doorway", () => {
    expect(MANSION_DOORS).toHaveLength(MANSION_DOORWAYS.length);
    expect(CLOSED_DOOR_OBSTACLES).toHaveLength(MANSION_DOORWAYS.length);
  });

  it("detects doors inside the interaction radius", () => {
    expect(diningDoor && isDoorInRange(diningDoor, -9.5, -6)).toBe(true);
    expect(diningDoor && isDoorInRange(diningDoor, -10, -4.5)).toBe(true);
    expect(diningDoor && isDoorInRange(diningDoor, -10, -4.3)).toBe(false);
  });

  it("finds nearby closed doors and ignores open ones", () => {
    expect(findNearbyClosedDoor(-9.5, -6, [])?.id).toBe("dining-door");
    expect(findNearbyClosedDoor(-9.5, -6, ["dining-door"])).toBeNull();
  });
});
