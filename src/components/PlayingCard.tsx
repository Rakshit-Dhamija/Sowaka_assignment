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
        className={`${sizeClasses} card-back-ornate border-2 border-amber-300/60 shadow-[0_8px_20px_rgba(0,0,0,0.45)] flex items-center justify-center p-1 select-none ${className}`}
      >
        <div className="w-full h-full rounded border border-amber-300/45 bg-emerald-950/50 flex items-center justify-center">
          <span className="text-amber-300 font-serif font-black text-xs tracking-widest">
            ♠
          </span>
        </div>
      </div>
    );
  }

  const isJoker = card.rank === "JOKER";
  const red = isRedSuit(card.suit);
  const symbol = getSuitSymbol(card.suit);
  const colorClass = isJoker
    ? "text-purple-700"
    : red
    ? "text-rose-600"
    : "text-slate-900";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${sizeClasses} relative bg-[#faf7f0] border-2 shadow-[0_6px_16px_rgba(0,0,0,0.35)] flex flex-col justify-between p-1.5 select-none transition-all duration-150 ease-out active:scale-95 ${
        selected
          ? "border-amber-400 -translate-y-1.5 scale-105 shadow-[0_10px_24px_rgba(251,191,36,0.45)] ring-2 ring-amber-300/80 z-20"
          : "border-stone-300/90 hover:-translate-y-0.5 hover:border-amber-300/70"
      } ${onClick ? "cursor-pointer" : "cursor-default"} ${className}`}
    >
      <div className="pointer-events-none absolute inset-[3px] rounded border border-stone-200/70" />

      <div className={`flex items-center gap-0.5 leading-none font-black ${colorClass}`}>
        <span>{isJoker ? "★" : card.rank}</span>
      </div>

      <div className={`text-center text-lg leading-none font-black ${colorClass}`}>
        {isJoker ? "JKR" : symbol}
      </div>

      <div
        className={`flex items-center justify-end gap-0.5 leading-none font-black rotate-180 ${colorClass}`}
      >
        <span>{isJoker ? "★" : card.rank}</span>
      </div>
    </button>
  );
}
