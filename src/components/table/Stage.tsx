"use client";

import React, { useEffect, useRef, useState } from "react";
import { Crown } from "lucide-react";
import { Card, DeclaredRank, STANDARD_RANKS } from "@/types/game";
import { CardBack, rankName } from "@/components/art/CardArt";
import { Mask, MaskName } from "@/components/art/masks";

export interface SeatInfo {
  id: string;
  name: string;
  mask: MaskName;
  photoURL?: string;
  /** Left out when there is no count to show. */
  cards?: number;
  active: boolean;
  /** Has played every card. */
  out?: boolean;
  host?: boolean;
}

interface StageProps {
  seats: SeatInfo[];
  /** Share of the current player's time that is left, from 0 to 1. */
  timeLeft: number | null;
  targetRank: DeclaredRank | null;
  pileCount: number;
  /** How many of the pile's cards were played last. They stay apart so you can count them. */
  latest: number;
  /** The latest cards came from this side of the table. */
  latestIsMine: boolean;
  /** Something else has the middle of the table. */
  dimmed?: boolean;
  children?: React.ReactNode;
}

/** With more people than this round the rim, they become a row. */
const MAX_ROUND_RIM = 6;
/** How far round the rim people sit, in degrees, by how many there are. */
const SPREAD = [0, 0, 90, 130, 150, 150, 150];

/** The felt and everything lying on it or sitting round it. */
export function Stage({
  seats,
  timeLeft,
  targetRank,
  pileCount,
  latest,
  latestIsMine,
  dimmed = false,
  children,
}: StageProps) {
  const row = seats.length > MAX_ROUND_RIM;
  const spread = SPREAD[seats.length] ?? 0;
  return (
    <section
      className="stage"
      data-crowd={seats.length > 4}
      data-middle={row || seats.length % 2 === 1}
      data-dimmed={dimmed}
      aria-label="Table"
    >
      <div className="felt" />
      <div className="lamp" />
      <Dial rank={targetRank} dimmed={dimmed} />
      {!dimmed && (
        <Pile count={pileCount} latest={latest} fromBelow={latestIsMine} />
      )}
      {!dimmed && pileCount > 0 && (
        <p className="pile-count numerals">
          <strong className="font-sans font-extrabold tabular-nums">
            {pileCount}
          </strong>
          <span>in the pile</span>
        </p>
      )}
      <div className={row ? "seat-row" : undefined}>
        {seats.map((seat, i) => {
          // From the left, over the top, to the right.
          const share = seats.length > 1 ? i / (seats.length - 1) - 0.5 : 0;
          const angle = ((270 + share * spread) * Math.PI) / 180;
          return (
            <Seat
              key={seat.id}
              seat={seat}
              timeLeft={seat.active ? timeLeft : null}
              style={
                {
                  "--cos": Math.cos(angle).toFixed(4),
                  "--sin": Math.sin(angle).toFixed(4),
                  "--across": (share * 2).toFixed(4),
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
      {children}
    </section>
  );
}

interface SeatProps {
  seat: SeatInfo;
  timeLeft: number | null;
  style: React.CSSProperties;
}

function Seat({ seat, timeLeft, style }: SeatProps) {
  const { name, mask, photoURL, cards, active, out, host } = seat;
  const ref = useRef<HTMLDivElement>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Only matters in a row, where whoever is up may be off to one side.
  useEffect(() => {
    const element = ref.current;
    const row = element?.parentElement;
    if (!active || !element || !row?.classList.contains("seat-row")) return;
    row.scrollTo({
      left: element.offsetLeft - (row.clientWidth - element.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [active]);

  const words = [
    name,
    host && "host",
    out ? "out of cards" : cards !== undefined && `${cards} cards`,
    active && "playing now",
  ];
  return (
    <div
      className="seat"
      data-active={active}
      data-out={out}
      style={style}
      role="group"
      aria-label={words.filter(Boolean).join(", ")}
      ref={ref}
    >
      <div className="seat-mask">
        {active && (
          <svg viewBox="0 0 100 100" className="clock" aria-hidden="true">
            <circle cx="50" cy="50" r="47" className="clock-track" />
            <circle
              cx="50"
              cy="50"
              r="47"
              pathLength={1}
              className="clock-time"
              strokeDashoffset={1 - (timeLeft ?? 1)}
            />
          </svg>
        )}
        {photoURL && !imgFailed ? (
          <img
            src={photoURL}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full rounded-full object-cover border-2 border-gold/60 shadow-lg"
          />
        ) : (
          <div className="w-full h-full rounded-full flex items-center justify-center bg-gradient-to-br from-stone-800 to-stone-950 border-2 border-gold/50 text-ivory font-sans font-extrabold text-lg shadow-lg">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="sr-only">
          <Mask mask={mask} />
        </span>
        {host && (
          <span className="seat-badge" title="Host">
            <Crown className="size-3" strokeWidth={2} />
          </span>
        )}
      </div>
      <p className="seat-name">{name}</p>
      {out ? (
        <p className="text-sm text-gold">Out</p>
      ) : (
        cards !== undefined && (
          <p className="seat-count numerals" data-low={cards <= 3}>
            <span className="tiny-card" aria-hidden="true" />
            {cards}
          </p>
        )
      )}
    </div>
  );
}

const NOTCH = 360 / STANDARD_RANKS.length;

/** Turns so that the rank being claimed comes to rest nearest you. */
function Dial({
  rank,
  dimmed,
}: {
  rank: DeclaredRank | null;
  dimmed: boolean;
}) {
  const position = rank ? STANDARD_RANKS.indexOf(rank) : 0;
  return (
    <svg
      className="dial"
      data-dimmed={dimmed}
      viewBox="-124 -124 248 248"
      role="img"
      aria-label={rank ? `The claim is ${rankName(rank, 2)}` : "Any rank"}
    >
      <circle r={100} className="dial-band" />
      <circle r={115} className="dial-rim" />
      <circle r={85} className="dial-rim" />
      <path d="M0 122l-7 -9h14z" className="dial-pointer" />
      <g
        className="dial-ring"
        style={{ transform: `rotate(${position * NOTCH}deg)` }}
      >
        {STANDARD_RANKS.map((r, i) => (
          <g key={r} transform={`rotate(${(-i * NOTCH).toFixed(3)})`}>
            <path
              d="M0 115v-5M0 85v5"
              transform={`rotate(${(NOTCH / 2).toFixed(3)})`}
              className="dial-tick"
            />
            <text y={100} className="dial-rank" data-on={r === rank}>
              {r}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Beyond this many, more cards would only be hidden under the others. */
const MAX_DRAWN = 22;

/** Untidy, but the same way every time. */
const scatter = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

interface PileProps {
  count: number;
  latest: number;
  fromBelow: boolean;
}

function Pile({ count, latest, fromBelow }: PileProps) {
  const first = Math.max(0, count - MAX_DRAWN);
  const cards = Array.from({ length: count - first }, (_, i) => first + i);
  return (
    <div aria-hidden="true">
      {cards.map((n) => {
        const place = n - (count - latest);
        const middle = place - (latest - 1) / 2;
        const gap = Math.min(0.42, 2 / latest);
        const rest =
          place >= 0
            ? {
                x: middle * gap,
                y: Math.abs(middle) * 0.05,
                turn: middle * 11 * (gap / 0.42) + (scatter(n) - 0.5) * 6,
              }
            : {
                x: (scatter(n) - 0.5) * 0.7,
                y: (scatter(n + 50) - 0.5) * 0.55,
                turn: (scatter(n + 90) - 0.5) * 130,
              };
        return (
          <div
            key={n}
            className="pile-card"
            style={
              {
                "--x": rest.x.toFixed(3),
                "--y": rest.y.toFixed(3),
                "--turn": `${rest.turn.toFixed(1)}deg`,
                "--from": fromBelow ? "34cqh" : "-34cqh",
                animationDelay: `${Math.max(0, place) * 60}ms`,
              } as React.CSSProperties
            }
          >
            <CardBack />
          </div>
        );
      })}
    </div>
  );
}

interface CaptionProps {
  /** Whose words these are. */
  by?: React.ReactNode;
  title: React.ReactNode;
  text?: React.ReactNode;
}

/** The one line that always says what is going on. */
export function Caption({ by, title, text }: CaptionProps) {
  return (
    <div className="caption" aria-live="polite">
      <div key={`${by}${title}`}>
        {by && <p className="caption-by">{by}</p>}
        <p className="caption-title">
          {by ? <em>&ldquo;{title}.&rdquo;</em> : title}
        </p>
        {text && <p className="caption-text">{text}</p>}
      </div>
    </div>
  );
}

export function TimeBar({ left, low }: { left: number; low: boolean }) {
  return (
    <div className="time-bar" data-low={low} aria-hidden="true">
      <span style={{ transform: `scaleX(${left})` }} />
    </div>
  );
}

interface RankPickerProps {
  hand: Card[];
  named: DeclaredRank | null;
  hinted?: DeclaredRank;
  onName: (rank: DeclaredRank) => void;
}

/**
 * Whoever starts may call their cards anything. The dots say how many of each
 * rank you really hold. It sits where the pile will be.
 */
export function RankPicker({ hand, named, hinted, onName }: RankPickerProps) {
  return (
    <div className="namer" role="radiogroup" aria-label="Call them">
      {STANDARD_RANKS.map((rank) => {
        const held = hand.filter((card) => card.rank === rank).length;
        return (
          <button
            key={rank}
            type="button"
            role="radio"
            aria-checked={named === rank}
            aria-label={`${rankName(rank, 2)}, you hold ${held}`}
            data-hint={hinted === rank}
            className="namer-rank"
            onClick={() => onName(rank)}
          >
            {rank}
            <span className="namer-held" aria-hidden="true">
              {Array.from({ length: Math.min(held, 5) }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
