export type Suit = 'C' | 'S' | 'H' | 'D';

export type ComboType =
  | 'single' | 'pair' | 'triple'
  | 'straight' | 'flush' | 'full_house'
  | 'four_kind' | 'straight_flush';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Card {
  id: string;
  rank: number;
  suit: Suit;
  value: number;
}

export interface Combo {
  type: ComboType;
  cards: Card[];
  rank: number;
}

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

export type ActionType = 'play' | 'pass' | 'trick_end';

export interface GameAction {
  playerId: number;
  action: ActionType;
  combo: Combo | null;
  handSizeAfter: number;
  message: string;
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

export const SUIT_SYMBOL: Record<Suit, string> = {
  C: '♣', S: '♠', H: '♥', D: '♦',
};

export const RANK_LABEL: Record<number, string> = {
  3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2',
};

export const COMBO_LABEL: Record<ComboType, string> = {
  single: 'Single',
  pair: 'Pair',
  triple: 'Triple',
  straight: 'Straight',
  flush: 'Flush',
  full_house: 'Full House',
  four_kind: 'Bomb',
  straight_flush: 'Straight Flush',
};

export function playerName(state: PublicGameState, pid: number): string {
  if (pid === 0) return state.you.name;
  return state.opponents.find(o => o.id === pid)?.name ?? `Player ${pid}`;
}

export function playerTheme(state: PublicGameState, pid: number): PlayerTheme | null {
  if (pid === 0) return state.you.theme;
  return state.opponents.find(o => o.id === pid)?.theme ?? null;
}
