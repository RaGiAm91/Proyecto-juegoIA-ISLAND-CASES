import {
  GAME_INFO,
  isGameId,
  MATCH_PHASES,
  MAX_ROUNDS,
  teamColor,
  teamName,
  type PlayerView,
} from "@island-cases/shared";
import { useEffect, useMemo, useRef } from "react";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import { HowToCards } from "./HowToCards";
import { useCountdownBeeps } from "./hooks";
import styles from "./Screens.module.css";

export function RoomIntro(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const gameId = useGame((state) => state.snapshot?.gameId ?? "");
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const round = useGame((state) => state.snapshot?.round ?? 0);
  const active = phase === MATCH_PHASES.ROOM_INTRO;
  const wasActive = useRef(false);

  useCountdownBeeps(active, timer, 3);

  useEffect(() => {
    if (active) {
      sfx.whoosh(0.7, 0.1);
    } else if (wasActive.current && phase === MATCH_PHASES.ROOM_PLAY) {
      sfx.go();
    }

    wasActive.current = active;
  }, [active, phase]);

  if (!active || !isGameId(gameId)) {
    return null;
  }

  const count = Math.ceil(timer);
  const info = GAME_INFO[gameId];

  return (
    <section className={styles.intro} data-testid="room-intro" data-game={gameId}>
      <p className={styles.eyebrow}>
        Ronda {round} de {MAX_ROUNDS} · {info.room}
      </p>
      <h2 className={styles.introTitle} style={{ color: info.accent }}>
        {info.title}
      </h2>
      <HowToCards cards={info.howTo} accent={info.accent} testId="room-howto" />
      {count <= 3 && count > 0 && (
        <div key={count} className={styles.count}>
          {count}
        </div>
      )}
    </section>
  );
}

export function GoBanner(): React.JSX.Element | null {
  const phase = useGame((state) => state.snapshot?.phase);
  const timer = useGame((state) => state.snapshot?.timer ?? 0);
  const duration = useGame((state) => state.snapshot?.phaseDuration ?? 0);

  if (phase !== MATCH_PHASES.ROOM_PLAY || duration - timer > 1.4) {
    return null;
  }

  return <div className={styles.go}>¡Ya!</div>;
}

export function RoundResult(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const sessionId = useGame((state) => state.sessionId);
  const active = snapshot?.phase === MATCH_PHASES.ROOM_RESULT;
  const startAlive = useRef<Set<string>>(new Set());
  const phase = snapshot?.phase;

  useEffect(() => {
    if (phase === MATCH_PHASES.ROOM_INTRO && snapshot) {
      startAlive.current = new Set(
        [...snapshot.players].filter(([, player]) => player.alive).map(([id]) => id),
      );
    }
  }, [phase, snapshot]);

  const teams = useMemo(() => {
    if (!snapshot || !active) {
      return [];
    }

    const map = new Map<number, Array<[string, PlayerView]>>();

    for (const entry of snapshot.players) {
      if (
        entry[1].team >= 0 &&
        (startAlive.current.size === 0 || startAlive.current.has(entry[0]) || entry[1].alive)
      ) {
        const list = map.get(entry[1].team) ?? [];
        list.push(entry);
        map.set(entry[1].team, list);
      }
    }

    return [...map.entries()]
      .map(([team, members]) => ({
        team,
        members,
        alive: members.some(([, player]) => player.alive),
      }))
      .filter((team) =>
        team.members.some(([id, player]) => player.alive || startAlive.current.has(id)),
      )
      .sort((a, b) => Number(b.alive) - Number(a.alive) || a.team - b.team);
  }, [snapshot, active]);

  const me = snapshot?.players.get(sessionId);
  const survived = me?.alive ?? false;
  const wasIn = startAlive.current.has(sessionId);

  useEffect(() => {
    if (active && wasIn) {
      if (survived) {
        sfx.finish();
      }
    }
  }, [active, survived, wasIn]);

  if (!active || !snapshot || !isGameId(snapshot.gameId)) {
    return null;
  }

  const info = GAME_INFO[snapshot.gameId];
  const fallen = [...snapshot.players].filter(
    ([id, player]) => startAlive.current.has(id) && !player.alive,
  );

  return (
    <section
      className={styles.result}
      data-testid="round-result"
      style={{ "--accent": info.accent } as React.CSSProperties}
    >
      <p className={styles.eyebrow}>{info.title} · Resultado</p>
      <h2 className={`${styles.resultTitle} ${wasIn ? (survived ? styles.win : styles.lose) : ""}`}>
        {wasIn ? (survived ? "Sobrevives" : "Has caído") : "Sala cerrada"}
      </h2>
      <p className={styles.resultSub}>
        {fallen.length === 0
          ? "Nadie ha muerto en esta sala."
          : `${fallen.length} ${fallen.length === 1 ? "jugador ha" : "jugadores han"} caído.`}
      </p>
      <div className={styles.resultTeams}>
        {teams.map(({ team, members, alive }) => (
          <div
            key={team}
            className={`${styles.resultTeam} ${alive ? "" : styles.resultOut}`}
            style={{ "--team": teamColor(team) } as React.CSSProperties}
          >
            <strong>{teamName(team)}</strong>
            {members.map(([id, player]) => (
              <span key={id} className={player.alive ? "" : styles.dead}>
                {player.name}
                {player.roundScore > 0 && <em>+{player.roundScore}</em>}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
