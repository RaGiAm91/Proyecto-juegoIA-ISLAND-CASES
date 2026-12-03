import type { GameId } from "@island-cases/shared";

import type { MiniGame } from "../types.js";
import { BlackCardGame } from "./blackCard.js";
import { ClockSweepGame } from "./clockSweep.js";
import { LastTileGame } from "./lastTile.js";
import { RedLightGame } from "./redLight.js";
import { SuitMemoryGame } from "./suitMemory.js";
import { ThroneGame } from "./throne.js";

export function createGame(id: GameId, scale = 1): MiniGame {
  switch (id) {
    case "last-tile":
      return new LastTileGame(scale);
    case "red-light":
      return new RedLightGame(scale);
    case "suit-memory":
      return new SuitMemoryGame(scale);
    case "clock-sweep":
      return new ClockSweepGame(scale);
    case "throne":
      return new ThroneGame(scale);
    case "black-card":
      return new BlackCardGame(scale);
  }
}
