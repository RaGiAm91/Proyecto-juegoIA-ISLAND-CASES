import { GAME_INFO, isGameId, MATCH_PHASES, MAX_ROUNDS, type GameId } from "@island-cases/shared";
import { useEffect, useState } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame, useLocalPlayer } from "../game/store";
import { GameCard } from "./GameCard";
import { formatClock, useCountdownBeeps } from "./hooks";
import styles from "./Screens.module.css";

export function VoteScreen(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const network = useGame((state) => state.network);
  const me = useLocalPlayer();
  const [myVote, setMyVote] = useState<{ round: number; id: GameId } | null>(null);
  const [focused, setFocused] = useState<GameId | null>(null);
  const active = snapshot?.phase === MATCH_PHASES.VOTE;
  const round = snapshot?.round ?? 0;
  const options = (snapshot?.voteOptions ?? []).filter(isGameId);
  const canVote = active && me?.alive === true;
  const currentVote = myVote?.round === round ? myVote.id : null;

  useCountdownBeeps(active, snapshot?.timer ?? 0);

  useEffect(() => {
    if (active) {
      sfx.reveal();
    }
  }, [active]);

  useEffect(() => {
    if (!canVote) {
      return;
    }

    const onKey = (event: KeyboardEvent): void => {
      const option = options[Number(event.key) - 1];

      if (option && !event.repeat) {
        event.preventDefault();
        pick(option);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!active || !snapshot) {
    return null;
  }

  function pick(id: GameId): void {
    sfx.vote();
    setMyVote({ round, id });
    network?.sendVote(id);
  }

  const counts = snapshot.voteCounts;
  const total = counts.reduce((sum, value) => sum + value, 0);
  const top = Math.max(0, ...counts);
  const detailId = focused ?? currentVote ?? options[0] ?? null;

  return (
    <section className={styles.vote} data-testid="vote-screen">
      <header className={styles.voteHeader}>
        <p className={styles.eyebrow}>
          Ronda {Math.min(MAX_ROUNDS, round + 1)} de {MAX_ROUNDS} ·{" "}
          {snapshot.playedGames.length === 0
            ? "Primera votación"
            : `${snapshot.playedGames.length} salas ya jugadas`}
        </p>
        <h2 className={styles.voteTitle}>Elegid la siguiente sala</h2>
        <div className={styles.voteTimer}>
          <span>{formatClock(snapshot.timer)}</span>
          <i
            style={{
              transform: `scaleX(${snapshot.phaseDuration > 0 ? snapshot.timer / snapshot.phaseDuration : 0})`,
            }}
          />
        </div>
      </header>

      <div className={styles.cards}>
        {options.map((id, index) => {
          const votes = counts[index] ?? 0;
          return (
            <GameCard
              key={id}
              id={id}
              index={index}
              votes={votes}
              totalVotes={total}
              selected={currentVote === id}
              leading={top > 0 && votes === top}
              disabled={!canVote}
              onPick={canVote ? () => pick(id) : undefined}
              onHover={() => {
                setFocused(id);
                sfx.hover();
              }}
            />
          );
        })}
      </div>

      {detailId && (
        <aside
          className={styles.detail}
          key={detailId}
          style={{ "--accent": GAME_INFO[detailId].accent } as React.CSSProperties}
        >
          <strong>{GAME_INFO[detailId].title}</strong>
          <span>{GAME_INFO[detailId].description}</span>
          <em>{GAME_INFO[detailId].teamRule}</em>
        </aside>
      )}

      <p className={styles.voteFooter}>
        {canVote
          ? currentVote
            ? "Voto registrado. Puedes cambiarlo hasta que acabe el tiempo."
            : "Pulsa una carta o las teclas 1–" + options.length + ". Empate: decide la isla."
          : "Los eliminados no votan. Mira cómo deciden los demás."}
      </p>
    </section>
  );
}
