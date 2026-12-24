"use client";

import React from "react";
import { Card, MAX_CARDS_PER_PLAY } from "@/types/game";
import { PlayingCard } from "@/components/PlayingCard";

interface CardHandProps {
  cards: Card[];
  selectedIds: string[];
  onToggleCard: (cardId: string) => void;
  disabled?: boolean;
}

export function CardHand({
  cards,
  selectedIds,
  onToggleCard,
  disabled = false,
}: CardHandProps) {
  if (cards.length === 0) {
    return (
      <div className="h-28 flex items-center justify-center text-slate-400 text-sm">
        No cards left!
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-2 pt-6 px-4 no-scrollbar">
      <div className="flex items-end justify-center min-w-max mx-auto">
        {cards.map((card, idx) => {
          const isSelected = selectedIds.includes(card.id);
          const canSelect =
            !disabled &&
            (isSelected || selectedIds.length < MAX_CARDS_PER_PLAY);
          return (
            <div
              key={card.id}
              className={idx === 0 ? "" : "-ml-7 sm:-ml-5"}
              style={{ zIndex: isSelected ? 40 : idx }}
            >
              <PlayingCard
                card={card}
                selected={isSelected}
                onClick={canSelect ? () => onToggleCard(card.id) : undefined}
                size="md"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
