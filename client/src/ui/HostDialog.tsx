import { MATCH_PHASES } from "@island-cases/shared";
import { useEffect, useRef, useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import { useKey } from "./hooks";
import styles from "./HostDialog.module.css";

const LINES = [
  "Bienvenidos a la mansión Blackwood. Esta noche, la isla juega con vosotros.",
  "Jugaréis en parejas. Si tu pareja cae, aún puedes salvarla… o vengarla.",
  "Votad entre seis salas. Solo se jugarán cuatro. Cada sala es una prueba.",
  "Quien falle, muere. No hay segundas oportunidades. Los caídos solo podrán mirar.",
  "La última pareja en pie se queda con la isla. Que empiece el juego.",
];
const LINE_SECONDS = 5.6;
const CHARS_PER_SECOND = 34;

function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  const voice =
    voices.find(
      (entry) => entry.lang.startsWith("es") && /male|jorge|diego|juan/i.test(entry.name),
    ) ?? voices.find((entry) => entry.lang.startsWith("es"));

  if (voice) {
    utterance.voice = voice;
  }

  utterance.lang = voice?.lang ?? "es-ES";
  utterance.pitch = 0.55;
  utterance.rate = 0.98;
  utterance.volume = useGame.getState().settings.volume;
  synth.speak(utterance);
}

export function HostDialog(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);
  const skips = useGame((state) => state.snapshot?.skips ?? 0);
  const humans = useGame((state) => state.snapshot?.humans ?? 0);
  const voice = useGame((state) => state.settings.voice);
  const network = useGame((state) => state.network);
  const [skipped, setSkipped] = useState(false);
  const spoken = useRef(-1);
  const active = phase === MATCH_PHASES.BRIEFING;
  const elapsed = Math.max(0, duration - timer);
  const index = Math.min(LINES.length - 1, Math.floor(elapsed / LINE_SECONDS));
  const line = LINES[index] ?? "";
  const shown = line.slice(0, Math.floor((elapsed - index * LINE_SECONDS) * CHARS_PER_SECOND));

  useEffect(() => {
    if (!active) {
      spoken.current = -1;
      setSkipped(false);

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      return;
    }

    if (spoken.current !== index) {
      spoken.current = index;

      if (voice) {
        speak(LINES[index] ?? "");
      }
    }
  }, [active, index, voice]);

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
          {LINES.map((_, lineIndex) => (
            <span key={lineIndex} className={lineIndex <= index ? styles.done : ""} />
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
