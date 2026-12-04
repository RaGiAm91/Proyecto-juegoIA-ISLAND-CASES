import {
  GAME_INFO,
  isGameId,
  MATCH_PHASES,
  SUIT_SYMBOLS,
  teamColor,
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

function LastTile({ sync }: Props): React.JSX.Element {
  const fallen = `Caídos ${sync.b}/${sync.c} · La sala se cierra al llegar a ${sync.c}`;

  if (sync.tag === "cap") {
    return (
      <Objective
        title="¡Basta! La sala se cierra"
        detail={`Han caído ${sync.b} jugadores. Quien sigue en pie, avanza.`}
        tone="danger"
      />
    );
  }

  return sync.tag === "final" ? (
    <Objective title="Última plataforma" detail={fallen} tone="danger" />
  ) : (
    <Objective
      title={`El anillo exterior cae en ${Math.ceil(sync.a)} s`}
      detail={`${fallen} · Espacio para saltar`}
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
        detail={`${sync.n} ${sync.n === 1 ? "ha cruzado" : "han cruzado"} · Junto a tu pareja corres más`}
        tone={sync.tag === "red" ? "danger" : undefined}
      />
    </div>
  );
}

function SuitMemory({ sync }: Props): React.JSX.Element {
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
        detail={`Ronda ${sync.n}/${sync.c} · ${sync.tag === "show" || sync.tag === "seek" ? `${Math.ceil(sync.a)} s` : ""}`}
        tone={sync.tag === "drop" ? "danger" : undefined}
      />
    </div>
  );
}

function ClockSweep({ sync }: Props): React.JSX.Element {
  return (
    <Objective
      title={sync.c > 0 ? "¡Dos agujas!" : "Salta la aguja"}
      detail="Espacio para saltar · Si caes herido, tu pareja puede reanimarte acercándose"
      tone={sync.c > 0 ? "danger" : undefined}
    />
  );
}

function Throne({ sync, snapshot, me }: Props): React.JSX.Element {
  const holder = sync.n - 1;
  const points = [...sync.tiles];
  const ranking = [
    ...new Set(
      [...snapshot.players.values()]
        .filter((player) => player.alive && player.team >= 0)
        .map((player) => player.team),
    ),
  ]
    .map((team) => ({ team, points: points[team] ?? 0 }))
    .sort((a, b) => b.points - a.points);
  const cut = Math.floor(ranking.length / 2);
  const max = Math.max(1, ...ranking.map((entry) => entry.points));
  const mine = ranking.findIndex((entry) => entry.team === me?.team);
  const shown = ranking.slice(0, 8);

  if (mine >= 8) {
    shown[7] = ranking[mine] ?? shown[7]!;
  }

  const label =
    sync.cue === "moving"
      ? `¡El círculo se mueve en ${Math.ceil(sync.a)} s!`
      : sync.tag === "held"
        ? `Círculo: ${teamName(holder)} (+2/s)`
        : sync.tag === "contested"
          ? "Círculo compartido (+1/s cada pareja)"
          : "Círculo vacío";
  const stage = `Fase ${sync.c + 1}/3`;
  const detail =
    sync.c < 2
      ? `${stage} · Se mueve en ${Math.ceil(sync.a)} s · E para empujar · La mitad inferior muere`
      : `${stage} · Final en ${Math.ceil(sync.a)} s · La mitad inferior muere`;

  return (
    <div className={styles.throne}>
      <Objective
        title={label}
        detail={detail}
        tone={sync.cue === "moving" ? "danger" : undefined}
      />
      <ol className={styles.ranking} data-testid="throne-score">
        {shown.map((entry) => {
          const rank = ranking.indexOf(entry);

          return (
            <li
              key={entry.team}
              className={`${rank >= ranking.length - cut ? styles.danger : ""} ${entry.team === me?.team ? styles.mineRow : ""}`}
              style={{ "--team": teamColor(entry.team) } as React.CSSProperties}
            >
              <span>
                {rank + 1}. {teamName(entry.team)}
              </span>
              <i style={{ transform: `scaleX(${entry.points / max})` }} />
              <strong>{entry.points}</strong>
            </li>
          );
        })}
      </ol>
    </div>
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
  return (
    <div className={styles.stack}>
      <BlackCardObjective {...props} />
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
