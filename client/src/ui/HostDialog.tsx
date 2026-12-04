import { MATCH_PHASES } from "@island-cases/shared";
import { useEffect, useRef, useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import { useKey } from "./hooks";
import styles from "./HostDialog.module.css";

const VOICE_URL = `${import.meta.env.BASE_URL}audio/voice/host-briefing.mp3`;
const VOICE_DURATION = 36.6;
const DRIFT_TOLERANCE = 0.6;
const LINES = [
  { at: 0, text: "Bienvenidos a la mansión Blackwood. Esta noche… la isla juega con vosotros." },
  { at: 7.8, text: "Jugaréis en parejas. Si tu pareja cae, aún puedes salvarla… o vengarla." },
  { at: 15.0, text: "Votad entre seis salas. Solo se jugarán cuatro. Cada sala… es una prueba." },
  {
    at: 22.1,
    text: "Quien falle, muere. No hay segundas oportunidades. Los caídos… solo podrán mirar.",
  },
  { at: 30.3, text: "La última pareja en pie se queda con la isla. Que empiece el juego." },
] as const;

function lineIndex(elapsed: number): number {
  let index = 0;

  LINES.forEach((line, lineIndex) => {
    if (elapsed >= line.at) {
      index = lineIndex;
    }
  });

  return index;
}

function typed(index: number, elapsed: number): string {
  const line = LINES[index];

  if (!line) {
    return "";
  }

  const end = LINES[index + 1]?.at ?? VOICE_DURATION;
  const progress = (elapsed - line.at) / ((end - line.at) * 0.8);

  return line.text.slice(0, Math.ceil(Math.min(1, Math.max(0, progress)) * line.text.length));
}

export function HostDialog(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);
  const skips = useGame((state) => state.snapshot?.skips ?? 0);
  const humans = useGame((state) => state.snapshot?.humans ?? 0);
  const voice = useGame((state) => state.settings.voice);
  const volume = useGame((state) => state.settings.volume);
  const network = useGame((state) => state.network);
  const [skipped, setSkipped] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const active = phase === MATCH_PHASES.BRIEFING;
  const elapsed = Math.max(0, duration - timer);
  const index = lineIndex(elapsed);
  const shown = typed(index, elapsed);

  useEffect(() => {
    if (!active) {
      setSkipped(false);
    }
  }, [active]);

  useEffect(() => {
    if (!active || !voice) {
      audio.current?.pause();
      return;
    }

    audio.current ??= new Audio(VOICE_URL);
    const player = audio.current;
    player.volume = Math.max(0, Math.min(1, volume));

    if (elapsed >= VOICE_DURATION) {
      player.pause();
      return;
    }

    if (Math.abs(player.currentTime - elapsed) > DRIFT_TOLERANCE) {
      player.currentTime = elapsed;
    }

    if (player.paused) {
      player.play().catch(() => undefined);
    }
  }, [active, voice, volume, elapsed]);

  useEffect(
    () => () => {
      audio.current?.pause();
      audio.current = null;
    },
    [],
  );

  const skip = (): void => {
    if (skipped) {
      return;
    }

    sfx.click();
    setSkipped(true);
    network?.sendSkip();
  };

  useKey("Enter", skip, active);

  if (!active) {
    return null;
  }

  return (
    <section className={styles.dialog} data-testid="host-dialog">
      <div className={styles.portrait} aria-hidden="true">
        <span className={styles.hat} />
        <span className={styles.mask}>
          <i />
          <i />
        </span>
      </div>
      <div className={styles.body}>
        <p className={styles.speaker}>El Anfitrión</p>
        <p className={styles.line}>
          {shown}
          <span className={styles.caret} />
        </p>
        <div className={styles.progress}>
          {LINES.map((_, position) => (
            <span key={position} className={position <= index ? styles.done : ""} />
          ))}
        </div>
      </div>
      <button
        type="button"
        className={styles.skip}
        onClick={skip}
        disabled={skipped}
        data-testid="skip-button"
      >
        {skipped ? `Esperando ${skips}/${humans}` : "Saltar"}
        {!skipped && <kbd>Enter</kbd>}
      </button>
    </section>
  );
}
