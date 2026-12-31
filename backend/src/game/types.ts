/**
 * Core types for Pusoy Dos.
 *
 * Rank order (low to high): 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2
 * Suit order (low to high): Clubs < Spades < Hearts < Diamonds
 *   (per user's house rule: diamonds is the highest suit)
 *
 * Lowest card in deck  = 3 of Clubs
 * Highest card in deck = 2 of Diamonds
 */

export type Suit = 'C' | 'S' | 'H' | 'D';

export const SUITS: Suit[] = ['C', 'S', 'H', 'D'];

export const SUIT_RANK: Record<Suit, number> = {
  C: 1, S: 2, H: 3, D: 4,
};

export const SUIT_SYMBOL: Record<Suit, string> = {
  C: '♣', S: '♠', H: '♥', D: '♦',
};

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

/** Visual theme for a player avatar — pure UI metadata. */
export interface PlayerTheme {
  primary: string;   // main gradient top
  secondary: string; // main gradient bottom
  accent: string;    // highlight ring color
  initial: string;   // single letter shown in avatar
}

export interface Player {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  hand: Card[];
  passed: boolean;
  theme: PlayerTheme;
}

export interface PublicPlayer {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  passed: boolean;
  theme: PlayerTheme;
}

export interface TrickEntry {
  playerId: number;
  combo: Combo;
}

/** A single step in a per-request action log. */
export interface GameAction {
  playerId: number;
  action: 'play' | 'pass' | 'trick_end';
  combo: Combo | null;         // null for pass / trick_end
  handSizeAfter: number;       // player's hand size after action
  message: string;             // short human-readable description
}

export interface GameState {
  id: string;
  difficulty: Difficulty;
  players: Player[];
  currentPlayer: number;
  currentCombo: Combo | null;
  currentComboOwner: number | null;
  trickHistory: TrickEntry[];
  playHistory: TrickEntry[];
  winner: number | null;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  /** Actions taken since the last API response. Reset per request. */
  actionLog: GameAction[];
}

export interface PublicGameState {
  id: string;
  difficulty: Difficulty;
  you: Player;
  opponents: PublicPlayer[];
  currentPlayer: number;
  currentCombo: Combo | null;
  currentComboOwner: number | null;
  trickHistory: TrickEntry[];
  playHistory: TrickEntry[];
  winner: number | null;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  actionLog: GameAction[];
}
