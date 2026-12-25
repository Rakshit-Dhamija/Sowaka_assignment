export type Suit = "spades" | "hearts" | "diamonds" | "clubs" | "joker";

export type Rank =
  | "A"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10"
  | "J"
  | "Q"
  | "K"
  | "JOKER";

export type DeclaredRank = Exclude<Rank, "JOKER">;

export const STANDARD_RANKS: DeclaredRank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

export const STANDARD_SUITS: Exclude<Suit, "joker">[] = [
  "spades",
  "hearts",
  "diamonds",
  "clubs",
];

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  deckIndex: number;
}

export type GameMode = "classic" | "tournament";

export type DeckCountOption = "auto" | 1 | 2 | 3 | 4 | 5 | 6;

export type GamePhase =
  | "lobby"
  | "dealing"
  | "playing"
  | "challenge_window"
  | "reveal"
  | "finished";

export type TableTheme = "emerald" | "navy" | "crimson" | "midnight";
/** What a room looks like until its leader picks something else. */
export const DEFAULT_TABLE_THEME: TableTheme = "crimson";

export interface RoomConfig {
  maxParticipants: number; // 3..64
  mode: GameMode;
  deckCount: DeckCountOption;
  includeJokers: boolean;
  turnDurationSec?: number; // 0, 10, 15, 20, 30, 45
  tableTheme?: TableTheme;
}

export interface RoomMeta {
  code: string;
  leaderUid: string;
  createdAt: number;
  status: GamePhase;
  roundNumber: number;
  finalWinnerUid?: string | null;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  email?: string;
  online: boolean;
  joinedAt: number;
  lastSeen: number;
  tableId?: string | null;
  eliminated?: boolean;
  isSpectator?: boolean;
}

export interface LastPlay {
  playerUid: string;
  playerName: string;
  declaredRank: DeclaredRank;
  cardCount: number;
  cards: Card[]; // Hidden from UI until reveal phase
  playedAt: number;
}

export interface ChallengeLock {
  challengerUid: string | null;
  challengerName: string | null;
  challengedAt: number | null;
}

export interface RevealResult {
  declaredRank: DeclaredRank;
  playedCards: Card[];
  activePlayerUid: string;
  activePlayerName: string;
  challengerUid: string;
  challengerName: string;
  wasLie: boolean;
  loserUid: string;
  loserName: string;
  nextStarterUid: string;
  pileSizePickedUp: number;
  resolvedAt: number;
}

export interface TableState {
  tableId: string;
  podIndex: number;
  phase: GamePhase;
  turnOrder: string[];
  activeTurnUid: string | null;
  lastPlayerUid: string | null; // Last player who actually placed cards
  targetRank: DeclaredRank | null;
  consecutivePasses: number;
  centerPileCount: number;
  turnExpiresAt: number | null;
  challengeExpiresAt: number | null;
  revealExpiresAt: number | null;
  winners: string[]; // First 2 advance in tournament mode
  advanceCount: number; // 1 for classic/final, 2 for tournament pods
  finishedAt?: number | null;
  lastReveal?: RevealResult | null;
  pendingWinUid?: string | null;
}

export interface TableData {
  state: TableState;
  centerPile?: Card[];
  lastPlay?: LastPlay | null;
  challengeLock?: ChallengeLock | null;
  playerCardCounts?: Record<string, number>;
  privateHands?: Record<string, Card[]>;
}

export interface TournamentState {
  roundNumber: number;
  podIds: string[];
  advancingUids: string[];
  eliminatedUids: string[];
  championUid: string | null;
  roundComplete: boolean;
}

export interface Reaction {
  id: string;
  uid: string;
  displayName: string;
  emoji: string;
  createdAt: number;
  tableId?: string | null;
}

export interface RoomData {
  meta: RoomMeta;
  config: RoomConfig;
  players?: Record<string, PlayerProfile>;
  spectators?: Record<string, PlayerProfile>;
  tables?: Record<string, TableData>;
  tournament?: TournamentState;
  reactions?: Record<string, Reaction>;
}

export const TURN_DURATION_MS = 20_000;
export const AUTO_PASS_GRACE_MS = 5_000;
export const CHALLENGE_WINDOW_MS = 5_000;
export const REVEAL_DURATION_MS = 4_000;
export const MIN_PLAYERS_TO_START = 3;
export const MIN_MAX_PARTICIPANTS = 3;
export const MAX_MAX_PARTICIPANTS = 64;
export const MAX_CARDS_PER_PLAY = 4;
