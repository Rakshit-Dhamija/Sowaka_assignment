import {
  Card,
  DeckCountOption,
  DeclaredRank,
  PlayerProfile,
  STANDARD_RANKS,
  STANDARD_SUITS,
} from "@/types/game";

/**
 * Generates a 6-character uppercase room code excluding ambiguous characters (0, O, I, 1).
 */
export function generateRoomCode(length = 6): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Computes the optimal number of 52-card decks for a table so each player
 * receives roughly 8–15 cards (clamped between 1 and 6 decks).
 */
export function resolveDeckCount(
  option: DeckCountOption,
  playerCount: number
): number {
  if (option !== "auto") return option;
  if (playerCount <= 4) return 1; // 13 cards each for 4 players
  if (playerCount <= 7) return 2; // 15-17 cards each
  if (playerCount <= 11) return 3;
  if (playerCount <= 15) return 4;
  if (playerCount <= 20) return 5;
  return 6;
}

/**
 * Builds one or more standard 52-card decks, optionally including 2 Jokers per deck.
 */
export function buildDeck(deckCount: number, includeJokers: boolean): Card[] {
  const cards: Card[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of STANDARD_SUITS) {
      for (const rank of STANDARD_RANKS) {
        cards.push({
          id: `d${d}_${suit}_${rank}`,
          suit,
          rank,
          deckIndex: d,
        });
      }
    }
    if (includeJokers) {
      cards.push({
        id: `d${d}_joker_1`,
        suit: "joker",
        rank: "JOKER",
        deckIndex: d,
      });
      cards.push({
        id: `d${d}_joker_2`,
        suit: "joker",
        rank: "JOKER",
        deckIndex: d,
      });
    }
  }
  return cards;
}

/**
 * Fisher-Yates shuffle returning a new array.
 */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Deals cards evenly to the given player UIDs.
 * Any remainder cards start face-down in the center discard pile.
 */
export function dealCards(
  playerUids: string[],
  deckOption: DeckCountOption,
  includeJokers: boolean
): {
  hands: Record<string, Card[]>;
  centerPile: Card[];
  turnOrder: string[];
  deckCountUsed: number;
} {
  const deckCountUsed = resolveDeckCount(deckOption, playerUids.length);
  const deck = shuffle(buildDeck(deckCountUsed, includeJokers));
  const turnOrder = shuffle([...playerUids]);

  const hands: Record<string, Card[]> = {};
  for (const uid of turnOrder) {
    hands[uid] = [];
  }

  const perPlayer = Math.floor(deck.length / turnOrder.length);
  const totalDealt = perPlayer * turnOrder.length;

  for (let i = 0; i < totalDealt; i++) {
    const uid = turnOrder[i % turnOrder.length];
    hands[uid].push(deck[i]);
  }

  // Sort each player's hand by rank order for easy thumb scanning
  for (const uid of turnOrder) {
    hands[uid] = sortHand(hands[uid]);
  }

  const centerPile = deck.slice(totalDealt);

  return {
    hands,
    centerPile,
    turnOrder,
    deckCountUsed,
  };
}

const RANK_ORDER: Record<string, number> = {
  A: 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
  JOKER: 14,
};

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    const diff = (RANK_ORDER[a.rank] ?? 99) - (RANK_ORDER[b.rank] ?? 99);
    if (diff !== 0) return diff;
    return a.suit.localeCompare(b.suit);
  });
}

/**
 * Evaluates a bluff challenge.
 * Returns true if the active player LIED (at least one card does not match declaredRank).
 * Jokers act as wild cards when includeJokers is enabled.
 */
export function evaluateBluff(
  playedCards: Card[],
  declaredRank: DeclaredRank,
  includeJokers: boolean
): boolean {
  for (const card of playedCards) {
    if (includeJokers && card.rank === "JOKER") {
      continue;
    }
    if (card.rank !== declaredRank) {
      return true; // It's a LIE
    }
  }
  return false; // Truth!
}

/**
 * Returns the next active player UID in turn order, skipping players who have already won.
 */
export function getNextTurnUid(
  turnOrder: string[],
  currentUid: string,
  winners: string[]
): string | null {
  const active = turnOrder.filter((uid) => !winners.includes(uid));
  if (active.length === 0) return null;

  const idx = turnOrder.indexOf(currentUid);
  if (idx === -1) return active[0];

  for (let offset = 1; offset <= turnOrder.length; offset++) {
    const candidate = turnOrder[(idx + offset) % turnOrder.length];
    if (!winners.includes(candidate)) {
      return candidate;
    }
  }
  return active[0];
}

/**
 * Splits players into balanced Tournament pods of 4–6 players.
 * For small groups (<= 6), returns a single pod.
 */
export function createTournamentPods(playerUids: string[]): string[][] {
  const shuffled = shuffle([...playerUids]);
  const n = shuffled.length;

  if (n <= 6) {
    return [shuffled];
  }

  // Choose pod count so each pod has 4–6 players where possible
  const podCount = Math.max(2, Math.ceil(n / 6));
  const pods: string[][] = Array.from({ length: podCount }, () => []);

  shuffled.forEach((uid, idx) => {
    pods[idx % podCount].push(uid);
  });

  return pods;
}

/**
 * Selects the next earliest-joined online player to inherit room leadership.
 */
export function findNextLeader(
  players: Record<string, PlayerProfile> | undefined,
  excludedUid: string
): string | null {
  if (!players) return null;

  const candidates = Object.values(players)
    .filter((p) => p.uid !== excludedUid && !p.isSpectator && p.online)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  if (candidates.length > 0) {
    return candidates[0].uid;
  }

  // Fallback to earliest joined even if offline
  const anyCandidates = Object.values(players)
    .filter((p) => p.uid !== excludedUid && !p.isSpectator)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  return anyCandidates.length > 0 ? anyCandidates[0].uid : null;
}

/**
 * Formats a rank/suit for display in UI.
 */
export function getSuitSymbol(suit: Card["suit"]): string {
  switch (suit) {
    case "spades":
      return "♠";
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
    case "clubs":
      return "♣";
    case "joker":
      return "★";
  }
}

export function isRedSuit(suit: Card["suit"]): boolean {
  return suit === "hearts" || suit === "diamonds";
}
