import {
  CLUE_BY_ID,
  deathCauseLabel,
  GAME_EVENT_BY_ID,
  GAME_INFO,
  HOW_TO_PLAY,
  INTRO_CARDS_SECONDS,
  INTRO_FADE_SECONDS,
  isGameId,
  isMansionTourPhase,
  MATCH_PHASES,
  MAX_ROUNDS,
  PHASE_LABELS,
  teamColor,
  teamName,
  type FxEvent,
  type MansionDetail,
  type MatchStateView,
  type PlayerView,
} from "@island-cases/shared";
import { useEffect, useMemo, useRef, useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { selectPartner, useGame, useLocalPlayer } from "../game/store";
import { formatClock, useHeldKey, useTimer } from "./hooks";
import { HowToCards } from "./HowToCards";
import styles from "./Hud.module.css";

function aliveTeams(snapshot: MatchStateView): number {
  const teams = new Set<number>();

  for (const player of snapshot.players.values()) {
    if (player.alive && player.team >= 0) {
      teams.add(player.team);
    }
  }

  return teams.size;
}

export function TopBar(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const status = useGame((state) => state.status);
  const { timer, duration } = useTimer();

  if (!snapshot) {
    return null;
  }

  const phase = snapshot.phase;
  const inMatch = phase !== MATCH_PHASES.LOBBY;
  const showTimer = phase !== MATCH_PHASES.LOBBY && timer > 0;
  const progress = duration > 0 ? Math.max(0, Math.min(1, timer / duration)) : 0;
  const urgent = showTimer && timer <= 10 && phase === MATCH_PHASES.ROOM_PLAY;
  const game = isGameId(snapshot.gameId) ? GAME_INFO[snapshot.gameId] : null;

  return (
    <header className={styles.topbar} data-testid="match-phase" data-phase={phase}>
      <div className={styles.brand}>
        <span className={styles.brandMark}>♠</span>
        <div>
          <strong>Island Cases</strong>
          <span>{PHASE_LABELS[phase] ?? phase}</span>
        </div>
      </div>

      {inMatch && (
        <div className={styles.center}>
          {snapshot.round > 0 && (
            <div className={styles.chip}>
              <span>Ronda</span>
              <strong>
                {snapshot.round > MAX_ROUNDS
                  ? `Extra ${snapshot.round - MAX_ROUNDS}`
                  : `${snapshot.round}/${MAX_ROUNDS}`}
              </strong>
            </div>
          )}
          {showTimer && (
            <div
              className={`${styles.timer} ${urgent ? styles.urgent : ""}`}
              data-testid="phase-timer"
            >
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="17" className={styles.timerTrack} />
                <circle
                  cx="20"
                  cy="20"
                  r="17"
                  className={styles.timerFill}
                  style={{ strokeDashoffset: `${(1 - progress) * 106.8}` }}
                />
              </svg>
              <strong>{formatClock(timer)}</strong>
            </div>
          )}
          <div className={styles.chip}>
            <span>Parejas vivas</span>
            <strong>{aliveTeams(snapshot)}</strong>
          </div>
          {game && phase !== MATCH_PHASES.VOTE && phase !== MATCH_PHASES.FINAL && (
            <div className={styles.chip} style={{ "--accent": game.accent } as React.CSSProperties}>
              <span>Sala</span>
              <strong className={styles.accentText}>{game.title}</strong>
            </div>
          )}
        </div>
      )}

      <div className={styles.right}>
        <span className={`${styles.status} ${styles[status] ?? ""}`} title={status} />
      </div>
    </header>
  );
}

export function PartnerCard(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const sessionId = useGame((state) => state.sessionId);
  const me = snapshot?.players.get(sessionId);
  const partner = selectPartner(snapshot, sessionId);

  if (!snapshot || !me || me.team < 0) {
    return null;
  }

  const color = teamColor(me.team);
  const [, mate] = partner ?? [];
  const distance = mate ? Math.hypot(mate.x - me.x, mate.z - me.z) : 0;
  const mateState = !mate
    ? "Sin pareja"
    : !mate.alive
      ? "Eliminado"
      : mate.downed
        ? "¡Herido! Ve a reanimarle"
        : mate.safe
          ? "A salvo"
          : mate.arena === me.arena
            ? `${distance.toFixed(0)} m`
            : "En otra sala";

  return (
    <aside
      className={styles.partner}
      style={{ "--team": color } as React.CSSProperties}
      data-testid="partner-card"
    >
      <p className={styles.partnerTeam}>Pareja {teamName(me.team)}</p>
      <div className={styles.partnerRow}>
        <span
          className={`${styles.pip} ${me.alive ? "" : styles.pipDead} ${me.downed ? styles.pipDown : ""}`}
        />
        <strong>{me.name}</strong>
        <em>Tú</em>
      </div>
      <div className={styles.partnerRow}>
        <span
          className={`${styles.pip} ${mate?.alive ? "" : styles.pipDead} ${mate?.downed ? styles.pipDown : ""}`}
        />
        <strong>{mate?.name ?? "—"}</strong>
        <em className={mate?.downed ? styles.warn : ""}>{mateState}</em>
      </div>
      <p className={styles.score}>
        <span>Puntos</span>
        <strong>{me.score + (mate?.score ?? 0)}</strong>
      </p>
    </aside>
  );
}

const FEED_TEXT: Partial<Record<FxEvent["kind"], string>> = {
  eliminated: "eliminado",
  downed: "herido",
  revived: "reanimado",
  finish: "ha cruzado",
  spared: "sobrevive por los pelos",
};

export function KillFeed(): React.JSX.Element {
  const feed = useGame((state) => state.feed);
  const snapshot = useGame((state) => state.snapshot);
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(performance.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const visible = feed.filter((item) => now - item.at < 6000 && FEED_TEXT[item.event.kind]);

  return (
    <ol className={styles.feed} data-testid="kill-feed">
      {visible.map(({ key, event }) => {
        const player = snapshot?.players.get(event.id);
        const name = player?.name ?? "Alguien";
        const color = teamColor(player?.team ?? -1);
        const by = event.by ? snapshot?.players.get(event.by)?.name : null;
        return (
          <li key={key} className={`${styles.feedItem} ${styles[`feed-${event.kind}`] ?? ""}`}>
            <span className={styles.feedName} style={{ color }}>
              {name}
            </span>
            <span>{FEED_TEXT[event.kind]}</span>
            {event.kind === "eliminated" && event.cause && <em>{deathCauseLabel(event.cause)}</em>}
            {event.kind === "revived" && by && <em>por {by}</em>}
          </li>
        );
      })}
    </ol>
  );
}

export function InteractionPrompt(): React.JSX.Element | null {
  const focus = useGame((state) => state.focus);
  const hubPanel = useGame((state) => state.hubPanel);
  const me = useLocalPlayer();

  if (!focus || hubPanel || me?.alive === false) {
    return null;
  }

  const label =
    focus.kind === "hub"
      ? focus.interactable.prompt
      : focus.kind === "door"
        ? `Abrir puerta: ${focus.door.label}`
        : focus.kind === "clue"
          ? `Examinar: ${focus.clue.title}`
          : focus.kind === "detail"
            ? `Detalle: ${focus.detail.title}`
            : focus.label;
  const testId =
    focus.kind === "hub"
      ? "hub-prompt"
      : focus.kind === "door"
        ? "door-prompt"
        : focus.kind === "clue"
          ? "clue-prompt"
          : focus.kind === "detail"
            ? "detail-prompt"
            : "action-prompt";

  return (
    <div className={styles.prompt} data-testid={testId}>
      <kbd>E</kbd>
      <span>{label}</span>
    </div>
  );
}

export function ClueToast(): React.JSX.Element | null {
  const lastEventId = useGame((state) => state.snapshot?.eventLog.at(-1));
  const [visible, setVisible] = useState<{ id: string; tour: boolean } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }

    if (!lastEventId) {
      return;
    }

    setVisible({ id: lastEventId, tour: isMansionTourPhase(useGame.getState().snapshot?.phase) });
    const timer = setTimeout(() => setVisible(null), 6000);
    return () => clearTimeout(timer);
  }, [lastEventId]);

  const event = visible ? GAME_EVENT_BY_ID.get(visible.id) : undefined;
  const clue = event ? CLUE_BY_ID.get(event.triggerClueId) : undefined;
  const tour = visible?.tour === true && clue !== undefined;

  if (!event) {
    return null;
  }

  return (
    <section
      className={styles.toast}
      data-testid="event-log"
      data-event={event.id}
      aria-live="polite"
    >
      <p className={styles.toastEyebrow}>{tour ? "Detalle de la mansión" : "Pista registrada"}</p>
      <strong>{tour && clue ? clue.title : event.title}</strong>
      <span>{tour && clue ? clue.detail : event.detail}</span>
    </section>
  );
}

export function DetailToast(): React.JSX.Element | null {
  const detail = useGame((state) => state.detail);
  const [visible, setVisible] = useState<MansionDetail | null>(null);

  useEffect(() => {
    if (!detail) {
      return;
    }

    setVisible(detail);
    const timer = setTimeout(() => setVisible(null), 6000);
    return () => clearTimeout(timer);
  }, [detail]);

  if (!visible) {
    return null;
  }

  return (
    <section className={styles.toast} data-testid="detail-toast" aria-live="polite">
      <p className={styles.toastEyebrow}>Detalle de la mansión</p>
      <strong>{visible.title}</strong>
      <span>{visible.detail}</span>
    </section>
  );
}

export function HubPanel({ onClose }: { onClose: () => void }): React.JSX.Element | null {
  const panel = useGame((state) => state.hubPanel);

  if (!panel) {
    return null;
  }

  return (
    <section
      className={styles.hubPanel}
      data-testid="hub-panel"
      data-interactable={panel.id}
      aria-label={panel.title}
    >
      <header className={styles.hubHeader}>
        <div>
          <p className={styles.toastEyebrow}>
            {panel.kind === "directory" ? "Punto de información" : "Registro de campo"}
          </p>
          <h2>{panel.title}</h2>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar panel">
          ×
        </button>
      </header>
      <p className={styles.hubSummary}>
        Pistas {panel.cluesFound}/{panel.cluesTotal} · Eventos {panel.events}
      </p>
      <ul className={styles.hubList}>
        {panel.destinations.map((destination) => (
          <li key={destination.zoneId}>
            <strong>{destination.label}</strong>
            <span>{destination.hint}</span>
          </li>
        ))}
      </ul>
      <p className={styles.hubHint}>
        <kbd>Esc</kbd> para cerrar
      </p>
    </section>
  );
}

export function IntroObjective(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);
  const me = useLocalPlayer();

  if (phase !== MATCH_PHASES.INTRO || !me?.alive) {
    return null;
  }

  if (duration - timer < INTRO_CARDS_SECONDS) {
    return (
      <section className={styles.howTo} data-testid="intro-objective">
        <p className={styles.toastEyebrow}>Cómo se juega</p>
        <HowToCards cards={HOW_TO_PLAY} accent="#D4AF37" />
      </section>
    );
  }

  return (
    <div className={styles.objective} data-testid="intro-objective">
      <p className={styles.toastEyebrow}>Objetivo</p>
      <strong>Ve hacia la mansión</strong>
      <span>El Anfitrión te espera dentro · {Math.ceil(timer)} s</span>
    </div>
  );
}

export function IntroFade(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);
  let opacity = 0;

  if (phase === MATCH_PHASES.INTRO) {
    opacity = 1 - timer / INTRO_FADE_SECONDS;
  } else if (phase === MATCH_PHASES.BRIEFING) {
    opacity = 1 - (duration - timer) / INTRO_FADE_SECONDS;
  }

  opacity = Math.max(0, Math.min(1, opacity));

  if (opacity <= 0) {
    return null;
  }

  return <div className={styles.fade} style={{ opacity }} aria-hidden="true" />;
}

export function Scoreboard(): React.JSX.Element | null {
  const held = useHeldKey("Tab");
  const snapshot = useGame((state) => state.snapshot);
  const sessionId = useGame((state) => state.sessionId);

  const teams = useMemo(() => {
    if (!snapshot) {
      return [];
    }

    const map = new Map<number, Array<[string, PlayerView]>>();

    for (const entry of snapshot.players) {
      if (entry[1].team < 0) {
        continue;
      }

      const list = map.get(entry[1].team) ?? [];
      list.push(entry);
      map.set(entry[1].team, list);
    }

    return [...map.entries()]
      .map(([team, members]) => ({
        team,
        members,
        alive: members.filter(([, player]) => player.alive).length,
        score: members.reduce((sum, [, player]) => sum + player.score, 0),
      }))
      .sort((a, b) => b.alive - a.alive || b.score - a.score);
  }, [snapshot]);

  if (!held || !snapshot) {
    return null;
  }

  return (
    <section className={styles.scoreboard} data-testid="scoreboard">
      <header>
        <p className={styles.toastEyebrow}>Marcador</p>
        <h2>{teams.filter((team) => team.alive > 0).length} parejas en pie</h2>
      </header>
      <table>
        <tbody>
          {teams.map(({ team, members, alive, score }) => (
            <tr
              key={team}
              className={alive === 0 ? styles.out : ""}
              style={{ "--team": teamColor(team) } as React.CSSProperties}
            >
              <td className={styles.sbTeam}>{teamName(team)}</td>
              <td>
                {members.map(([id, player]) => (
                  <span
                    key={id}
                    className={`${styles.sbMember} ${id === sessionId ? styles.sbSelf : ""} ${player.alive ? "" : styles.sbDead}`}
                  >
                    {player.name}
                    {player.bot ? " · IA" : ""}
                  </span>
                ))}
              </td>
              <td className={styles.sbScore}>{score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function DeathScreen({ hidden }: { hidden: boolean }): React.JSX.Element | null {
  const me = useLocalPlayer();
  const phase = useGame((state) => state.snapshot?.phase);
  const spectating = useGame((state) => state.spectating);
  const target = useGame((state) => state.snapshot?.players.get(state.spectating.targetId));
  const [showCard, setShowCard] = useState(false);
  const alive = me?.alive;
  const wasAlive = useRef(true);

  useEffect(() => {
    if (alive === false && wasAlive.current) {
      setShowCard(true);
      sfx.stinger();
      const timer = setTimeout(() => setShowCard(false), 3800);
      wasAlive.current = false;
      return () => clearTimeout(timer);
    }

    if (alive) {
      wasAlive.current = true;
      setShowCard(false);
    }

    return undefined;
  }, [alive]);

  if (hidden || !me || me.alive || phase === MATCH_PHASES.LOBBY || phase === MATCH_PHASES.FINAL) {
    return null;
  }

  return (
    <>
      {showCard && (
        <div className={styles.death} data-testid="death-overlay">
          <div className={styles.deathCard}>
            <p className={styles.deathEyebrow}>Fin del juego para ti</p>
            <h2 className={styles.deathTitle}>Eliminado</h2>
            <p className={styles.deathCause}>{deathCauseLabel(me.deathCause)}</p>
          </div>
        </div>
      )}
      <div
        className={styles.spectator}
        data-testid="spectator-banner"
        data-alive={me.alive}
        data-target={me.spectatorTarget}
      >
        <span className={styles.liveDot} />
        <span className={styles.spectatorLabel}>Espectador</span>
        <strong>
          {spectating.free
            ? "Cámara libre"
            : target
              ? `Siguiendo a ${target.name}${target.slot > 0 ? ` · Nº ${target.slot}` : ""}`
              : "Sin objetivo"}
        </strong>
        <span className={styles.spectatorKeys}>
          <kbd>Q</kbd>
          <kbd>E</kbd> cambiar · <kbd>F</kbd>{" "}
          {spectating.free ? "volver a jugador" : "cámara libre"}
        </span>
        {spectating.free && (
          <button
            type="button"
            className={styles.spectatorBack}
            data-testid="spectator-back"
            onClick={() => useGame.getState().set({ spectating: { ...spectating, free: false } })}
          >
            Volver a jugador
          </button>
        )}
      </div>
    </>
  );
}

export function ScreenFlash(): React.JSX.Element {
  const feed = useGame((state) => state.feed);
  const sessionId = useGame((state) => state.sessionId);
  const [flash, setFlash] = useState<{ key: number; tone: string } | null>(null);
  const last = useRef(0);

  useEffect(() => {
    const latest = feed.at(-1);

    if (!latest || latest.key === last.current) {
      return;
    }

    last.current = latest.key;
    const mine = latest.event.id === sessionId;
    const tone =
      latest.event.kind === "eliminated"
        ? mine
          ? "blood"
          : "soft"
        : latest.event.kind === "shot" && mine
          ? "white"
          : latest.event.kind === "revived" && mine
            ? "emerald"
            : latest.event.kind === "downed" && mine
              ? "ember"
              : null;

    if (tone) {
      setFlash({ key: latest.key, tone });
    }
  }, [feed, sessionId]);

  return (
    <div
      key={flash?.key ?? 0}
      className={`${styles.flash} ${flash ? styles[`flash-${flash.tone}`] : ""}`}
    />
  );
}
