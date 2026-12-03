import {
  canStartMatch,
  MAX_PLAYERS,
  MAX_TEAMS,
  NO_TEAM,
  teamColor,
  teamName,
  type PlayerView,
} from "@island-cases/shared";

import { sfx } from "../game/audio/Sfx";
import { useGame } from "../game/store";
import styles from "./Lobby.module.css";

export function Lobby(): React.JSX.Element | null {
  const snapshot = useGame((state) => state.snapshot);
  const sessionId = useGame((state) => state.sessionId);
  const network = useGame((state) => state.network);

  if (!snapshot) {
    return null;
  }

  const players = [...snapshot.players.entries()];
  const me = snapshot.players.get(sessionId);
  const isHost = snapshot.hostId === sessionId;
  const starting = snapshot.timer > 0;
  const humans = players.filter(([, player]) => !player.bot && player.connected);
  const ready = humans.filter(([, player]) => player.ready).length;
  const canStart = canStartMatch(players.map(([, player]) => ({ ...player })));
  const teams = Array.from({ length: MAX_TEAMS }, (_, team) => ({
    team,
    members: players.filter(([, player]) => player.team === team),
  }));
  const visibleTeams = teams.filter(
    (entry, index) =>
      entry.members.length > 0 || index <= teams.findLastIndex((t) => t.members.length > 0) + 1,
  );
  const unassigned = players.filter(([, player]) => player.team === NO_TEAM && !player.spectating);
  const loneHuman = me && me.team >= 0 && teams[me.team]?.members.length === 1;
  const totalTeams = snapshot.fillTeams;
  const humanTeams = new Set(
    players
      .filter(([, player]) => !player.bot)
      .map(([, player]) => player.team)
      .filter((team) => team >= 0),
  ).size;
  const botTeams = Math.max(0, totalTeams - humanTeams);
  const lonePairs = teams.filter((entry) => entry.members.length === 1).length;

  const join = (team: number): void => {
    sfx.click();
    network?.sendJoinTeam(team);
  };

  return (
    <section className={styles.lobby} data-testid="lobby" data-phase="LOBBY">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Sala de espera</p>
          <h2 className={styles.title}>Formad parejas</h2>
        </div>
        <div className={styles.count} data-testid="player-count">
          <strong>{humans.length}</strong>
          <span>/ {MAX_PLAYERS}</span>
        </div>
      </header>

      <div className={styles.teams}>
        {visibleTeams.map(({ team, members }) => {
          const mine = me?.team === team;
          const full = members.length >= 2;
          return (
            <div
              key={team}
              className={`${styles.team} ${mine ? styles.mine : ""}`}
              style={{ "--team": teamColor(team) } as React.CSSProperties}
              data-team={team}
            >
              <span className={styles.teamName}>{teamName(team)}</span>
              <div className={styles.slots}>
                {[0, 1].map((slot) => {
                  const member = members[slot];
                  return member ? (
                    <Member
                      key={slot}
                      player={member[1]}
                      self={member[0] === sessionId}
                      host={member[0] === snapshot.hostId}
                    />
                  ) : (
                    <span key={slot} className={styles.empty}>
                      {mine ? "Compañero IA" : "Libre"}
                    </span>
                  );
                })}
              </div>
              {!mine && !full && !starting && (
                <button
                  type="button"
                  className={styles.joinButton}
                  onClick={() => join(team)}
                  onMouseEnter={() => sfx.hover()}
                >
                  Unirse
                </button>
              )}
            </div>
          );
        })}
      </div>

      {unassigned.length > 0 && (
        <p className={styles.note}>
          Sin pareja: {unassigned.map(([, player]) => player.name).join(", ")}
        </p>
      )}

      {loneHuman && (
        <p className={styles.note}>
          Si nadie se une a tu pareja, una <strong>IA</strong> jugará contigo.
        </p>
      )}

      {isHost ? (
        <div className={styles.hostRow}>
          <span className={styles.hostLabel}>Parejas en la partida</span>
          <div className={styles.stepper}>
            <button
              type="button"
              aria-label="Menos parejas"
              disabled={starting || totalTeams <= 1}
              onClick={() => {
                sfx.click();
                network?.sendFill(totalTeams - 1);
              }}
            >
              −
            </button>
            <strong data-testid="fill-teams">{totalTeams}</strong>
            <button
              type="button"
              aria-label="Más parejas"
              disabled={starting || totalTeams >= MAX_TEAMS}
              onClick={() => {
                sfx.click();
                network?.sendFill(totalTeams + 1);
              }}
            >
              +
            </button>
          </div>
          <span className={styles.hostHint}>
            {Math.max(totalTeams, humanTeams) * 2} jugadores · {botTeams}{" "}
            {botTeams === 1 ? "pareja IA" : "parejas IA"}
            {lonePairs > 0 ? ` · ${lonePairs} con compañero IA` : ""}
          </span>
        </div>
      ) : (
        <p className={styles.note}>El anfitrión de la sala decide cuándo empieza la partida.</p>
      )}

      <footer className={styles.actions}>
        <button
          type="button"
          className={`${styles.ready} ${me?.ready ? styles.isReady : ""}`}
          data-testid="ready-button"
          disabled={starting}
          onClick={() => {
            sfx.vote();
            network?.sendReady(!me?.ready);
          }}
        >
          {me?.ready ? "Listo ✓" : "Estoy listo"}
        </button>
        {isHost && (
          <button
            type="button"
            className={styles.start}
            data-testid="start-button"
            disabled={!canStart || starting}
            onClick={() => {
              sfx.go();
              network?.sendStart();
            }}
          >
            {starting ? `Empieza en ${Math.ceil(snapshot.timer)}` : "Empezar partida"}
          </button>
        )}
      </footer>
      <p className={styles.readyCount}>
        {ready}/{humans.length} listos
        {!canStart && isHost && !starting ? " · todos deben estar listos" : ""}
      </p>
    </section>
  );
}

function Member({
  player,
  self,
  host,
}: {
  player: PlayerView;
  self: boolean;
  host: boolean;
}): React.JSX.Element {
  return (
    <span className={`${styles.member} ${self ? styles.self : ""}`}>
      <span className={`${styles.dot} ${player.ready ? styles.dotReady : ""}`} />
      <span className={styles.memberName}>{player.name}</span>
      {host && <span className={styles.badge}>Anfitrión</span>}
      {player.bot && <span className={styles.badge}>IA</span>}
      {!player.connected && <span className={styles.badge}>Desconectado</span>}
    </span>
  );
}
