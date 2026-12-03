import { MIN_MATCH_PLAYERS } from "@island-cases/shared";
import { useEffect } from "react";

import type { FlowSnapshot } from "../net/NetworkClient";
import styles from "./MatchOverlay.module.css";

export interface MatchOverlayProps {
  flow: FlowSnapshot;
  playerCount: number;
  resultUrl: string | null;
  myVote: string | null;
  onStart: () => void;
  onVote: (gameId: string) => void;
  onPress: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  LOBBY: "Sala de espera",
  BRIEFING: "Informe del caso",
  VOTE: "Votación",
  ROOM_COUNTDOWN: "Preparados",
  ROOM_PLAY: "¡Prueba en curso!",
  ROOM_RESULT: "Resultado",
  ELIMINATION: "Eliminación",
  FINAL: "Final",
  ENDED: "Partida terminada",
};

const GAME_LABELS: Record<string, string> = {
  "ledger-dash": "Carrera del libro mayor",
  "lamp-relay": "Relevo de lámparas",
  "key-sprint": "Sprint de llaves",
  "bell-rush": "Toque de campanas",
};

const TEAM_LABELS = ["Equipo A", "Equipo B"];

function gameLabel(gameId: string): string {
  return GAME_LABELS[gameId] ?? gameId;
}

function teamLabel(team: number): string {
  return TEAM_LABELS[team] ?? "Descansas esta ronda";
}

export function MatchOverlay({
  flow,
  playerCount,
  resultUrl,
  myVote,
  onStart,
  onVote,
  onPress,
}: MatchOverlayProps): React.JSX.Element {
  const alive = flow.myStatus === "alive";
  const playing = flow.phase === "ROOM_PLAY" && alive && flow.myTeam >= 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.target instanceof HTMLInputElement || event.repeat) {
        return;
      }

      if (flow.phase === "VOTE" && alive) {
        const index = Number(event.key) - 1;
        const option = flow.voteOptions[index];

        if (option) {
          event.preventDefault();
          onVote(option);
        }
      }

      if (playing && event.code === "Space") {
        event.preventDefault();
        onPress();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alive, flow.phase, flow.voteOptions, onPress, onVote, playing]);

  const ended = flow.phase === "FINAL" || flow.phase === "ENDED";

  return (
    <div className={styles.layer}>
      <section
        className={styles.banner}
        role="status"
        aria-live="polite"
        data-testid="phase-banner"
      >
        <span className={styles.phase}>{PHASE_LABELS[flow.phase] ?? flow.phase}</span>
        {flow.round > 0 && !ended && <span className={styles.meta}>Ronda {flow.round}</span>}
        {flow.secondsLeft > 0 && (
          <span className={styles.timer} aria-label={`${flow.secondsLeft} segundos`}>
            {flow.secondsLeft}s
          </span>
        )}
        {alive && flow.myTeam >= 0 && !ended && (
          <span className={flow.myTeam === 0 ? styles.teamA : styles.teamB}>
            {teamLabel(flow.myTeam)}
          </span>
        )}
      </section>

      {!alive && !ended && (
        <p className={styles.spectator} data-testid="spectator-label">
          ESPECTADOR · {flow.myStatus === "eliminated" ? "has sido eliminado" : "esperando"} ·{" "}
          {flow.aliveCount} en juego
        </p>
      )}

      {flow.phase === "LOBBY" && alive && (
        <div className={styles.card}>
          <p>
            {playerCount < MIN_MATCH_PLAYERS
              ? `Se necesitan al menos ${MIN_MATCH_PLAYERS} investigadores.`
              : `${playerCount} investigadores listos.`}
          </p>
          <button
            type="button"
            className={styles.primary}
            onClick={onStart}
            disabled={playerCount < MIN_MATCH_PLAYERS}
          >
            Empezar partida
          </button>
        </div>
      )}

      {flow.phase === "BRIEFING" && (
        <div className={styles.card}>
          <p>
            Cada ronda se forman dos equipos al azar. El equipo perdedor queda eliminado. Solo un
            investigador saldrá de la isla.
          </p>
        </div>
      )}

      {flow.phase === "VOTE" && (
        <div className={styles.card}>
          <p>{alive ? "Elige la prueba (teclas 1-3):" : "Los investigadores están votando."}</p>
          <div className={styles.options} role="group" aria-label="Opciones de votación">
            {flow.voteOptions.map((option, index) => (
              <button
                key={option}
                type="button"
                className={styles.option}
                aria-pressed={myVote === option}
                disabled={!alive}
                onClick={() => onVote(option)}
              >
                <kbd>{index + 1}</kbd>
                <span>{gameLabel(option)}</span>
                <strong>{flow.voteCounts[index] ?? 0}</strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {flow.phase === "ROOM_COUNTDOWN" && (
        <div className={styles.card}>
          <p>{gameLabel(flow.gameId)}</p>
          <p className={styles.big}>{flow.secondsLeft}</p>
        </div>
      )}

      {flow.phase === "ROOM_PLAY" && (
        <div className={styles.card}>
          <p>{gameLabel(flow.gameId)}</p>
          <div className={styles.scores}>
            <span className={styles.teamA}>A · {flow.scoreA}</span>
            <span className={styles.teamB}>B · {flow.scoreB}</span>
          </div>
          {playing && (
            <button type="button" className={styles.primary} onClick={onPress}>
              Pulsa <kbd>ESPACIO</kbd>
            </button>
          )}
        </div>
      )}

      {flow.phase === "ROOM_RESULT" && (
        <div className={styles.card}>
          <p className={styles.big}>Gana el {teamLabel(flow.winnerTeam)}</p>
          <p>
            {flow.scoreA} – {flow.scoreB}
          </p>
        </div>
      )}

      {flow.phase === "ELIMINATION" && (
        <div className={styles.card}>
          <p className={styles.big}>{alive ? "Sigues en juego" : "Eliminado"}</p>
          <p>Quedan {flow.aliveCount} investigadores.</p>
        </div>
      )}

      {ended && (
        <div
          className={styles.winner}
          role="dialog"
          aria-label="Ganador"
          data-testid="winner-screen"
        >
          <p className={styles.phase}>Último investigador en pie</p>
          <h2 className={styles.winnerName}>{flow.winnerName || "Nadie"}</h2>
          {resultUrl && flow.phase === "ENDED" && (
            <a className={styles.link} href={resultUrl} target="_blank" rel="noreferrer">
              Ver informe de la partida
            </a>
          )}
        </div>
      )}
    </div>
  );
}
