"use client";

import React, { useEffect, useState } from "react";
import { Card, DeclaredRank } from "@/types/game";
import { CardBack, CardFace, claimText } from "@/components/art/CardArt";
import { Mask, MaskName } from "@/components/art/masks";

interface Claim {
  who: MaskName;
  declared: DeclaredRank;
  cards: Card[];
}

const card = (rank: Card["rank"], suit: Card["suit"]): Card => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
  deckIndex: 0,
});

const CLAIMS: Claim[] = [
  {
    who: "fox",
    declared: "Q",
    cards: [card("Q", "hearts"), card("7", "clubs")],
  },
  {
    who: "owl",
    declared: "K",
    cards: [card("K", "spades"), card("K", "diamonds")],
  },
  {
    who: "cat",
    declared: "5",
    cards: [card("5", "diamonds"), card("5", "spades"), card("J", "hearts")],
  },
  { who: "goat", declared: "A", cards: [card("A", "spades")] },
  {
    who: "raven",
    declared: "9",
    cards: [card("2", "diamonds"), card("4", "spades"), card("8", "hearts")],
  },
  {
    who: "stag",
    declared: "J",
    cards: [card("J", "spades"), card("J", "clubs")],
  },
];

/** Someone makes a claim. A moment later, or when you tap, you find out. */
export function Teaser() {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const { who, declared, cards } = CLAIMS[index % CLAIMS.length];
  const honest = cards.every((c) => c.rank === declared);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (open) setIndex((i) => i + 1);
        setOpen(!open);
      },
      open ? 3600 : 3400
    );
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <button
      type="button"
      className="teaser"
      onClick={() => setOpen(true)}
      aria-label="Turn over the cards"
    >
      <span key={index} className="teaser-hand">
        <span className="flex items-center gap-3">
          <Mask mask={who} className="size-11 sm:size-14" />
          <span className="font-display text-[clamp(1.6rem,6vw,2.6rem)] italic leading-none">
            &ldquo;{claimText(declared, cards.length)}.&rdquo;
          </span>
        </span>
        <span className="teaser-cards">
          {cards.map((c, i) => {
            const lean = i - (cards.length - 1) / 2;
            return (
              <span
                key={c.id}
                className="teaser-card"
                style={
                  {
                    "--lean": lean,
                    "--lean-abs": Math.abs(lean),
                    animationDelay: `${250 + i * 100}ms`,
                  } as React.CSSProperties
                }
              >
                <span
                  className="flipper"
                  data-open={open}
                  style={{ transitionDelay: open ? `${i * 130}ms` : "0ms" }}
                >
                  <CardBack className="flipper-side" />
                  <CardFace card={c} className="flipper-side flipper-front" />
                </span>
              </span>
            );
          })}
        </span>
        <span
          className={`teaser-word font-display ${honest ? "text-verdigris" : "text-ember"}`}
          data-open={open}
          style={{ animationDelay: `${250 + cards.length * 130}ms` }}
        >
          {honest ? "True." : "Bluff."}
        </span>
      </span>
    </button>
  );
}
