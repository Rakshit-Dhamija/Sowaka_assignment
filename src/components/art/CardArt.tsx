import { memo } from "react";
import { Card, DeclaredRank } from "@/types/game";
import { Court } from "./court";
import { PlainSuit, SUIT_PATHS } from "./suits";

const RANK_NAMES: Record<DeclaredRank, [one: string, many: string]> = {
  A: ["Ace", "Aces"],
  "2": ["Two", "Twos"],
  "3": ["Three", "Threes"],
  "4": ["Four", "Fours"],
  "5": ["Five", "Fives"],
  "6": ["Six", "Sixes"],
  "7": ["Seven", "Sevens"],
  "8": ["Eight", "Eights"],
  "9": ["Nine", "Nines"],
  "10": ["Ten", "Tens"],
  J: ["Jack", "Jacks"],
  Q: ["Queen", "Queens"],
  K: ["King", "Kings"],
};
const COUNTS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
];

export const rankName = (rank: DeclaredRank, count = 1) =>
  RANK_NAMES[rank][count === 1 ? 0 : 1];

/** "Two Queens" */
export const claimText = (rank: DeclaredRank, count: number) =>
  `${COUNTS[count] ?? count} ${rankName(rank, count)}`;

/** "Play 2 as Queens" */
export function playLabel(rank: DeclaredRank, count: number) {
  if (count > 1) return `Play ${count} as ${rankName(rank, count)}`;
  const article = rank === "A" || rank === "8" ? "an" : "a";
  return `Play as ${article} ${rankName(rank)}`;
}

export const cardName = (card: Card) =>
  card.rank === "JOKER"
    ? "Joker"
    : `${rankName(card.rank)} of ${card.suit[0].toUpperCase()}${card.suit.slice(1)}`;

const L = 82;
const R = 168;
const M = 125;
/** Where each pip sits. Those below the middle are drawn upside down. */
const PIPS: Partial<Record<Card["rank"], [number, number][]>> = {
  "2": [
    [M, 72],
    [M, 278],
  ],
  "3": [
    [M, 72],
    [M, 175],
    [M, 278],
  ],
  "4": [
    [L, 72],
    [R, 72],
    [L, 278],
    [R, 278],
  ],
  "5": [
    [L, 72],
    [R, 72],
    [M, 175],
    [L, 278],
    [R, 278],
  ],
  "6": [
    [L, 72],
    [R, 72],
    [L, 175],
    [R, 175],
    [L, 278],
    [R, 278],
  ],
  "7": [
    [L, 72],
    [R, 72],
    [M, 123],
    [L, 175],
    [R, 175],
    [L, 278],
    [R, 278],
  ],
  "8": [
    [L, 72],
    [R, 72],
    [M, 123],
    [L, 175],
    [R, 175],
    [M, 227],
    [L, 278],
    [R, 278],
  ],
  "9": [
    [L, 72],
    [R, 72],
    [L, 141],
    [R, 141],
    [M, 175],
    [L, 209],
    [R, 209],
    [L, 278],
    [R, 278],
  ],
  "10": [
    [L, 72],
    [R, 72],
    [M, 106],
    [L, 141],
    [R, 141],
    [L, 209],
    [R, 209],
    [M, 244],
    [L, 278],
    [R, 278],
  ],
};

interface PipProps {
  suit: PlainSuit;
  x: number;
  y: number;
  size: number;
}

function Pip({ suit, x, y, size }: PipProps) {
  const flip = y > 180 ? " rotate(180)" : "";
  return (
    <path
      d={SUIT_PATHS[suit]}
      transform={`translate(${x} ${y})${flip} scale(${size / 100}) translate(-50 -50)`}
    />
  );
}

interface CornerProps {
  rank: Card["rank"];
  suit: PlainSuit;
  bold: boolean;
}

function Corner({ rank, suit, bold }: CornerProps) {
  const x = bold ? 35 : 25.5;
  const ten = rank === "10";
  return (
    <g>
      <text
        x={x}
        y={bold ? 63 : 42}
        textAnchor="middle"
        className={bold ? "card-index card-index-bold" : "card-index"}
        style={ten ? { letterSpacing: bold ? "-9px" : "-5px" } : undefined}
        dx={ten ? (bold ? -4.5 : -2.5) : 0}
      >
        {rank}
      </text>
      <Pip suit={suit} x={x} y={bold ? 95 : 63} size={bold ? 42 : 26} />
    </g>
  );
}

function Ace({ suit }: { suit: PlainSuit }) {
  return (
    <g>
      <g stroke="#b08b4c" strokeWidth="1.3">
        {Array.from({ length: 48 }, (_, i) => (
          <path
            key={i}
            d={`M125 ${i % 2 ? 98 : 90}V${i % 2 ? 107 : 104}`}
            transform={`rotate(${i * 7.5} 125 175)`}
          />
        ))}
      </g>
      <circle cx="125" cy="175" r="66" fill="none" stroke="#b08b4c" />
      <Pip suit={suit} x={125} y={176} size={86} />
    </g>
  );
}

/** The one card that is allowed to be anything: a jester with nothing to hide. */
function Joker() {
  return (
    <g strokeLinejoin="round">
      <g stroke="#b08b4c" strokeWidth="1.3">
        {Array.from({ length: 48 }, (_, i) => (
          <path
            key={i}
            d={`M125 ${i % 2 ? 78 : 70}V${i % 2 ? 87 : 84}`}
            transform={`rotate(${i * 7.5} 125 175)`}
          />
        ))}
      </g>
      <path d="M78 160L56 122L88 116L125 142Z" fill="#a8182f" />
      <path d="M172 160L194 122L162 116L125 142Z" fill="#2b2a33" />
      <path d="M92 146L125 92L158 146L125 166Z" fill="#c39a55" />
      <path d="M125 92L158 146L125 166Z" fill="#a37b3d" />
      <circle cx="56" cy="122" r="7" fill="#c39a55" />
      <circle cx="194" cy="122" r="7" fill="#c39a55" />
      <circle cx="125" cy="90" r="7" fill="#a8182f" />
      <path
        d="M78 158L125 148L172 158L164 204L125 242L86 204Z"
        fill="#f0dcc0"
      />
      <path d="M125 148L172 158L164 204L125 242Z" fill="#dcc3a0" />
      <path
        d="M92 176L116 182L100 191ZM158 176L134 182L150 191Z"
        fill="#120b0c"
      />
      <path d="M125 184L132 206L118 206Z" fill="#a8182f" />
      <path d="M98 210Q125 232 152 210Q125 222 98 210Z" fill="#5b0d1c" />
    </g>
  );
}

function JokerCorner() {
  return (
    <g>
      {"JOKER".split("").map((letter, i) => (
        <text
          key={i}
          x="26"
          y={42 + i * 27}
          textAnchor="middle"
          className="card-joker"
        >
          {letter}
        </text>
      ))}
    </g>
  );
}

interface CardFaceProps {
  card: Card;
  /** Larger corners and a smaller picture, for cards that are held or small. */
  bold?: boolean;
  className?: string;
}

/** The front of a card. Sized by its container; proportions are 5 by 7. */
export const CardFace = memo(function CardFace({
  card,
  bold = false,
  className = "",
}: CardFaceProps) {
  const { rank, suit } = card;
  const red = suit === "hearts" || suit === "diamonds" || suit === "joker";
  return (
    <svg
      viewBox="0 0 250 350"
      className={`card-face ${red ? "card-red" : "card-black"} ${className}`}
      aria-hidden="true"
    >
      <rect
        x=".75"
        y=".75"
        width="248.5"
        height="348.5"
        rx="16"
        className="card-paper"
      />
      {suit === "joker" ? (
        <>
          <Joker />
          <g fill="currentColor">
            <JokerCorner />
            <g transform="rotate(180 125 175)">
              <JokerCorner />
            </g>
          </g>
        </>
      ) : (
        <>
          <g
            transform={
              bold
                ? "translate(125 175) scale(.8) translate(-125 -175)"
                : undefined
            }
          >
            <g fill="currentColor">
              {PIPS[rank]?.map(([x, y]) => (
                <Pip key={`${x}-${y}`} suit={suit} x={x} y={y} size={47} />
              ))}
              {rank === "A" && <Ace suit={suit} />}
            </g>
            {(rank === "J" || rank === "Q" || rank === "K") && (
              <Court rank={rank} suit={suit} />
            )}
          </g>
          <g fill="currentColor">
            <Corner rank={rank} suit={suit} bold={bold} />
            <g transform="rotate(180 125 175)">
              <Corner rank={rank} suit={suit} bold={bold} />
            </g>
          </g>
        </>
      )}
    </svg>
  );
});

export function CardBack({ className = "" }: { className?: string }) {
  return <span className={`card-back ${className}`} aria-hidden="true" />;
}
