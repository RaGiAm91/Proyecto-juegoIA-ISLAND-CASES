import {
  deathCauseLabel,
  GAME_INFO,
  MATCH_PHASES,
  teamColor,
  teamName,
} from "@island-cases/shared";
import { useEffect, useRef } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import { formatClock } from "./hooks";
import styles from "./ResultsScreen.module.css";

function slotLabel(slot: number): string {
  return slot > 0 ? `Nº ${slot} · ` : "";
}

export function ResultsScreen({ onLeave }: { onLeave: () => void }): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const results = useGame((state) => state.results);
  const sessionId = useGame((state) => state.sessionId);
  const hostId = useGame((state) => state.snapshot?.hostId);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const network = useGame((state) => state.network);
  const played = useRef<string | null>(null);
  const active = phase === MATCH_PHASES.FINAL && results !== null;
  const myTeam = results?.teams.find((team) =>
    team.members.some((member) => member.id === sessionId),
  );
  const won = Boolean(myTeam && results && myTeam.team === results.winnerTeam);

  useEffect(() => {
    if (active && results && played.current !== results.matchId) {
      played.current = results.matchId;

      if (won) {
        sfx.victory();
      } else {
        sfx.defeat();
      }
    }
  }, [active, results, won]);

  if (!active || !results) {
    return null;
  }

  const winner = results.teams.find((team) => team.team === results.winnerTeam) ?? results.teams[0];
  const color = teamColor(winner?.team ?? -1);

  return (
    <section
      className={styles.screen}
      data-testid="results-screen"
      style={{ "--winner": color } as React.CSSProperties}
    >
      <div className={styles.rays} aria-hidden="true" />
      <header className={styles.hero}>
        <p className={styles.eyebrow}>
          Fin de la noche · {formatClock(results.durationSeconds)} de partida
        </p>
        <h1 className={styles.title}>
          {won ? "Habéis ganado" : myTeam ? "Fin del juego" : "La isla tiene dueño"}
        </h1>
        {winner && (
          <p className={styles.winner} data-testid="winner-team" data-team={winner.team}>
            <span>Pareja ganadora</span>
            <strong>{teamName(winner.team)}</strong>
            <em>
              {winner.members
                .map(
                  (member) => `${slotLabel(member.slot)}${member.name}${member.bot ? " (IA)" : ""}`,
                )
                .join(" & ")}
            </em>
          </p>
        )}
      </header>

      <div className={styles.columns}>
        <div className={styles.panel}>
          <h2>Clasificación</h2>
          <ol className={styles.ranking}>
            {results.teams.map((team) => (
              <li
                key={team.team}
                className={`${team.members.some((member) => member.id === sessionId) ? styles.mine : ""}`}
                style={{ "--team": teamColor(team.team) } as React.CSSProperties}
              >
                <span className={styles.place}>{team.placement}</span>
                <div className={styles.teamCell}>
                  <strong>{teamName(team.team)}</strong>
                  <span>
                    {team.members.map((member) => (
                      <i
                        key={member.id}
                        className={member.alive ? "" : styles.dead}
                        title={member.alive ? "Vivo" : deathCauseLabel(member.deathCause)}
                      >
                        {slotLabel(member.slot)}
                        {member.name}
                      </i>
                    ))}
                  </span>
                </div>
                <span className={styles.points}>{team.score}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className={styles.side}>
          <div className={styles.panel}>
            <h2>Momentos</h2>
            <ul className={styles.highlights}>
              {results.highlights.map((highlight) => (
                <li key={highlight.label}>
                  <span>{highlight.label}</span>
                  <strong>{highlight.name}</strong>
                  <em>{highlight.value}</em>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.panel}>
            <h2>Salas jugadas</h2>
            <ol className={styles.rounds}>
              {results.rounds.map((round) => {
                const info = GAME_INFO[round.gameId];
                return (
                  <li key={round.round} style={{ "--accent": info.accent } as React.CSSProperties}>
                    <span>{info.rank}</span>
                    <strong>{info.title}</strong>
                    <em>
                      {round.eliminated.length} {round.eliminated.length === 1 ? "caído" : "caídos"}
                    </em>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>

      <footer className={styles.actions}>
        {hostId === sessionId ? (
          <button
            type="button"
            className={styles.primary}
            data-testid="play-again"
            onClick={() => {
              sfx.click();
              network?.sendAgain();
            }}
          >
            Jugar otra vez
          </button>
        ) : (
          <span className={styles.wait}>
            Esperando al anfitrión · la sala vuelve sola en {Math.ceil(timer)} s
          </span>
        )}
        <button type="button" className={styles.secondary} onClick={onLeave}>
          Salir
        </button>
      </footer>
    </section>
  );
}
