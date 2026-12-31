import { Card, PlayerTheme } from '../game/types';

export type AscendMode = 'classic' | 'survival';
export type Difficulty = 'easy' | 'medium' | 'hard';

export type AscendComboType =
  | 'single' | 'pair' | 'triple' | 'four_kind'
  | 'straight' | 'flush' | 'full_house'
  | 'four_kicker' | 'straight_flush' | 'five_kind';

export interface AscendCombo {
  type: AscendComboType;
  cards: Card[];
  rank: number;
}

export const FIVE_CARD_STRENGTH: Record<AscendComboType, number> = {
  single: 0, pair: 0, triple: 0, four_kind: 0,
  straight: 1, flush: 2, full_house: 3,
  four_kicker: 4, straight_flush: 5, five_kind: 6,
};

/**
 * In the engine, player.id is the SEAT index (0..N-1) for the current round.
 * The match layer maps seat -> globalId for display continuity across rounds.
 */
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
  /** Present only in spectator mode (human qualified or eliminated). */
  hand?: Card[];
}

export interface AscendTrickEntry {
  playerId: number;
  combo: AscendCombo;
  reversed: boolean;
}

export type AscendActionType =
  | 'play' | 'pass' | 'trick_end'
  | 'finish'          // emptied hand (qualified in survival)
  | 'reversal'
  | 'elimination';    // ejected from the match (survival mode)

export interface AscendAction {
  playerId: number;         // seat index in the current game
  action: AscendActionType;
  combo: AscendCombo | null;
  handSizeAfter: number;
  message: string;
}

export interface AscendState {
  id: string;
  mode: AscendMode;
  difficulty: Difficulty;
  players: AscendPlayer[];      // only active players this round
  currentPlayer: number;        // seat index
  currentCombo: AscendCombo | null;
  currentComboOwner: number | null;
  reversalActive: boolean;
  trickHistory: AscendTrickEntry[];
  playHistory: AscendTrickEntry[];
  winner: number | null;        // first finisher (seat)
  finishers: number[];          // seat indices in finish order
  roundOver: boolean;
  mustIncludeLowest: boolean;
  message: string;
  turnCount: number;
  actionLog: AscendAction[];
  round: number;
  deckCount: number;
  /** True when human can't act on this state (qualified or eliminated). */
  spectatorMode?: boolean;
  humanEliminated?: boolean;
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
  playerCount: number;   // 2..17 (we cap at 17 for the implemented tier)
  rounds: number;        // classic only; survival auto-ends when 1 left
}

/** Penalty rate per card remaining (classic). */
export const PENALTY_RATES = [
  { min: 0, max: 0, rate: 0 },
  { min: 1, max: 5, rate: 1 },
  { min: 6, max: 9, rate: 2 },
  { min: 10, max: 12, rate: 3 },
  { min: 13, max: 13, rate: 4 },
];
export function computePenalty(cardsRemaining: number): number {
  const band = PENALTY_RATES.find(b => cardsRemaining >= b.min && cardsRemaining <= b.max);
  return band ? band.rate * cardsRemaining : 0;
}

export interface AscendRoundResult {
  round: number;
  // Classic-only:
  finishers?: number[];           // seat order
  cardsRemaining?: number[];      // per seat
  penaltyThisRound?: number[];    // per seat
  // Survival-only:
  survivingGlobalIds?: number[];  // globalIds who moved on
  eliminatedGlobalId?: number;    // globalId knocked out this round
  placement?: number;             // 1 = champion, playerCount = first out
}

/**
 * Match-level state. Stable identities (name/theme/avatar) are tracked by
 * globalId for the duration of the match. The current `game` only contains
 * the active players for the current round.
 */
export interface AscendMatch {
  id: string;
  config: AscendMatchConfig;
  currentRound: number;

  // Stable identities for every original player; index = globalId.
  playerNames: string[];
  playerThemes: PlayerTheme[];
  playerAvatars: (string | undefined)[];

  // Maps current game seat index -> globalId (so UI can look up stable name/avatar).
  seatToGlobal: number[];

  // Elimination order (survival mode); globalIds in order knocked out.
  eliminatedIds: number[];

  // Scores (classic only): cumulative penalty per globalId.
  scores: number[];

  roundResults: AscendRoundResult[];
  game: AscendState;

  matchOver: boolean;
  overallWinnerId: number | null;  // classic: lowest penalty; survival: champion

  // Survival-specific: placements by globalId (1 = champion, 17 = first out).
  placements: number[];

  // Visual layout order: displayOrder[i] = globalId to render at UI position i.
  // Position 0 is always the human (bottom). Other positions are shuffled
  // at match start so CPUs appear in a random arrangement.
  displayOrder: number[];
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
