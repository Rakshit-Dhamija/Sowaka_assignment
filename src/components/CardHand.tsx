"use client";

import React from "react";
import { Card, MAX_CARDS_PER_PLAY } from "@/types/game";
import { CardFace, cardName } from "@/components/art/CardArt";

interface CardHandProps {
  cards: Card[];
  selectedIds: string[];
  onToggleCard: (cardId: string) => void;
  disabled?: boolean;
  maxSelectable?: number;
  /** Cards the tutorial is pointing at. */
  hintedIds?: string[];
}

/** More than this and the cards may need a second row, where a fan looks wrong. */
const MAX_IN_FAN = 10;

export function CardHand({
  cards,
  selectedIds,
  onToggleCard,
  disabled = false,
  maxSelectable = MAX_CARDS_PER_PLAY,
  hintedIds = [],
}: CardHandProps) {
  if (cards.length === 0) {
    return <p className="hand hand-empty">No cards left.</p>;
  }

  const middle = (cards.length - 1) / 2;
  const fanned = cards.length <= MAX_IN_FAN;
  return (
    <div className="hand" role="group" aria-label="Your cards">
      <div
        className="hand-cards"
        style={
          { "--gaps": Math.max(1, cards.length - 1) } as React.CSSProperties
        }
      >
        {cards.map((card, i) => {
          const selected = selectedIds.includes(card.id);
          const canSelect =
            !disabled && (selected || selectedIds.length < maxSelectable);
          return (
            <div key={card.id} className="hand-slot">
              <button
                type="button"
                className="hand-card"
                aria-label={cardName(card)}
                aria-pressed={selected}
                data-hint={hintedIds.includes(card.id) && !selected}
                disabled={!canSelect}
                onClick={() => onToggleCard(card.id)}
                style={
                  { "--lean": fanned ? i - middle : 0 } as React.CSSProperties
                }
              >
                <CardFace card={card} bold />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
