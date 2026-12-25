import type { ReactNode } from "react";

export type MaskName =
  | "fox"
  | "raven"
  | "owl"
  | "wolf"
  | "hare"
  | "cat"
  | "stag"
  | "moth"
  | "lion"
  | "goat";

/**
 * Masks, because everyone at this table is wearing one. Cut from flat facets,
 * on a 100 by 100 grid, with the eyes left as holes.
 */
const HOLE = "#120b0c";

const MASKS: Record<MaskName, ReactNode> = {
  fox: (
    <>
      <path
        d="M14 14L40 34L50 30L60 34L86 14L80 52L50 90L20 52Z"
        fill="#b4501f"
      />
      <path d="M14 14L40 34L24 46Z" fill="#7d3213" />
      <path d="M86 14L60 34L76 46Z" fill="#7d3213" />
      <path d="M20 52L42 58L50 90ZM80 52L58 58L50 90Z" fill="#f0e2cb" />
      <path d="M42 58L50 34L58 58L50 90Z" fill="#cf6a2c" />
      <path d="M45 82L55 82L50 91Z" fill={HOLE} />
      <path d="M27 48L42 54L33 57ZM73 48L58 54L67 57Z" fill={HOLE} />
    </>
  ),
  raven: (
    <>
      <path
        d="M50 8L78 20L86 46L68 62L50 96L32 62L14 46L22 20Z"
        fill="#2c3040"
      />
      <path d="M50 8L78 20L62 34L50 30L38 34L22 20Z" fill="#434a61" />
      <path d="M22 20L38 34L14 46ZM78 20L62 34L86 46Z" fill="#1d202c" />
      <path d="M50 42L60 56L50 96L40 56Z" fill="#c2a062" />
      <path d="M50 42L60 56L50 96Z" fill="#8f733f" />
      <path d="M24 43L41 45L32 53ZM76 43L59 45L68 53Z" fill="#d9c08c" />
      <circle cx="33" cy="47" r="2.600" fill={HOLE} />
      <circle cx="67" cy="47" r="2.600" fill={HOLE} />
    </>
  ),
  owl: (
    <>
      <path
        d="M14 10L36 22H64L86 10L84 58L66 86L50 92L34 86L16 58Z"
        fill="#7a5a37"
      />
      <path
        d="M14 10L36 22L50 44L64 22L86 10L74 34L50 52L26 34Z"
        fill="#4e371f"
      />
      <circle cx="33" cy="48" r="17" fill="#e6d3ae" />
      <circle cx="67" cy="48" r="17" fill="#e6d3ae" />
      <circle cx="33" cy="48" r="9" fill={HOLE} />
      <circle cx="67" cy="48" r="9" fill={HOLE} />
      <path
        d="M33 39A9 9 0 0 1 42 48H33ZM67 39A9 9 0 0 1 76 48H67Z"
        fill="#c8963e"
      />
      <path d="M50 50L58 62L50 76L42 62Z" fill="#d09a45" />
      <path
        d="M38 78L50 84L62 78M42 86L50 90L58 86"
        fill="none"
        stroke="#4e371f"
        strokeWidth="3"
      />
    </>
  ),
  wolf: (
    <>
      <path
        d="M20 8L38 28H62L80 8L88 50L72 66L62 90H38L28 66L12 50Z"
        fill="#6d7077"
      />
      <path d="M20 8L38 28L26 42ZM80 8L62 28L74 42Z" fill="#3e4047" />
      <path d="M38 28H62L56 60H44Z" fill="#8c9098" />
      <path
        d="M12 50L36 58L38 90L28 66ZM88 50L64 58L62 90L72 66Z"
        fill="#c9c6c0"
      />
      <path d="M44 60H56L62 90H38Z" fill="#dedad1" />
      <path d="M42 74H58L54 84H46Z" fill={HOLE} />
      <path d="M24 45L42 52L34 56ZM76 45L58 52L66 56Z" fill={HOLE} />
    </>
  ),
  hare: (
    <>
      <path
        d="M30 2L42 8L46 42H34L24 20ZM70 2L58 8L54 42H66L76 20Z"
        fill="#d9cbb3"
      />
      <path
        d="M33 10L39 14L42 40H38L30 20ZM67 10L61 14L58 40H62L70 20Z"
        fill="#b57f72"
      />
      <path d="M32 38H68L80 58L66 84L50 94L34 84L20 58Z" fill="#e8dcc5" />
      <path
        d="M32 38L42 62L34 84L20 58ZM68 38L58 62L66 84L80 58Z"
        fill="#c9b998"
      />
      <path d="M45 74H55L50 80Z" fill="#9a5a4e" />
      <path
        d="M50 80V88M50 88L44 90M50 88L56 90"
        stroke="#7a6a50"
        strokeWidth="2"
        fill="none"
      />
      <path d="M26 56L40 58L32 65ZM74 56L60 58L68 65Z" fill={HOLE} />
    </>
  ),
  cat: (
    <>
      <path
        d="M16 12L38 28H62L84 12L88 54L70 82L50 90L30 82L12 54Z"
        fill="#26222a"
      />
      <path d="M22 24L36 32L24 44ZM78 24L64 32L76 44Z" fill="#6f3d4a" />
      <path d="M38 28H62L50 60Z" fill="#3a343f" />
      <path
        d="M20 50Q32 40 44 54Q32 62 20 50ZM80 50Q68 40 56 54Q68 62 80 50Z"
        fill="#c9a24b"
      />
      <path
        d="M32 45Q35 51 32 58Q29 51 32 45ZM68 45Q71 51 68 58Q65 51 68 45Z"
        fill={HOLE}
      />
      <path d="M45 66H55L50 72Z" fill="#b06a74" />
      <path
        d="M50 72V77M50 77Q44 82 39 78M50 77Q56 82 61 78"
        stroke="#8b7f86"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M8 64L30 67M8 74L31 72M92 64L70 67M92 74L69 72"
        stroke="#8b7f86"
        strokeWidth="1.400"
      />
    </>
  ),
  stag: (
    <>
      <path
        d="M38 36L30 24L14 20L10 6M30 24L28 6M62 36L70 24L86 20L90 6M70 24L72 6M20 21L12 28M80 21L88 28"
        stroke="#c6a876"
        strokeWidth="5"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M12 42L34 42L36 54ZM88 42L66 42L64 54Z" fill="#6b4527" />
      <path d="M36 34H64L70 52L60 90L50 96L40 90L30 52Z" fill="#93613a" />
      <path d="M44 34H56L58 70H42Z" fill="#b57f51" />
      <path d="M42 70H58L60 90L50 96L40 90Z" fill="#ead9bb" />
      <path d="M44 80H56L52 88H48Z" fill={HOLE} />
      <path d="M32 52L43 56L36 61ZM68 52L57 56L64 61Z" fill={HOLE} />
    </>
  ),
  moth: (
    <>
      <path
        d="M46 30Q38 10 20 8M54 30Q62 10 80 8"
        stroke="#c9b48c"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M46 34L6 24L10 58L34 64L22 90L44 80L50 62Z" fill="#8d7466" />
      <path d="M54 34L94 24L90 58L66 64L78 90L56 80L50 62Z" fill="#8d7466" />
      <path d="M46 34L6 24L30 44ZM54 34L94 24L70 44Z" fill="#b79c86" />
      <path d="M34 64L22 90L44 80ZM66 64L78 90L56 80Z" fill="#5f4b45" />
      <circle cx="28" cy="47" r="9" fill="#e2c891" />
      <circle cx="72" cy="47" r="9" fill="#e2c891" />
      <circle cx="28" cy="47" r="5" fill={HOLE} />
      <circle cx="72" cy="47" r="5" fill={HOLE} />
      <path d="M50 26L57 36L55 78L50 88L45 78L43 36Z" fill="#e3d4bd" />
      <path
        d="M44 48H56M44 57H56M45 66H55M45 75H55"
        stroke="#8d7466"
        strokeWidth="2.200"
      />
    </>
  ),
  lion: (
    <>
      <path
        d="M50 2L64 10L82 10L86 28L98 44L88 60L88 78L70 84L50 98L30 84L12 78L12 60L2 44L14 28L18 10L36 10Z"
        fill="#8a4a1c"
      />
      <path
        d="M50 12L74 22L84 46L74 72L50 86L26 72L16 46L26 22Z"
        fill="#b56d28"
      />
      <path d="M32 30H68L74 52L62 76L50 82L38 76L26 52Z" fill="#dda54e" />
      <path d="M43 30H57L60 62H40Z" fill="#efc479" />
      <path d="M40 62H60L50 72Z" fill="#5c2c18" />
      <path
        d="M50 72V77M50 77L42 80M50 77L58 80"
        stroke="#5c2c18"
        strokeWidth="2.400"
        fill="none"
      />
      <path d="M29 47L43 51L34 56ZM71 47L57 51L66 56Z" fill={HOLE} />
    </>
  ),
  goat: (
    <>
      <path
        d="M40 32Q34 10 14 10Q4 14 8 32Q12 22 20 24Q28 26 32 40ZM60 32Q66 10 86 10Q96 14 92 32Q88 22 80 24Q72 26 68 40Z"
        fill="#8d8069"
      />
      <path d="M10 44L32 42L34 54ZM90 44L68 42L66 54Z" fill="#a99a82" />
      <path d="M36 30H64L70 50L60 80L50 86L40 80L30 50Z" fill="#d8cdb8" />
      <path d="M44 30H56L57 66H43Z" fill="#efe7d6" />
      <path d="M44 82L50 98L56 82L50 86Z" fill="#efe7d6" />
      <path
        d="M43 72L50 76L57 72"
        stroke="#6d5f4a"
        strokeWidth="2.600"
        fill="none"
      />
      <path d="M30 49H44V56H33ZM70 49H56V56H67Z" fill="#c8a24f" />
      <path d="M33 51H42V54H33ZM67 51H58V54H67Z" fill={HOLE} />
    </>
  ),
};

const MASK_NAMES = Object.keys(MASKS) as MaskName[];

export function Mask({
  mask,
  className,
}: {
  mask: MaskName;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {MASKS[mask]}
    </svg>
  );
}

/**
 * Gives everyone in a room a mask. It is worked out from who joined and when, so
 * every phone shows the same one without storing anything. Masks only repeat
 * once all of them are taken.
 */
export function assignMasks(
  players: Record<string, { joinedAt?: number }> | undefined
): Record<string, MaskName> {
  const order = Object.entries(players ?? {}).sort(
    ([a, p], [b, q]) =>
      (p?.joinedAt ?? 0) - (q?.joinedAt ?? 0) || a.localeCompare(b)
  );
  const given: Record<string, MaskName> = {};
  let free = [...MASK_NAMES];
  for (const [uid] of order) {
    if (free.length === 0) free = [...MASK_NAMES];
    let hash = 0;
    for (const char of uid) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    given[uid] = free.splice(hash % free.length, 1)[0];
  }
  return given;
}
