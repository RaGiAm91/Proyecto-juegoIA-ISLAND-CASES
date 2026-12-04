import {
  DEFAULT_PLAYER_NAME,
  GAME_INFO,
  GAME_IDS,
  MAX_PLAYER_NAME_LENGTH,
  SUIT_SYMBOLS,
} from "@island-cases/shared";
import { useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import styles from "./TitleScreen.module.css";

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }
}

interface TitleScreenProps {
  connecting: boolean;
  onJoin: (name: string) => void;
}

const STORED_NAME = "island-cases:name";

function initialName(): string {
  try {
    return window.localStorage.getItem(STORED_NAME) ?? DEFAULT_PLAYER_NAME;
  } catch {
    return DEFAULT_PLAYER_NAME;
  }
}

export function TitleScreen({ connecting, onJoin }: TitleScreenProps): React.JSX.Element {
  const [name, setName] = useState(initialName);
  const status = useGame((state) => state.status);
  const message = useGame((state) => state.statusMessage);

  const submit = (): void => {
    if (connecting) {
      return;
    }

    const clean = name.trim() || DEFAULT_PLAYER_NAME;

    try {
      window.localStorage.setItem(STORED_NAME, clean);
    } catch {
      /* storage unavailable */
    }

    sfx.unlock();
    sfx.reveal();
    onJoin(clean);
  };

  return (
    <section className={styles.screen} data-testid="title-screen">
      <button
        type="button"
        className={styles.fullscreen}
        onClick={toggleFullscreen}
        aria-label="Pantalla completa"
        title="Pantalla completa"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      </button>
      <div className={styles.fan} aria-hidden="true">
        {GAME_IDS.map((id, index) => {
          const info = GAME_INFO[id];
          return (
            <div
              key={id}
              className={styles.card}
              style={
                {
                  "--i": index - (GAME_IDS.length - 1) / 2,
                  "--accent": info.accent,
                } as React.CSSProperties
              }
            >
              <span className={styles.cardRank}>
                {info.rank}
                <small>{SUIT_SYMBOLS[info.suit]}</small>
              </span>
              <span className={styles.cardSuit}>{SUIT_SYMBOLS[info.suit]}</span>
            </div>
          );
        })}
      </div>

      <div className={styles.content}>
        <p className={styles.eyebrow}>Mansión Blackwood · 1954</p>
        <h1 className={styles.title}>
          Island <span>Cases</span>
        </h1>
        <p className={styles.tagline}>
          Seis salas. Cuatro pruebas. Una sola pareja sale viva de la isla.
        </p>

        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label className={styles.label} htmlFor="player-name">
            Tu nombre
          </label>
          <div className={styles.row}>
            <input
              id="player-name"
              className={styles.input}
              value={name}
              maxLength={MAX_PLAYER_NAME_LENGTH}
              onChange={(event) => setName(event.target.value)}
              disabled={connecting}
              autoFocus
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className={styles.play}
              disabled={connecting}
              onMouseEnter={() => sfx.hover()}
            >
              {connecting ? "Conectando…" : "Jugar"}
            </button>
          </div>
        </form>

        {status === "error" && (
          <p className={styles.error} role="alert">
            {message || "No se pudo conectar con el servidor."}
          </p>
        )}

        <ul className={styles.controls}>
          <li>
            <kbd>WASD</kbd> moverse
          </li>
          <li>
            <kbd>Ratón</kbd> mirar
          </li>
          <li>
            <kbd>Espacio</kbd> saltar
          </li>
          <li>
            <kbd>E</kbd> acción
          </li>
          <li>
            <kbd>Tab</kbd> marcador
          </li>
          <li>
            <kbd>Esc</kbd> menú
          </li>
        </ul>
      </div>

      <p className={styles.footer}>
        Proyecto escolar · Juega solo con IA o con hasta 20 personas en tu red local
      </p>
    </section>
  );
}
