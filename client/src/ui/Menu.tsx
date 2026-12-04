import { CAMERA_SENSITIVITY } from "../game/scenes/CameraRig";
import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import styles from "./Menu.module.css";

export function Menu({ onLeave }: { onLeave: () => void }): React.JSX.Element | null {
  const open = useGame((state) => state.menuOpen);
  const settings = useGame((state) => state.settings);
  const update = useGame((state) => state.updateSettings);
  const set = useGame((state) => state.set);
  const stats = useGame((state) => state.stats);

  if (!open) {
    return null;
  }

  const close = (): void => {
    sfx.click();
    set({ menuOpen: false });
  };

  return (
    <div className={styles.backdrop} onClick={close} data-testid="menu">
      <section className={styles.menu} onClick={(event) => event.stopPropagation()}>
        <p className={styles.eyebrow}>Pausa · la partida sigue</p>
        <h2 className={styles.title}>Ajustes</h2>

        <label className={styles.field}>
          <span>
            Sensibilidad de cámara <output>{Math.round(settings.sensitivity * 100)}%</output>
          </span>
          <input
            type="range"
            data-testid="camera-sensitivity"
            min={CAMERA_SENSITIVITY.min}
            max={CAMERA_SENSITIVITY.max}
            step={CAMERA_SENSITIVITY.step}
            value={settings.sensitivity}
            onChange={(event) => update({ sensitivity: Number(event.target.value) })}
          />
        </label>

        <label className={styles.field}>
          <span>
            Volumen <output>{Math.round(settings.volume * 100)}%</output>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(event) => update({ volume: Number(event.target.value) })}
          />
        </label>

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={settings.voice}
            onChange={(event) => update({ voice: event.target.checked })}
          />
          <span>Voz del Anfitrión (síntesis del navegador)</span>
        </label>

        <dl className={styles.keys}>
          <dt>
            <kbd>WASD</kbd>
          </dt>
          <dd>Moverse</dd>
          <dt>
            <kbd>Ratón</kbd>
          </dt>
          <dd>Mirar (clic para capturar)</dd>
          <dt>
            <kbd>Espacio</kbd>
          </dt>
          <dd>Saltar</dd>
          <dt>
            <kbd>E</kbd>
          </dt>
          <dd>Acción / interactuar</dd>
          <dt>
            <kbd>Tab</kbd>
          </dt>
          <dd>Marcador</dd>
          <dt>
            <kbd>Q</kbd> <kbd>E</kbd> <kbd>F</kbd>
          </dt>
          <dd>Espectador: cambiar / cámara libre</dd>
        </dl>

        <p className={styles.stats}>
          {stats.fps} FPS · {stats.players} jugadores
        </p>

        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={close}>
            Volver
          </button>
          <button type="button" className={styles.danger} onClick={onLeave}>
            Abandonar
          </button>
        </div>
      </section>
    </div>
  );
}
