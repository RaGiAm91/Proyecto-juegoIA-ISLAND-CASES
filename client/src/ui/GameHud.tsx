import {
  GAME_INFO,
  isGameId,
  MATCH_PHASES,
  SUIT_SYMBOLS,
  teamName,
  type CardSuit,
  type GameSyncView,
  type MatchStateView,
  type PlayerView,
} from "@island-cases/shared";
import { useEffect, useRef } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import styles from "./GameHud.module.css";

interface Props {
  sync: GameSyncView;
  me: PlayerView | undefined;
  snapshot: MatchStateView;
}

function Objective({
  title,
  detail,
  tone,
}: {
  title: string;
  detail?: string;
  tone?: string;
}): React.JSX.Element {
  return (
    <div className={`${styles.objective} ${tone ? (styles[tone] ?? "") : ""}`}>
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}

function quotaLine(snapshot: MatchStateView): string {
  return snapshot.quota > 0 ? `Caídos ${snapshot.fallen}/${snapshot.quota}` : "";
}

function LastTile({ sync }: Props): React.JSX.Element {
  const left = `Quedan ${Math.ceil(sync.c)} s · Caídos ${sync.b}`;

  return sync.tag === "final" ? (
    <Objective title="Última plataforma" detail={left} tone="danger" />
  ) : (
    <Objective
      title={`El anillo exterior cae en ${Math.ceil(sync.a)} s`}
      detail={`${left} · Espacio para saltar`}
    />
  );
}

function RedLight({ sync, me }: Props): React.JSX.Element {
  const previous = useRef(sync.tag);

  useEffect(() => {
    if (previous.current !== sync.tag) {
      if (sync.tag === "warn") {
        sfx.alarm();
      } else if (sync.tag === "green") {
        sfx.greenLight();
      }

      previous.current = sync.tag;
    }
  }, [sync.tag]);

  const label =
    sync.tag === "red"
      ? "¡Luz roja! No te muevas"
      : sync.tag === "warn"
        ? "Atención…"
        : "Luz verde: corre";
  return (
    <div className={styles.lightWrap}>
      <div
        className={`${styles.light} ${styles[`light-${sync.tag}`] ?? ""}`}
        data-testid="red-light"
        data-light={sync.tag}
      >
        <span />
      </div>
      <Objective
        title={me?.safe ? "¡A salvo!" : label}
        detail={`Cruzados ${sync.n}/${sync.c} · Al llegar a ${sync.c}, los demás caen`}
        tone={sync.tag === "red" ? "danger" : undefined}
      />
    </div>
  );
}

function SuitMemory({ sync, snapshot }: Props): React.JSX.Element {
  const suit = sync.cue as CardSuit;
  const symbol = SUIT_SYMBOLS[suit] ?? "";
  const titles: Record<string, string> = {
    show: "Memoriza los palos",
    seek: "Ponte sobre el palo",
    drop: "¡Caen las demás!",
    rest: "Respira…",
  };

  return (
    <div className={styles.suitWrap}>
      {symbol && (
        <div
          key={`${sync.n}-${suit}`}
          className={`${styles.cue} ${suit === "hearts" || suit === "diamonds" ? styles.red : ""}`}
        >
          {symbol}
        </div>
      )}
      <Objective
        title={titles[sync.tag] ?? "Memoria de palos"}
        detail={[
          `Ronda ${sync.n}/${sync.c}`,
          sync.tag === "show" || sync.tag === "seek" ? `${Math.ceil(sync.a)} s` : "",
          quotaLine(snapshot),
        ]
          .filter(Boolean)
          .join(" · ")}
        tone={sync.tag === "drop" ? "danger" : undefined}
      />
    </div>
  );
}

function ClockSweep({ sync, me, snapshot }: Props): React.JSX.Element {
  const lives = me && me.team >= 0 ? (sync.tiles[me.team] ?? 0) : 0;

  return (
    <Objective
      title={sync.c > 0 ? "¡Dos agujas!" : "Salta la aguja"}
      detail={`Reanimaciones ${"♥".repeat(lives)}${"♡".repeat(Math.max(0, 3 - lives))} · ${quotaLine(snapshot)}`}
      tone={sync.c > 0 ? "danger" : undefined}
    />
  );
}

function Throne({ sync, snapshot }: Props): React.JSX.Element {
  const holder = sync.n - 1;
  const closing = sync.cue === "closing";
  const title = closing
    ? `¡El círculo se cierra en ${Math.ceil(sync.a)} s!`
    : `Entra en el círculo · ${Math.ceil(sync.a)} s`;
  const status =
    sync.tag === "held"
      ? `Círculo: ${teamName(holder)}`
      : sync.tag === "contested"
        ? "Círculo compartido"
        : "Círculo vacío";

  return (
    <Objective
      title={title}
      detail={`${status} · E para empujar · ${quotaLine(snapshot)}`}
      tone={closing ? "danger" : undefined}
    />
  );
}

const BLACK_CARD_HINT_SECONDS = 14;

function BlackCardRules(): React.JSX.Element {
  return (
    <ol className={styles.rules} data-testid="black-card-rules">
      <li>¿Llevas la carta? Corre y toca a un rival para pasársela.</li>
      <li>¿No la llevas? Huye de quien la tenga: al acabar la mecha, arde quien la lleve.</li>
    </ol>
  );
}

function BlackCardObjective({ sync, me }: Props): React.JSX.Element {
  if (sync.tag !== "wave") {
    return (
      <Objective
        title={`Siguiente carta en ${Math.ceil(sync.a)} s`}
        detail={`Oleada ${Math.min(sync.n + 1, sync.c)}/${sync.c} · Separaos de los demás`}
      />
    );
  }

  return me?.carrying ? (
    <Objective
      title={`¡Tienes la carta negra! ${Math.ceil(sync.a)} s`}
      detail="Toca a otro jugador para pasársela. No vale tu pareja."
      tone="danger"
    />
  ) : (
    <Objective
      title={`La carta arde en ${Math.ceil(sync.a)} s`}
      detail={`Oleada ${sync.n}/${sync.c} · Huye de quien la lleve · E para salvar a tu pareja quitándosela`}
    />
  );
}

function BlackCard(props: Props): React.JSX.Element {
  const quota = quotaLine(props.snapshot);

  return (
    <div className={styles.stack}>
      <BlackCardObjective {...props} />
      {quota && <span className={styles.quota}>{quota}</span>}
      {props.sync.b < BLACK_CARD_HINT_SECONDS && <BlackCardRules />}
    </div>
  );
}

const VIEWS = {
  "last-tile": LastTile,
  "red-light": RedLight,
  "suit-memory": SuitMemory,
  "clock-sweep": ClockSweep,
  throne: Throne,
  "black-card": BlackCard,
} as const;

export function GameHud(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const sessionId = useGame((state) => state.sessionId);

  if (!snapshot || snapshot.phase !== MATCH_PHASES.ROOM_PLAY || !isGameId(snapshot.gameId)) {
    return null;
  }

  const View = VIEWS[snapshot.gameId];
  const me = snapshot.players.get(sessionId);
  const info = GAME_INFO[snapshot.gameId];

  return (
    <section
      className={styles.hud}
      style={{ "--accent": info.accent } as React.CSSProperties}
      data-testid="game-hud"
      data-game={snapshot.gameId}
    >
      <View sync={snapshot.game} me={me} snapshot={snapshot} />
      {me?.downed && (
        <div className={styles.downed}>
          <strong>Estás herido</strong>
          <span>Tu pareja tiene unos segundos para reanimarte</span>
        </div>
      )}
    </section>
  );
}
