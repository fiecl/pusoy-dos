import { Card, PlayerTheme } from './game.models';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type AscendMode = 'classic' | 'survival';

export type AscendComboType =
  | 'single' | 'pair' | 'triple' | 'four_kind'
  | 'straight' | 'flush' | 'full_house'
  | 'four_kicker' | 'straight_flush' | 'five_kind';

export interface AscendCombo {
  type: AscendComboType;
  cards: Card[];
  rank: number;
}

export interface AscendPlayer {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  hand: Card[];
  passed: boolean;
  theme: PlayerTheme;
  avatarUrl?: string;
  hasReversal: boolean;
}

export interface PublicAscendPlayer {
  id: number;
  name: string;
  isHuman: boolean;
  handSize: number;
  passed: boolean;
  theme: PlayerTheme;
  avatarUrl?: string;
  hasReversal: boolean;
  /** Present only in spectator mode. */
  hand?: Card[];
}

export interface AscendTrickEntry {
  playerId: number;
  combo: AscendCombo;
  reversed: boolean;
}

export type AscendActionType =
  | 'play' | 'pass' | 'trick_end'
  | 'finish' | 'reversal' | 'elimination';

export interface AscendAction {
  playerId: number;
  action: AscendActionType;
  combo: AscendCombo | null;
  handSizeAfter: number;
  message: string;
}

export interface PublicAscendState {
  id: string;
  mode: AscendMode;
  difficulty: Difficulty;
  you: AscendPlayer;
  opponents: PublicAscendPlayer[];
  currentPlayer: number;
  currentCombo: AscendCombo | null;
  currentComboOwner: number | null;
  reversalActive: boolean;
  trickHistory: AscendTrickEntry[];
  playHistory: AscendTrickEntry[];
  winner: number | null;
  finishers: number[];
  roundOver: boolean;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  actionLog: AscendAction[];
  round: number;
  deckCount: number;
  spectatorMode?: boolean;
  humanEliminated?: boolean;
}

export interface AscendMatchConfig {
  mode: AscendMode;
  difficulty: Difficulty;
  playerCount: number;
  rounds: number;
}

export interface AscendRoundResult {
  round: number;
  finishers?: number[];
  cardsRemaining?: number[];
  penaltyThisRound?: number[];
  survivingGlobalIds?: number[];
  eliminatedGlobalId?: number;
  placement?: number;
}

export interface PublicAscendMatch {
  id: string;
  config: AscendMatchConfig;
  currentRound: number;
  playerNames: string[];
  playerThemes: PlayerTheme[];
  playerAvatars: (string | undefined)[];
  seatToGlobal: number[];
  eliminatedIds: number[];
  scores: number[];
  roundResults: AscendRoundResult[];
  game: PublicAscendState;
  matchOver: boolean;
  overallWinnerId: number | null;
  placements: number[];
  displayOrder: number[];
  spectatorMode?: boolean;
  humanEliminated?: boolean;
}

export const ASCEND_COMBO_LABEL: Record<AscendComboType, string> = {
  single: 'Single', pair: 'Pair', triple: 'Triple',
  four_kind: 'Four of a Kind',
  straight: 'Straight', flush: 'Flush', full_house: 'Full House',
  four_kicker: 'Four + Kicker', straight_flush: 'Straight Flush',
  five_kind: 'Five of a Kind',
};

export function ascendPlayerName(state: PublicAscendState, seat: number): string {
  if (seat === 0) return state.you.name;
  return state.opponents.find(o => o.id === seat)?.name ?? `P${seat}`;
}

export function ordinal(n: number): string {
  if (n === 1) return '1st'; if (n === 2) return '2nd';
  if (n === 3) return '3rd'; return `${n}th`;
}
