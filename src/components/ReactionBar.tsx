"use client";

import React from "react";
import { Face, REACTIONS, Reaction } from "@/components/art/faces";

interface ReactionBarProps {
  onSend: (reaction: Reaction) => void;
  disabled?: boolean;
}

export function ReactionBar({ onSend, disabled }: ReactionBarProps) {
  return (
    <div className="reaction-options">
      {REACTIONS.map(([reaction, words]) => (
        <button
          key={reaction}
          type="button"
          disabled={disabled}
          onClick={() => onSend(reaction)}
          className="reaction-option"
        >
          <Face reaction={reaction} className="size-6 shrink-0" />
          {words}
        </button>
      ))}
    </div>
  );
}
