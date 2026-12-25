import type { PlainSuit } from "./suits";

export type CourtRank = "J" | "Q" | "K";

interface Palette {
  main: string;
  deep: string;
  gold: string;
  skin: string;
  line: string;
}

const RED: Palette = {
  main: "#a8182f",
  deep: "#5b0d1c",
  gold: "#c39a55",
  skin: "#f0dcc0",
  line: "#2a1216",
};
const BLACK: Palette = {
  main: "#2b2a33",
  deep: "#15141a",
  gold: "#c39a55",
  skin: "#f0dcc0",
  line: "#15141a",
};

/**
 * The upper half of a court card. The lower half is the same drawing turned
 * upside down. All three are hiding something: the Jack one eye, the Queen her
 * mouth, and the King looks the other way.
 */
export function Court({ rank, suit }: { rank: CourtRank; suit: PlainSuit }) {
  const p = suit === "hearts" || suit === "diamonds" ? RED : BLACK;
  const id = `half-${rank}-${suit}`;
  return (
    <g>
      <rect
        x="47"
        y="35"
        width="156"
        height="280"
        rx="3"
        fill="#f7efdf"
        stroke={p.line}
        strokeWidth="1.6"
      />
      <clipPath id={id}>
        <path d="M47 35H203V160L47 190Z" />
      </clipPath>
      {[0, 180].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 125 175)`}>
          <g clipPath={`url(#${id})`} strokeLinejoin="round">
            {rank === "K" ? (
              <King {...p} />
            ) : rank === "Q" ? (
              <Queen {...p} />
            ) : (
              <Jack {...p} />
            )}
          </g>
        </g>
      ))}
      <path d="M47 190L203 160" stroke={p.line} strokeWidth="1.6" />
    </g>
  );
}

function Shoulders({ main, deep, gold, line }: Palette) {
  return (
    <g stroke={line} strokeWidth="1.4">
      <path d="M47 158Q58 136 96 131H154Q192 136 203 158V200H47Z" fill={main} />
      <path d="M47 172Q60 150 84 141L98 200H47Z" fill={deep} />
      <path d="M203 172Q190 150 166 141L152 200H203Z" fill={deep} />
      <path
        d="M98 131L125 176L152 131L163 137L130 200H120L87 137Z"
        fill={gold}
      />
      <g fill={deep} stroke="none">
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx={101 + i * 6.4} cy={144 + i * 11} r="2" />
            <circle cx={149 - i * 6.4} cy={144 + i * 11} r="2" />
          </g>
        ))}
      </g>
    </g>
  );
}

function King(p: Palette) {
  const { main, deep, gold, skin, line } = p;
  return (
    <>
      <Shoulders {...p} />
      <g stroke={line} strokeWidth="1.4">
        <path
          d="M88 84H162V128Q156 142 147 138V88H103V138Q94 142 88 128Z"
          fill={deep}
        />
        <path
          d="M101 82H149V122Q147 141 125 141Q103 141 101 122Z"
          fill={skin}
        />
        <path
          d="M101 116Q112 111 125 118Q138 111 149 116V128Q144 158 125 164Q106 158 101 128Z"
          fill={deep}
        />
        <path
          d="M116 124Q125 129 134 124Q130 131 125 131Q120 131 116 124Z"
          fill={main}
        />
        <path
          d="M84 84L78 50L99 65L110 42L125 61L140 42L151 65L172 50L166 84Z"
          fill={gold}
        />
        <path d="M84 84H166V74H82Z" fill={main} />
        <circle cx="78" cy="49" r="4.500" fill={main} />
        <circle cx="110" cy="42" r="4.500" fill={main} />
        <circle cx="140" cy="42" r="4.500" fill={main} />
        <circle cx="172" cy="49" r="4.500" fill={main} />
      </g>
      <g fill="none" stroke={line} strokeWidth="1.8" strokeLinecap="round">
        <path d="M106 92Q112 88 119 92M131 92Q138 88 144 92" />
        <path
          d="M107 100Q113 95 119 100Q113 103 107 100ZM131 100Q137 95 143 100Q137 103 131 100Z"
          strokeWidth="1.2"
        />
        <path d="M126 98L121 112H128" strokeWidth="1.4" />
      </g>
      <circle cx="117" cy="99.500" r="2.300" fill={line} />
      <circle cx="141" cy="99.500" r="2.300" fill={line} />
    </>
  );
}

function Queen(p: Palette) {
  const { main, deep, gold, skin, line } = p;
  const ribs = [-62, -41, -20.5, 0, 20.5, 41, 62];
  return (
    <>
      <Shoulders {...p} />
      <g stroke={line} strokeWidth="1.4">
        <path
          d="M89 86Q90 60 125 58Q160 60 161 86Q166 118 158 140Q146 146 143 132H107Q104 146 92 140Q84 118 89 86Z"
          fill={deep}
        />
        <path
          d="M103 88Q106 76 125 74Q144 76 147 88V112Q143 137 125 140Q107 137 103 112Z"
          fill={skin}
        />
        <path
          d="M94 74Q109 58 125 58Q141 58 156 74L160 52L144 60L138 44L125 56L112 44L106 60L90 52Z"
          fill={gold}
        />
        <circle cx="125" cy="66" r="4" fill={main} />
        <circle cx="109" cy="68" r="2.800" fill={main} />
        <circle cx="141" cy="68" r="2.800" fill={main} />
      </g>
      <g fill="none" stroke={line} strokeWidth="1.8" strokeLinecap="round">
        <path d="M107 91Q113 86 120 90M130 90Q137 86 143 91" />
        <path
          d="M108 100Q114 94 120 100Q114 103 108 100ZM130 100Q136 94 142 100Q136 103 130 100Z"
          strokeWidth="1.2"
        />
      </g>
      <circle cx="114" cy="98.800" r="2.400" fill={line} />
      <circle cx="136" cy="98.800" r="2.400" fill={line} />
      {/* The fan. */}
      <g stroke={line} strokeWidth="1.2">
        <path d="M125 168L83 135Q92 111 125 108Q158 111 167 135Z" fill={main} />
        {ribs.map((a) => (
          <path
            key={a}
            d="M125 168V109"
            transform={`rotate(${a * 0.8} 125 168)`}
            stroke={gold}
          />
        ))}
        <path
          d="M92 142Q101 122 125 119Q149 122 158 142"
          fill="none"
          stroke={gold}
          strokeWidth="1.8"
        />
        <circle cx="125" cy="168" r="4" fill={gold} />
      </g>
    </>
  );
}

function Jack(p: Palette) {
  const { main, deep, gold, skin, line } = p;
  return (
    <>
      <Shoulders {...p} />
      <g stroke={line} strokeWidth="1.4">
        <path
          d="M92 84H158V126Q153 137 146 131V90H104V131Q97 137 92 126Z"
          fill={gold}
        />
        <path
          d="M103 80H147V114Q144 139 125 142Q106 139 103 114Z"
          fill={skin}
        />
        <path
          d="M84 83Q80 58 108 54Q142 48 163 62Q172 70 166 83Q125 73 84 83Z"
          fill={main}
        />
        <path d="M84 83Q125 72 166 83L165 90Q125 80 85 90Z" fill={deep} />
        <path
          d="M150 62Q158 34 186 40Q180 46 184 50Q174 50 176 57Q166 56 160 66Z"
          fill={gold}
        />
        <path d="M153 64Q164 46 180 43" fill="none" />
        {/* The mask over one eye. */}
        <path
          d="M124 90Q136 85 149 90V103Q142 111 133 107Q126 104 124 97Z"
          fill={deep}
        />
        <path d="M147 92L158 88" strokeWidth="2.200" />
      </g>
      <g fill="none" stroke={line} strokeWidth="1.8" strokeLinecap="round">
        <path d="M107 93Q112 88 118 91" />
        <path d="M107 101Q113 95 119 101Q113 104 107 101Z" strokeWidth="1.2" />
        <path d="M122 104L119 115H125" strokeWidth="1.4" />
        <path d="M115 125Q124 129 135 121" strokeWidth="1.8" />
      </g>
      <circle cx="115" cy="100" r="2.400" fill={line} />
    </>
  );
}
