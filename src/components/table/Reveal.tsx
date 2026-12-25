"use client";

import React from "react";
import { Card, DeclaredRank } from "@/types/game";
import { CardBack, CardFace, claimText } from "@/components/art/CardArt";
import { Mask, MaskName } from "@/components/art/masks";

/** From the call to the word on the screen. The sound waits for it too. */
export const VERDICT_MS = 1350;
/** When the first card starts to turn. */
const FIRST_FLIP_MS = 520;
const FLIP_MS = 360;

interface Side {
  name: string;
  mask: MaskName;
}

interface RevealProps {
  accused: Side;
  challenger: Side;
  declaredRank: DeclaredRank;
  cards: Card[];
  wasLie: boolean;
  remark: React.ReactNode;
  outcome: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * The moment the whole game is about. The lamp narrows and the cards turn over
 * one at a time. If there is a lie among them it comes last.
 */
export function Reveal({
  accused,
  challenger,
  declaredRank,
  cards,
  wasLie,
  remark,
  outcome,
  children,
}: RevealProps) {
  const honest = (card: Card) =>
    card.rank === declaredRank || card.rank === "JOKER";
  const order = [...cards].sort(
    (a, b) => Number(honest(b)) - Number(honest(a))
  );
  const n = order.length;
  const perRow = n <= 5 ? n : n <= 8 ? 4 : n <= 12 ? 6 : 8;
  const rows = Math.ceil(n / perRow);
  const width = `min(${n > 5 ? 96 : 124}px, (100vw - 36px) / ${perRow} - 10px, ${(children ? 23 : 30) / rows / 1.4}dvh)`;
  const pace = Math.min(140, (VERDICT_MS - FIRST_FLIP_MS - FLIP_MS) / n);

  return (
    <div
      className="reveal"
      role="alert"
      style={{ "--verdict": `${VERDICT_MS}ms` } as React.CSSProperties}
    >
      <div className="reveal-dark" />
      <div className="reveal-lamp" />
      <div className="reveal-flash" data-lie={wasLie} />
      <div className="reveal-body">
        <div className="reveal-faceoff">
          <div className="reveal-side">
            <div className="reveal-mask flex items-center justify-center rounded-full bg-gradient-to-br from-stone-800 to-stone-950 border-2 border-gold/50 text-ivory font-sans font-extrabold text-xl shadow-lg">
              {accused.name.charAt(0).toUpperCase()}
            </div>
            <p className="reveal-says">
              &ldquo;{claimText(declaredRank, n)}.&rdquo;
            </p>
            <p className="reveal-who">{accused.name}</p>
          </div>
          <div className="reveal-side">
            <div className="reveal-mask flex items-center justify-center rounded-full bg-gradient-to-br from-stone-800 to-stone-950 border-2 border-gold/50 text-ivory font-sans font-extrabold text-xl shadow-lg">
              {challenger.name.charAt(0).toUpperCase()}
            </div>
            <p className="reveal-says reveal-call">&ldquo;Bluff.&rdquo;</p>
            <p className="reveal-who">{challenger.name}</p>
          </div>
        </div>
        <div
          className="reveal-cards"
          style={
            {
              "--w": width,
              maxWidth: `calc(${perRow} * (${width} + 19px))`,
            } as React.CSSProperties
          }
        >
          {order.map((card, i) => (
            <div
              key={card.id}
              className="reveal-card"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div
                className="reveal-flip"
                style={{ animationDelay: `${FIRST_FLIP_MS + i * pace}ms` }}
              >
                <CardBack className="flipper-side" />
                <CardFace
                  card={card}
                  bold
                  className="flipper-side flipper-front"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="reveal-verdict">
          <p className="reveal-word" data-lie={wasLie}>
            {wasLie ? "Bluff" : "True"}
          </p>
          <div className="reveal-outcome">
            <p className="font-display text-2xl leading-tight sm:text-3xl">
              {remark}
            </p>
            <p className="mt-1 text-bone">{outcome}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
