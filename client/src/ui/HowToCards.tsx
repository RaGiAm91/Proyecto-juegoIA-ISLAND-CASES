import type { HowToCard } from "@island-cases/shared";

import styles from "./HowToCards.module.css";

const INK = "#E8DCC2";
const RED = "#D8485A";
const GREEN = "#3FB47E";
const GOLD = "#D4AF37";
const DIM = "#4A4350";

function Person({
  x,
  y,
  color = INK,
  scale = 1,
}: {
  x: number;
  y: number;
  color?: string;
  scale?: number;
}): React.JSX.Element {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={color}>
      <circle cx="0" cy="-17" r="5.5" />
      <rect x="-6.5" y="-10" width="13" height="18" rx="5" />
      <rect x="-5" y="6" width="4" height="10" rx="2" />
      <rect x="1" y="6" width="4" height="10" rx="2" />
    </g>
  );
}

function Arrow({
  d,
  color = INK,
  width = 3,
}: {
  d: string;
  color?: string;
  width?: number;
}): React.JSX.Element {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      markerEnd="url(#how-arrow)"
    />
  );
}

function Tile({
  x,
  y,
  color,
  size = 18,
}: {
  x: number;
  y: number;
  color: string;
  size?: number;
}): React.JSX.Element {
  return <rect x={x} y={y} width={size} height={size * 0.55} rx="2" fill={color} />;
}

function Card({
  x,
  y,
  rotate = 0,
  fill = "#141016",
  stroke = INK,
}: {
  x: number;
  y: number;
  rotate?: number;
  fill?: string;
  stroke?: string;
}): React.JSX.Element {
  return (
    <rect
      x={x - 9}
      y={y - 13}
      width="18"
      height="26"
      rx="3"
      fill={fill}
      stroke={stroke}
      strokeWidth="2"
      transform={`rotate(${rotate} ${x} ${y})`}
    />
  );
}

function Flame({ x, y }: { x: number; y: number }): React.JSX.Element {
  return (
    <path
      d={`M${x} ${y} c-8 -6 -6 -14 0 -22 c1 6 6 8 6 14 c0 5 -3 8 -6 8 z`}
      fill="#E0663F"
      stroke="#F3D98B"
      strokeWidth="1.5"
    />
  );
}

function Art({ art, accent }: { art: string; accent: string }): React.JSX.Element {
  switch (art) {
    case "pair":
      return (
        <>
          <ellipse cx="60" cy="74" rx="30" ry="5" fill={DIM} />
          <Person x={50} y={58} color={accent} />
          <Person x={70} y={58} color={accent} />
          <path d="M53 50 L67 50" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case "vote":
      return (
        <>
          <Card x={36} y={48} rotate={-14} />
          <Card x={60} y={44} stroke={accent} fill="#211a24" />
          <Card x={84} y={48} rotate={14} />
          <path d="M53 44 l5 5 l9 -11" fill="none" stroke={accent} strokeWidth="3.5" />
          <text x="60" y="84" textAnchor="middle" fill={INK} fontSize="11" fontWeight="700">
            ×4
          </text>
        </>
      );
    case "crown":
      return (
        <>
          <path d="M38 40 L46 20 L60 34 L74 20 L82 40 Z" fill={GOLD} />
          <Person x={52} y={70} color={accent} scale={0.9} />
          <Person x={68} y={70} color={accent} scale={0.9} />
        </>
      );
    case "tile-red":
      return (
        <>
          {[0, 1, 2, 3].map((col) =>
            [0, 1, 2].map((row) => (
              <Tile
                key={`${col}-${row}`}
                x={18 + col * 22}
                y={42 + row * 13}
                color={(col + row) % 3 === 1 ? RED : DIM}
              />
            )),
          )}
          <Arrow d="M60 10 L60 30" color={RED} />
        </>
      );
    case "jump":
      return (
        <>
          <Tile x={12} y={68} color={DIM} size={34} />
          <Tile x={74} y={68} color={DIM} size={34} />
          <Arrow d="M30 62 Q60 12 88 58" color={accent} />
          <Person x={58} y={42} color={accent} scale={0.85} />
          <text x="60" y="88" textAnchor="middle" fill={INK} fontSize="9" fontWeight="700">
            ESPACIO
          </text>
        </>
      );
    case "center":
      return (
        <>
          <Tile x={10} y={70} color={RED} size={22} />
          <Tile x={88} y={70} color={RED} size={22} />
          <Tile x={36} y={70} color={DIM} size={48} />
          <Person x={60} y={56} color={accent} />
          <circle cx="96" cy="26" r="14" fill="none" stroke={INK} strokeWidth="2.5" />
          <path d="M96 18 L96 26 L102 30" stroke={INK} strokeWidth="2.5" fill="none" />
        </>
      );
    case "light-green":
    case "light-red": {
      const green = art === "light-green";
      return (
        <>
          <rect x="16" y="14" width="26" height="56" rx="8" fill="#141016" stroke={DIM} />
          <circle cx="29" cy="30" r="9" fill={green ? DIM : RED} />
          <circle cx="29" cy="54" r="9" fill={green ? GREEN : DIM} />
          <Person x={80} y={58} color={green ? GREEN : RED} />
          {green ? (
            <Arrow d="M70 78 L104 78" color={GREEN} />
          ) : (
            <path d="M64 22 L96 54 M96 22 L64 54" stroke={RED} strokeWidth="4" opacity="0.8" />
          )}
        </>
      );
    }
    case "finish-line":
      return (
        <>
          <rect x="74" y="10" width="6" height="70" fill={GOLD} />
          <Person x={96} y={56} color={GREEN} scale={0.8} />
          <Person x={56} y={60} color={RED} scale={0.8} />
          <Person x={34} y={60} color={RED} scale={0.8} />
          <path d="M28 18 L62 18" stroke={RED} strokeWidth="3" strokeDasharray="4 4" />
        </>
      );
    case "suits":
      return (
        <>
          {["♠", "♥", "♦", "♣"].map((symbol, index) => (
            <g key={symbol}>
              <rect x={10 + index * 26} y="28" width="22" height="34" rx="4" fill="#141016" />
              <text
                x={21 + index * 26}
                y="52"
                textAnchor="middle"
                fontSize="18"
                fill={index === 1 || index === 2 ? RED : INK}
              >
                {symbol}
              </text>
            </g>
          ))}
        </>
      );
    case "suit-call":
      return (
        <>
          <text x="60" y="30" textAnchor="middle" fontSize="26" fill={RED}>
            ♥
          </text>
          <Tile x={22} y={70} color={DIM} size={22} />
          <Tile x={49} y={70} color={RED} size={22} />
          <Tile x={76} y={70} color={DIM} size={22} />
          <Person x={60} y={58} color={accent} scale={0.85} />
        </>
      );
    case "tile-fall":
      return (
        <>
          <Tile x={49} y={36} color={RED} size={22} />
          <Person x={60} y={26} color={accent} scale={0.7} />
          <g opacity="0.6">
            <Tile x={18} y={58} color={DIM} size={22} />
            <Tile x={80} y={64} color={DIM} size={22} />
          </g>
          <Arrow d="M29 66 L29 84" />
          <Arrow d="M91 72 L91 88" />
        </>
      );
    case "clock-jump":
      return (
        <>
          <circle cx="60" cy="50" r="34" fill="#141016" stroke={GOLD} strokeWidth="2" />
          <path d="M60 50 L92 62" stroke={RED} strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="50" r="4" fill={GOLD} />
          <Person x={80} y={40} color={accent} scale={0.6} />
          <Arrow d="M88 34 L88 20" width={2.5} />
        </>
      );
    case "revive":
      return (
        <>
          <rect x="20" y="62" width="30" height="10" rx="5" fill={DIM} />
          <circle cx="16" cy="67" r="6" fill={DIM} />
          <Person x={74} y={60} color={accent} />
          <path d="M60 46 Q46 40 40 56" stroke={GREEN} strokeWidth="2.5" fill="none" />
          {[0, 1, 2].map((index) => (
            <path
              key={index}
              d={`M${80 + index * 12} 18 c-4 -6 -10 0 0 8 c10 -8 4 -14 0 -8 z`}
              fill={RED}
            />
          ))}
        </>
      );
    case "quota":
      return (
        <>
          {[0, 1, 2, 3, 4].map((index) => (
            <Person
              key={index}
              x={18 + index * 21}
              y={58}
              scale={0.75}
              color={index === 4 ? RED : INK}
            />
          ))}
          <path d="M96 30 L108 42 M108 30 L96 42" stroke={RED} strokeWidth="3" />
          <text x="60" y="88" textAnchor="middle" fill={INK} fontSize="10" fontWeight="700">
            1 DE CADA 5
          </text>
        </>
      );
    case "circle":
      return (
        <>
          <ellipse cx="60" cy="62" rx="34" ry="14" fill={GOLD} opacity="0.35" stroke={GOLD} />
          <Person x={52} y={58} color={accent} scale={0.8} />
          <Person x={68} y={58} color={accent} scale={0.8} />
          <Person x={104} y={58} color={RED} scale={0.7} />
          <text x="60" y="22" textAnchor="middle" fill={INK} fontSize="16" fontWeight="700">
            8 s
          </text>
        </>
      );
    case "shove":
      return (
        <>
          <Person x={44} y={58} color={accent} />
          <Person x={86} y={54} color={RED} />
          <Arrow d="M54 44 L72 44" color={GOLD} width={4} />
          <rect x="22" y="74" width="18" height="12" rx="3" fill="#141016" stroke={INK} />
          <text x="31" y="84" textAnchor="middle" fill={INK} fontSize="9" fontWeight="700">
            E
          </text>
        </>
      );
    case "circle-move":
      return (
        <>
          <ellipse cx="38" cy="62" rx="22" ry="9" fill="none" stroke={GOLD} strokeDasharray="4 3" />
          <ellipse cx="84" cy="52" rx="18" ry="7.5" fill={GOLD} opacity="0.4" stroke={GOLD} />
          <Arrow d="M48 50 Q60 34 74 44" color={GOLD} />
          <text x="60" y="22" textAnchor="middle" fill={INK} fontSize="12" fontWeight="700">
            8 → 7 → 6 s
          </text>
        </>
      );
    case "card-carry":
      return (
        <>
          <Card x={60} y={22} fill="#0A0809" stroke={RED} />
          <Person x={60} y={66} color={accent} />
        </>
      );
    case "card-pass":
      return (
        <>
          <Person x={38} y={62} color={accent} />
          <Person x={84} y={62} color={RED} />
          <Card x={62} y={26} rotate={18} fill="#0A0809" stroke={RED} />
          <Arrow d="M44 22 Q62 8 78 22" color={RED} />
        </>
      );
    case "card-burn":
      return (
        <>
          <Card x={60} y={44} fill="#0A0809" stroke={RED} />
          <Flame x={60} y={36} />
          <Flame x={50} y={52} />
          <Flame x={70} y={54} />
        </>
      );
    default:
      return <Person x={60} y={58} color={accent} />;
  }
}

export function HowToCards({
  cards,
  accent,
  testId,
}: {
  cards: readonly HowToCard[];
  accent: string;
  testId?: string;
}): React.JSX.Element {
  return (
    <ol
      className={styles.cards}
      style={{ "--accent": accent } as React.CSSProperties}
      data-testid={testId}
    >
      {cards.map((card, index) => (
        <li
          key={card.art}
          className={styles.card}
          style={{ "--i": index } as React.CSSProperties}
          data-art={card.art}
        >
          <span className={styles.step}>{index + 1}</span>
          <svg className={styles.art} viewBox="0 0 120 92" role="img" aria-label={card.text}>
            <defs>
              <marker
                id="how-arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="4"
                markerHeight="4"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
              </marker>
            </defs>
            <Art art={card.art} accent={accent} />
          </svg>
          <p className={styles.text}>{card.text}</p>
        </li>
      ))}
    </ol>
  );
}
