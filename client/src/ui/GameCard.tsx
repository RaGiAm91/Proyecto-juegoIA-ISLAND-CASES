import { GAME_INFO, SUIT_NAMES, SUIT_SYMBOLS, type GameId } from "@island-cases/shared";

import styles from "./Screens.module.css";

interface GameCardProps {
  id: GameId;
  index?: number;
  votes?: number;
  totalVotes?: number;
  selected?: boolean;
  leading?: boolean;
  disabled?: boolean;
  detailed?: boolean;
  onPick?: () => void;
  onHover?: () => void;
}

export function GameCard({
  id,
  index = 0,
  votes,
  totalVotes = 0,
  selected = false,
  leading = false,
  disabled = false,
  detailed = false,
  onPick,
  onHover,
}: GameCardProps): React.JSX.Element {
  const info = GAME_INFO[id];
  const symbol = SUIT_SYMBOLS[info.suit];
  const share = totalVotes > 0 && votes !== undefined ? votes / totalVotes : 0;
  const Tag = onPick ? "button" : "div";

  return (
    <Tag
      type={onPick ? "button" : undefined}
      className={`${styles.card} ${selected ? styles.selected : ""} ${leading ? styles.leading : ""} ${detailed ? styles.detailed : ""}`}
      style={{ "--accent": info.accent, "--i": index } as React.CSSProperties}
      onClick={onPick}
      onMouseEnter={onHover}
      disabled={onPick ? disabled : undefined}
      data-game={id}
      data-testid={onPick ? "vote-card" : "game-card"}
    >
      <span className={styles.corner}>
        {info.rank}
        <small>{symbol}</small>
      </span>
      {votes === undefined && (
        <span className={`${styles.corner} ${styles.cornerBottom}`}>
          {info.rank}
          <small>{symbol}</small>
        </span>
      )}
      {onPick && <kbd className={styles.hotkey}>{index + 1}</kbd>}
      <span className={styles.suit} aria-label={SUIT_NAMES[info.suit]}>
        {symbol}
      </span>
      <span className={styles.room}>{info.room}</span>
      <strong className={styles.cardTitle}>{info.title}</strong>
      <span className={styles.tagline}>{info.tagline}</span>
      {detailed && (
        <>
          <span className={styles.description}>{info.description}</span>
          <ul className={styles.rules}>
            {info.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <span className={styles.teamRule}>
            <b>En pareja</b> {info.teamRule}
          </span>
        </>
      )}
      {votes !== undefined && (
        <span className={styles.tally}>
          <span className={styles.tallyBar} style={{ transform: `scaleX(${share})` }} />
          <span className={styles.tallyText}>
            {votes} {votes === 1 ? "voto" : "votos"}
          </span>
        </span>
      )}
    </Tag>
  );
}
