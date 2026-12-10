import { MATCH_PHASES } from "@island-cases/shared";
import { useCallback, useEffect, useRef, useState } from "react";

import styles from "./App.module.css";
import { sfx } from "./game/audio/Sfx";
import { NetworkClient } from "./game/net/NetworkClient";
import { MatchScene } from "./game/scenes/MatchScene";
import { useGame } from "./game/store";
import { GameHud } from "./ui/GameHud";
import { HostDialog } from "./ui/HostDialog";
import {
  ClueToast,
  DeathScreen,
  DetailToast,
  HubPanel,
  InteractionPrompt,
  IntroObjective,
  KillFeed,
  PartnerCard,
  Scoreboard,
  ScreenFlash,
  TopBar,
} from "./ui/Hud";
import { Lobby } from "./ui/Lobby";
import { Menu } from "./ui/Menu";
import { Minimap } from "./ui/Minimap";
import { ResultsScreen } from "./ui/ResultsScreen";
import { GoBanner, RoomIntro, RoundResult } from "./ui/RoundScreens";
import { TitleScreen } from "./ui/TitleScreen";
import { VoteScreen } from "./ui/VoteScreen";

const FULLSCREEN_PHASES = new Set<string>([
  MATCH_PHASES.VOTE,
  MATCH_PHASES.ROOM_INTRO,
  MATCH_PHASES.ROOM_RESULT,
  MATCH_PHASES.FINAL,
]);

export default function App(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<MatchScene | null>(null);
  const joined = useGame((state) => state.joined);
  const phase = useGame((state) => state.snapshot?.phase ?? MATCH_PHASES.LOBBY);
  const settings = useGame((state) => state.settings);
  const menuOpen = useGame((state) => state.menuOpen);
  const [connecting, setConnecting] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(() => document.fullscreenElement !== null);

  useEffect(() => {
    const sync = (): void => setIsFullscreen(document.fullscreenElement !== null);

    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    sceneRef.current?.setCameraSensitivity(settings.sensitivity);
    sceneRef.current?.setVolume(settings.volume);
    sfx.setVolume(settings.volume);
  }, [settings.sensitivity, settings.volume]);

  useEffect(() => {
    if (menuOpen) {
      sceneRef.current?.releasePointer();
    }
  }, [menuOpen]);

  useEffect(() => {
    const blocking = FULLSCREEN_PHASES.has(phase);

    if (blocking) {
      sceneRef.current?.releasePointer();
    }
  }, [phase]);

  const closeHub = useCallback((): void => {
    useGame.getState().set({ hubPanel: null });
    sceneRef.current?.setInteractionBlocked(false);
  }, []);

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) {
      setIsFullscreen(false);
      void document.exitFullscreen();
    } else {
      setIsFullscreen(true);
      void document.documentElement.requestFullscreen?.().catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  const leave = useCallback((): void => {
    sceneRef.current?.dispose();
    sceneRef.current = null;
    useGame.getState().network?.leave();
    useGame.getState().set({
      joined: false,
      network: null,
      snapshot: null,
      results: null,
      feed: [],
      focus: null,
      hubPanel: null,
      sessionId: "",
      menuOpen: false,
      status: "idle",
      statusMessage: "",
      spectating: { targetId: "", free: false },
    });
  }, []);

  useEffect(() => {
    if (!joined) {
      return;
    }

    const onKey = (event: KeyboardEvent): void => {
      if (event.code !== "Escape" || event.repeat) {
        return;
      }

      const store = useGame.getState();

      if (store.hubPanel) {
        closeHub();
        return;
      }

      if (!document.pointerLockElement) {
        store.set({ menuOpen: !store.menuOpen });
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeHub, joined]);

  useEffect(() => () => leave(), [leave]);

  const join = useCallback(
    async (name: string): Promise<void> => {
      const canvas = canvasRef.current;

      if (!canvas || connecting) {
        return;
      }

      setConnecting(true);
      const store = useGame.getState();
      const network = new NetworkClient();
      const scene = new MatchScene(canvas, network);
      scene.setCameraSensitivity(store.settings.sensitivity);
      scene.setVolume(store.settings.volume);
      sceneRef.current = scene;
      store.set({ network, results: null, feed: [] });

      try {
        let lastSnapshotPublish = 0;
        let lastSnapshotPhase: string | null = null;
        await network.connect(name, {
          onStatus: (status, message) =>
            useGame.getState().set({ status, statusMessage: message ?? "" }),
          onPlayerAdd: (sessionId, player) =>
            scene.addPlayer(sessionId, player, sessionId === network.sessionId),
          onPlayerRemove: (sessionId) => scene.removePlayer(sessionId),
          onMatchState: (snapshot) => {
            const now = performance.now();
            const phaseChanged = lastSnapshotPhase !== snapshot.phase;
            const throttleMs = 100;

            if (!phaseChanged && now - lastSnapshotPublish < throttleMs) {
              return;
            }

            lastSnapshotPublish = now;
            lastSnapshotPhase = snapshot.phase;

            const current = useGame.getState();
            const patch: Parameters<typeof current.set>[0] = { snapshot };

            if (snapshot.phase === MATCH_PHASES.LOBBY && current.results) {
              patch.results = null;
            }

            current.set(patch);
          },
          onHubPanel: (panel) => {
            useGame.getState().set({ hubPanel: panel });
            scene.setInteractionBlocked(true);
          },
          onFx: (event) => {
            scene.onFx(event);
            useGame.getState().pushFeed(event);
          },
          onResults: (results) => useGame.getState().set({ results }),
        });
        useGame.getState().set({ joined: true, sessionId: network.sessionId ?? "" });
      } catch (error) {
        scene.dispose();
        network.leave();
        sceneRef.current = null;
        useGame.getState().set({
          network: null,
          status: "error",
          statusMessage: error instanceof Error ? error.message : "No se pudo conectar.",
        });
      } finally {
        setConnecting(false);
      }
    },
    [connecting],
  );

  const inLobby = phase === MATCH_PHASES.LOBBY;
  const fullscreen = FULLSCREEN_PHASES.has(phase);

  return (
    <main className={styles.app}>
      <canvas ref={canvasRef} className={styles.canvas} data-testid="game-canvas" />
      <div className={styles.vignette} />

      {joined ? (
        <div className={styles.hud} data-testid="hud">
          <ScreenFlash />
          <div className={styles.gameControls}>
            <button
              type="button"
              className={
                isFullscreen
                  ? `${styles.fullscreenButton} ${styles.fullscreenExit}`
                  : styles.fullscreenButton
              }
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
              title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {isFullscreen ? (
                  <path d="M8 8H6v6M16 16h6v-6M8 16H6v-6M16 8h6v6" />
                ) : (
                  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                )}
              </svg>
            </button>
            <button
              type="button"
              className={styles.settingsButton}
              onClick={() => useGame.getState().set({ menuOpen: true })}
              aria-label="Ajustes"
              title="Ajustes"
            >
              ⚙
            </button>
          </div>
          {!fullscreen && (
            <>
              <GameHud />
              <GoBanner />
              <IntroObjective />
              <ClueToast />
              <DetailToast />
              <KillFeed />
              <InteractionPrompt />
              {!inLobby && <PartnerCard />}
              <Minimap />
            </>
          )}
          <DeathScreen hidden={fullscreen} />
          {inLobby && <Lobby />}
          <HostDialog />
          <VoteScreen />
          <RoomIntro />
          <RoundResult />
          <ResultsScreen onLeave={leave} />
          <HubPanel onClose={closeHub} />
          <Scoreboard />
          <TopBar />
          <Menu onLeave={leave} />
        </div>
      ) : (
        <TitleScreen connecting={connecting} onJoin={(name) => void join(name)} />
      )}
    </main>
  );
}
