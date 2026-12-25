import type { ReactNode } from "react";

export type Reaction =
  "accusing" | "suspicious" | "innocent" | "laughing" | "shocked" | "facepalm";

/** Theatre masks for reactions, on a 48 by 48 grid. */
const FACES: Record<Reaction, ReactNode> = {
  suspicious: (
    <>
      <path d="M11 18l10 3M37 14l-10 5" />
      <path d="M12 23h9M27 23h9" />
      <path d="M18 34h10l3-2" />
    </>
  ),
  laughing: (
    <>
      <path d="M11 21c2-4 7-4 9 0M28 21c2-4 7-4 9 0" />
      <path d="M14 28h20c0 7-4 11-10 11s-10-4-10-11z" fill="currentColor" />
    </>
  ),
  shocked: (
    <>
      <path d="M11 12l8-2M37 12l-8-2" />
      <circle cx="16" cy="20" r="4" />
      <circle cx="32" cy="20" r="4" />
      <ellipse cx="24" cy="34" rx="4" ry="6" fill="currentColor" />
    </>
  ),
  innocent: (
    <>
      <path d="M11 14c3-3 6-3 8-1M37 14c-3-3-6-3-8-1" />
      <circle cx="16" cy="21" r="3.500" fill="currentColor" />
      <circle cx="32" cy="21" r="3.500" fill="currentColor" />
      <path d="M20 33c2 2 6 2 8 0" />
    </>
  ),
  accusing: (
    <>
      <path d="M10 14l11 6M38 14l-11 6" />
      <circle cx="16" cy="23" r="2.200" fill="currentColor" />
      <circle cx="32" cy="23" r="2.200" fill="currentColor" />
      <path d="M15 36c4-6 14-6 18 0" />
    </>
  ),
  facepalm: (
    <>
      <path d="M15 37c5-3 13-3 18 0" />
      <path
        d="M8 23c6-5 9-9 11-14M12 28c7-5 12-11 15-18M17 30c7-4 13-10 17-17M23 30c6-3 11-7 15-12"
        strokeWidth="4.500"
      />
    </>
  ),
};

export const REACTIONS: readonly (readonly [Reaction, string])[] = [
  ["accusing", "Liar!"],
  ["suspicious", "Hmm."],
  ["innocent", "Who, me?"],
  ["laughing", "Ha!"],
  ["shocked", "What?!"],
  ["facepalm", "Oh no."],
];
export const REACTION_WORDS = Object.fromEntries(REACTIONS) as Record<
  Reaction,
  string
>;

export function Face({
  reaction,
  className,
}: {
  reaction: Reaction;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.600"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M4 5c13 3 27 3 40 0v18c0 12-10 19-20 22C14 42 4 35 4 23z"
        strokeWidth="2"
        opacity=".55"
      />
      {FACES[reaction]}
    </svg>
  );
}
