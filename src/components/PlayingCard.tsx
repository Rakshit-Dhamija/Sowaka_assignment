"use client";

import React from "react";
import { Card } from "@/types/game";
import { getSuitSymbol, isRedSuit } from "@/lib/bluffEngine";

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  onClick?: () => void;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PlayingCard({
  card,
  faceDown = false,
  selected = false,
  onClick,
  size = "md",
  className = "",
}: PlayingCardProps) {
  const sizeClasses = {
    sm: "w-12 h-16 text-[11px] rounded-lg",
    md: "w-16 h-24 text-sm rounded-xl",
    lg: "w-20 h-28 text-base rounded-xl",
  }[size];

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeClasses} bg-gradient-to-br from-emerald-800 via-emerald-900 to-slate-950 border-2 border-emerald-400/40 shadow-lg flex items-center justify-center select-none ${className}`}
      >
        <div className="w-[75%] h-[80%] rounded border border-emerald-400/30 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500/20 to-transparent flex items-center justify-center">
          <span className="text-emerald-300/60 font-bold text-[10px] tracking-widest">
            B
          </span>
        </div>
      </div>
    );
  }

  const isJoker = card.rank === "JOKER";
  const red = isRedSuit(card.suit);
  const symbol = getSuitSymbol(card.suit);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${sizeClasses} relative bg-white border-2 shadow-md flex flex-col justify-between p-1.5 select-none transition-all duration-150 ease-out active:scale-95 ${
        selected
          ? "border-amber-400 -translate-y-1 scale-105 shadow-amber-400/40 shadow-lg ring-2 ring-amber-400/70 z-20"
          : "border-slate-300 hover:-translate-y-0.5 hover:border-slate-400"
      } ${onClick ? "cursor-pointer" : "cursor-default"} ${className}`}
    >
      <div
        className={`flex items-center gap-0.5 leading-none font-bold ${
          isJoker
            ? "text-purple-600"
            : red
            ? "text-rose-600"
            : "text-slate-900"
        }`}
      >
        <span>{isJoker ? "★" : card.rank}</span>
      </div>

      <div
        className={`text-center text-xl leading-none font-bold ${
          isJoker
            ? "text-purple-600"
            : red
            ? "text-rose-600"
            : "text-slate-900"
        }`}
      >
        {isJoker ? "JKR" : symbol}
      </div>

      <div
        className={`flex items-center justify-end gap-0.5 leading-none font-bold rotate-180 ${
          isJoker
            ? "text-purple-600"
            : red
            ? "text-rose-600"
            : "text-slate-900"
        }`}
      >
        <span>{isJoker ? "★" : card.rank}</span>
      </div>
    </button>
  );
}
