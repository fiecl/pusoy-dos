/**
 * Core types for Pusoy Dos.
 *
 * Rank order (low to high): 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2
 * Suit order (low to high): Clubs < Spades < Hearts < Diamonds
 */

export type Suit = 'C' | 'S' | 'H' | 'D';
export const SUITS: Suit[] = ['C', 'S', 'H', 'D'];
export const SUIT_RANK: Record<Suit, number> = { C: 1, S: 2, H: 3, D: 4 };
export const SUIT_SYMBOL: Record<Suit, string> = { C: '♣', S: '♠', H: '♥', D: '♦' };

export const RANKS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;
export type Rank = typeof RANKS[number];
export const RANK_LABEL: Record<number, string> = {
  3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2',
};

export interface Card {
  id: string;
  rank: number;
  suit: Suit;
  value: number;
}

export type ComboType =
  | 'single' | 'pair' | 'triple'
  | 'straight' | 'flush' | 'full_house'
  | 'four_kind' | 'straight_flush';

export interface Combo {
  type: ComboType;
  cards: Card[];
  rank: number;
}

export const FIVE_CARD_STRENGTH: Record<ComboType, number> = {
  single: 0, pair: 0, triple: 0,
  straight: 1, flush: 2, full_house: 3, four_kind: 4, straight_flush: 5,
};

export type Difficulty = 'easy' | 'medium' | 'hard';

/** When the round ends. */
export type EndMode = 'first' | 'last';

export interface PlayerTheme {
  primary: string;
  secondary: string;
  accent: string;
  initial: string;
}

export interface Player {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  hand: Card[];
  passed: boolean;
  theme: PlayerTheme;
  avatarUrl?: string;
}

export interface PublicPlayer {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  passed: boolean;
  theme: PlayerTheme;
  avatarUrl?: string;
}

export interface TrickEntry {
  playerId: number;
  combo: Combo;
}

export interface GameAction {
  playerId: number;
  action: 'play' | 'pass' | 'trick_end' | 'finish';
  combo: Combo | null;
  handSizeAfter: number;
  message: string;
}

export interface GameState {
  id: string;
  difficulty: Difficulty;
  endMode: EndMode;
  players: Player[];
  currentPlayer: number;
  currentCombo: Combo | null;
  currentComboOwner: number | null;
  trickHistory: TrickEntry[];
  playHistory: TrickEntry[];
  /** First player to empty their hand (the round winner). */
  winner: number | null;
  /** Players in the order they finished (emptied their hand). */
  finishers: number[];
  roundOver: boolean;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  actionLog: GameAction[];
}

export interface PublicGameState {
  id: string;
  difficulty: Difficulty;
  endMode: EndMode;
  you: Player;
  opponents: PublicPlayer[];
  currentPlayer: number;
  currentCombo: Combo | null;
  currentComboOwner: number | null;
  trickHistory: TrickEntry[];
  playHistory: TrickEntry[];
  winner: number | null;
  finishers: number[];
  roundOver: boolean;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  actionLog: GameAction[];
}

/* ---------- Match (rounds + scoring) ---------- */

export interface MatchConfig {
  difficulty: Difficulty;
  endMode: EndMode;
  rounds: number;  // 1..10
}

/** Points per finishing position. Index 0 = 1st place, etc. */
export const POINTS_BY_POSITION = [3, 2, 1, 0];

export interface RoundResult {
  round: number;
  finishers: number[];        // order of finish
  pointsThisRound: number[];  // per playerId
}

export interface Match {
  id: string;
  config: MatchConfig;
  currentRound: number;         // 1-indexed
  scores: number[];             // cumulative, per playerId
  roundResults: RoundResult[];
  game: GameState;              // active round
  matchOver: boolean;
  overallWinner: number | null;
  playerNames: string[];        // stable across rounds
  playerThemes: PlayerTheme[];
}

export interface PublicMatch {
  id: string;
  config: MatchConfig;
  currentRound: number;
  scores: number[];
  roundResults: RoundResult[];
  game: PublicGameState;
  matchOver: boolean;
  overallWinner: number | null;
  playerNames: string[];
  playerThemes: PlayerTheme[];
}
