"use client";

import React from "react";

const EMOJIS = ["🔥", "😂", "😱", "👀", "👏", "🃏"];

interface ReactionBarProps {
  onSend: (emoji: string) => void;
  disabled?: boolean;
}

export function ReactionBar({ onSend, disabled }: ReactionBarProps) {
  return (
    <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-2xl bg-slate-900/90 border border-slate-800 backdrop-blur">
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          disabled={disabled}
          onClick={() => onSend(emoji)}
          className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 active:scale-90 transition flex items-center justify-center text-xl disabled:opacity-40"
          aria-label={`React with ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
