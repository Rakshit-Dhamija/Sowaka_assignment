"use client";

import React from "react";
import { Crown } from "lucide-react";
import { MaskName } from "@/components/art/masks";

export interface Standing {
  id: string;
  name: string;
  mask: MaskName;
  /** "Out", "4 cards", "Goes through". */
  result: string;
  /** Optional per-player stats summary (e.g., bluffs caught). */
  detail?: string;
  best: boolean;
}

interface ResultsProps {
  mask?: MaskName;
  title: string;
  text: React.ReactNode;
  standings?: Standing[];
  /** Buttons along the bottom. */
  children: React.ReactNode;
}

export function Results({
  mask,
  title,
  text,
  standings,
  children,
}: ResultsProps) {
  return (
    <section className="results" aria-label="Result">
      <div className="results-inner">
        <header className="mx-auto flex max-w-2xl flex-col items-center text-center">
          {mask && (
            <div className="results-winner flex items-center justify-center">
              <Rays />
              <Crown className="relative size-14 text-gold drop-shadow" strokeWidth={1.6} />
            </div>
          )}
          <h1 className="font-display text-[clamp(2.8rem,12vw,5rem)] font-medium leading-none">
            {title}
          </h1>
          <p className="mt-3 max-w-[44ch] text-lg text-bone">{text}</p>
        </header>
        {standings && (
          <ol className="mx-auto mt-9 max-w-md divide-y divide-seam/60">
            {standings.map((s, idx) => (
              <li key={s.id} className="flex min-h-14 items-center gap-3">
                <span className="numerals w-6 shrink-0 text-sm font-bold text-gold/80">
                  {idx + 1}.
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{s.name}</span>
                  {s.detail && (
                    <span className="block truncate text-xs text-bone/75">
                      {s.detail}
                    </span>
                  )}
                </div>
                <span
                  className={`numerals text-sm ${s.best ? "text-gold" : "text-bone"}`}
                >
                  {s.result}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <footer className="results-actions">
        <div className="mx-auto flex w-full max-w-xl gap-3">{children}</div>
      </footer>
    </section>
  );
}

/** The same rays that surround the Aces. */
function Rays() {
  return (
    <svg viewBox="-100 -100 200 200" className="rays" aria-hidden="true">
      {Array.from({ length: 48 }, (_, i) => (
        <path
          key={i}
          d={`M0 ${i % 2 ? -72 : -66}V${i % 2 ? -82 : -96}`}
          transform={`rotate(${i * 7.5})`}
        />
      ))}
    </svg>
  );
}
