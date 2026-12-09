import type {
  FxEvent,
  HubPanelPayload,
  MansionDetail,
  MatchResults,
  MatchStateView,
  PlayerView,
} from "@island-cases/shared";
import { create } from "zustand";

import type { ConnectionStatus, NetworkClient } from "./net/NetworkClient";
import type { InteractionFocus, SceneStats } from "./scenes/MatchScene";

export interface FeedItem {
  key: number;
  event: FxEvent;
  at: number;
}

export interface Settings {
  sensitivity: number;
  volume: number;
  voice: boolean;
}

interface GameStore {
  status: ConnectionStatus;
  statusMessage: string;
  joined: boolean;
  sessionId: string;
  network: NetworkClient | null;
  snapshot: MatchStateView | null;
  results: MatchResults | null;
  feed: FeedItem[];
  focus: InteractionFocus | null;
  hubPanel: HubPanelPayload | null;
  detail: MansionDetail | null;
  stats: SceneStats;
  spectating: { targetId: string; free: boolean };
  settings: Settings;
  menuOpen: boolean;
  set: (partial: Partial<GameStore>) => void;
  pushFeed: (event: FxEvent) => void;
  updateSettings: (partial: Partial<Settings>) => void;
}

let feedKey = 0;

function loadSettings(): Settings {
  const defaults: Settings = { sensitivity: 0.35, volume: 0.7, voice: true };

  try {
    const raw = window.localStorage.getItem("island-cases:settings");
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Settings>) } : defaults;
  } catch {
    return defaults;
  }
}

export const useGame = create<GameStore>()((set) => ({
  status: "idle",
  statusMessage: "",
  joined: false,
  sessionId: "",
  network: null,
  snapshot: null,
  results: null,
  feed: [],
  focus: null,
  hubPanel: null,
  detail: null,
  stats: { fps: 0, players: 0 },
  spectating: { targetId: "", free: false },
  settings: loadSettings(),
  menuOpen: false,
  set: (partial) => set(partial),
  pushFeed: (event) =>
    set((state) => {
      feedKey += 1;
      const now = performance.now();
      const feed = [
        ...state.feed.filter((item) => now - item.at < 6000),
        { key: feedKey, event, at: now },
      ];
      return { feed: feed.slice(-6) };
    }),
  updateSettings: (partial) =>
    set((state) => {
      const settings = { ...state.settings, ...partial };

      try {
        window.localStorage.setItem("island-cases:settings", JSON.stringify(settings));
      } catch {
        return { settings };
      }

      return { settings };
    }),
}));

export function useLocalPlayer(): PlayerView | undefined {
  return useGame((state) => state.snapshot?.players.get(state.sessionId));
}

export function selectPartner(
  snapshot: MatchStateView | null,
  sessionId: string,
): [string, PlayerView] | undefined {
  const me = snapshot?.players.get(sessionId);

  if (!snapshot || !me || me.team < 0) {
    return undefined;
  }

  for (const entry of snapshot.players) {
    if (entry[0] !== sessionId && entry[1].team === me.team) {
      return entry;
    }
  }

  return undefined;
}
