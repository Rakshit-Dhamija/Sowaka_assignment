"use client";

import React from "react";
import { Card, MAX_CARDS_PER_PLAY } from "@/types/game";
import { PlayingCard } from "@/components/PlayingCard";

interface CardHandProps {
  cards: Card[];
  selectedIds: string[];
  onToggleCard: (cardId: string) => void;
  disabled?: boolean;
  maxSelectable?: number;
}

export function CardHand({
  cards,
  selectedIds,
  onToggleCard,
  disabled = false,
  maxSelectable = MAX_CARDS_PER_PLAY,
}: CardHandProps) {
  if (cards.length === 0) {
    return (
      <div className="h-28 flex items-center justify-center text-slate-400 text-sm">
        No cards left!
      </div>
    );
  }

  return (
    <div className="w-full max-h-44 overflow-y-auto py-3 px-3 no-scrollbar">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {cards.map((card) => {
          const isSelected = selectedIds.includes(card.id);
          const canSelect =
            !disabled &&
            (isSelected || selectedIds.length < maxSelectable);
          return (
            <div key={card.id} className="transition-transform">
              <PlayingCard
                card={card}
                selected={isSelected}
                onClick={canSelect ? () => onToggleCard(card.id) : undefined}
                size="sm"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
