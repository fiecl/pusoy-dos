import { v4 as uuid } from 'uuid';
import { buildMultiDeck, dealHands, findLowestHolder, isLowestCard, shuffle } from '../game/deck';
import { PlayerTheme } from '../game/types';
import {
  AscendAction, AscendCombo, AscendMode, AscendPlayer, AscendState,
  AscendTrickEntry, Difficulty, PublicAscendState,
} from './types';
import { beats, identifyCombo } from './combos';

export function defaultPlayerThemes(): PlayerTheme[] {
  return [{ primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: 'Y' }];
}

export interface CreateAscendOptions {
  mode: AscendMode;
  difficulty: Difficulty;
  round: number;
  names: string[];       // index = seat; len = playerCount
  themes: PlayerTheme[];
  avatars?: (string | undefined)[];
  deckCount: number;
}

export function createAscendGame(opts: CreateAscendOptions): AscendState {
  const N = opts.names.length;
  const deck = shuffle(buildMultiDeck(opts.deckCount));
  const hands = dealHands(deck, N, 13);
  const anyoneHasLowest = hands.some(h => h.some(isLowestCard));
  const starter = anyoneHasLowest
    ? findLowestHolder(hands)
    : Math.floor(Math.random() * N);

  const avatars = opts.avatars ?? Array(N).fill(undefined);

  const players: AscendPlayer[] = hands.map((hand, i) => ({
    id: i,
    name: opts.names[i] ?? `P${i}`,
    isHuman: i === 0,
    handSize: hand.length,
    hand,
    passed: false,
    theme: opts.themes[i],
    avatarUrl: avatars[i],
    hasReversal: true,
  }));

  return {
    id: uuid(),
    mode: opts.mode,
    difficulty: opts.difficulty,
    players,
    currentPlayer: starter,
    currentCombo: null,
    currentComboOwner: null,
    reversalActive: false,
    trickHistory: [],
    playHistory: [],
    winner: null,
    finishers: [],
    roundOver: false,
    mustIncludeLowest: anyoneHasLowest,
    message: anyoneHasLowest
      ? `${players[starter].name} starts (holds 3♣).`
      : `${players[starter].name} leads (reserve holds the 3♣).`,
    turnCount: 0,
    actionLog: [],
    round: opts.round,
    deckCount: opts.deckCount,
  };
}

export class AscendError extends Error {
  constructor(msg: string) { super(msg); }
}

export function clearActionLog(state: AscendState): void {
  state.actionLog = [];
}

export function playCards(
  state: AscendState,
  playerId: number,
  cardIds: string[],
  useReversal = false,
): AscendState {
  if (state.roundOver) throw new AscendError('Round already over.');
  if (state.currentPlayer !== playerId) throw new AscendError('Not your turn.');

  const player = state.players[playerId];
  const cards = cardIds.map(id => {
    const c = player.hand.find(h => h.id === id);
    if (!c) throw new AscendError(`Card ${id} not in hand.`);
    return c;
  });

  let activatingReversal = false;
  if (useReversal) {
    if (state.currentCombo) throw new AscendError('Reversal only on a fresh lead.');
    if (!player.hasReversal) throw new AscendError('No Reversal token left this round.');
    activatingReversal = true;
  }

  const directionForPlay = state.currentCombo ? state.reversalActive : activatingReversal;
  const combo = identifyCombo(cards, directionForPlay);
  if (!combo) throw new AscendError('Not a valid combo.');

  if (state.mustIncludeLowest && !cards.some(isLowestCard)) {
    throw new AscendError('First play must include the 3 of Clubs.');
  }
  if (!beats(combo, state.currentCombo)) {
    throw new AscendError('Combo does not beat the current play.');
  }

  if (activatingReversal) {
    state.players[playerId] = { ...player, hasReversal: false };
    state.reversalActive = true;
    state.actionLog.push({
      playerId, action: 'reversal', combo: null,
      handSizeAfter: player.hand.length,
      message: `${player.name} activated Reversal!`,
    });
  }

  const remaining = player.hand.filter(c => !cardIds.includes(c.id));
  state.players[playerId] = {
    ...state.players[playerId],
    hand: remaining,
    handSize: remaining.length,
    passed: false,
  };

  const entry: AscendTrickEntry = { playerId, combo, reversed: state.reversalActive };
  state.currentCombo = combo;
  state.currentComboOwner = playerId;
  state.trickHistory.push(entry);
  state.playHistory.push(entry);
  state.mustIncludeLowest = false;
  state.turnCount++;
  state.message = `${state.players[playerId].name} played ${describeCombo(combo)}.`;
  state.actionLog.push({
    playerId, action: 'play', combo,
    handSizeAfter: remaining.length,
    message: `${state.players[playerId].name} played ${describeCombo(combo)}`,
  });

  if (remaining.length === 0) {
    if (!state.finishers.includes(playerId)) state.finishers.push(playerId);
    if (state.winner === null) state.winner = playerId;
    state.actionLog.push({
      playerId, action: 'finish', combo: null, handSizeAfter: 0,
      message: `${state.players[playerId].name} qualified!`,
    });
    state.message += ` ${state.players[playerId].name} qualified!`;
  }

  if (isRoundOver(state)) {
    completeRound(state);
    return state;
  }

  advanceTurn(state, playerId);
  return state;
}

export function passTurn(state: AscendState, playerId: number): AscendState {
  if (state.roundOver) throw new AscendError('Round already over.');
  if (state.currentPlayer !== playerId) throw new AscendError('Not your turn.');
  if (!state.currentCombo) throw new AscendError('Cannot pass when leading.');
  if (state.mustIncludeLowest) throw new AscendError('Cannot pass the opening play.');

  const player = state.players[playerId];
  state.players[playerId] = { ...player, passed: true };
  state.message = `${player.name} passed.`;
  state.turnCount++;
  state.actionLog.push({
    playerId, action: 'pass', combo: null,
    handSizeAfter: player.hand.length,
    message: `${player.name} passed`,
  });

  advanceTurn(state, playerId);
  return state;
}

/**
 * Classic: ends on first finisher.
 * Survival: ends when only 1 player still has cards.
 */
function isRoundOver(state: AscendState): boolean {
  if (state.mode === 'classic') return state.finishers.length >= 1;
  // survival
  const playersWithCards = state.players.filter(p => p.hand.length > 0).length;
  return playersWithCards <= 1;
}

function completeRound(state: AscendState): void {
  // Fill in the remaining players as having finished too, in order.
  // For classic: anyone else with cards is a loser (no particular order).
  // For survival: the remaining player with cards is the eliminated one — add last.
  const remainingSeats = state.players
    .filter(p => !state.finishers.includes(p.id))
    .sort((a, b) => a.hand.length - b.hand.length);  // fewer cards finished earlier mentally
  for (const p of remainingSeats) state.finishers.push(p.id);
  state.roundOver = true;
  state.message = buildRoundEndMessage(state);
}

function advanceTurn(state: AscendState, from: number): void {
  const N = state.players.length;
  const stillIn = state.players.filter(p => p.hand.length > 0 && !p.passed);
  const ownerHasCards =
    state.currentComboOwner !== null &&
    state.players[state.currentComboOwner].hand.length > 0;

  const trickEnded = ownerHasCards
    ? stillIn.length === 1 && stillIn[0].id === state.currentComboOwner
    : state.currentCombo !== null && stillIn.every(p => p.passed);

  if (trickEnded && state.currentCombo) {
    let leader: number;
    if (ownerHasCards) leader = state.currentComboOwner!;
    else leader = nextWithCards(state, state.currentComboOwner ?? from);
    resetTrick(state);
    state.currentPlayer = leader;
    state.actionLog.push({
      playerId: leader, action: 'trick_end', combo: null,
      handSizeAfter: state.players[leader].hand.length,
      message: `New trick — ${state.players[leader].name} leads`,
    });
    state.message += ` New trick — ${state.players[leader].name} leads.`;
    return;
  }
  state.currentPlayer = nextActivePlayer(state, from);
}

function nextActivePlayer(state: AscendState, from: number): number {
  const N = state.players.length;
  for (let i = 1; i <= N; i++) {
    const p = (from + i) % N;
    if (state.players[p].hand.length === 0) continue;
    if (state.players[p].passed) continue;
    return p;
  }
  return from;
}

function nextWithCards(state: AscendState, from: number): number {
  const N = state.players.length;
  for (let i = 1; i <= N; i++) {
    const p = (from + i) % N;
    if (state.players[p].hand.length > 0) return p;
  }
  return from;
}

function resetTrick(state: AscendState) {
  state.currentCombo = null;
  state.currentComboOwner = null;
  state.reversalActive = false;
  state.trickHistory = [];
  for (const p of state.players) p.passed = false;
}

function buildRoundEndMessage(state: AscendState): string {
  if (state.mode === 'survival') {
    const last = state.finishers[state.finishers.length - 1];
    return `${state.players[last].name} is eliminated!`;
  }
  const parts: string[] = [];
  state.finishers.forEach((pid, idx) => {
    parts.push(`${ordinal(idx + 1)}: ${state.players[pid].name}`);
  });
  return `Round over — ${parts.join(' · ')}`;
}

function ordinal(n: number): string {
  if (n === 1) return '1st'; if (n === 2) return '2nd';
  if (n === 3) return '3rd'; return `${n}th`;
}

const SUIT_UI: Record<string, string> = { C: '♣', S: '♠', H: '♥', D: '♦' };
const RANK_UI: Record<number, string> = {
  3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',
  11:'J',12:'Q',13:'K',14:'A',15:'2',
};
export function describeCombo(c: AscendCombo): string {
  const label = c.type.replace('_', ' ');
  const cards = c.cards.map(x => `${RANK_UI[x.rank]}${SUIT_UI[x.suit]}`).join(' ');
  return `${label} [${cards}]`;
}

export function publicAscendState(state: AscendState, revealHands = false): PublicAscendState {
  return {
    id: state.id, mode: state.mode, difficulty: state.difficulty,
    you: state.players[0],
    opponents: state.players.slice(1).map(p => ({
      id: p.id, name: p.name, isHuman: p.isHuman,
      handSize: p.handSize, passed: p.passed, theme: p.theme,
      avatarUrl: p.avatarUrl, hasReversal: p.hasReversal,
      hand: revealHands ? p.hand : undefined,
    })),
    currentPlayer: state.currentPlayer,
    currentCombo: state.currentCombo,
    currentComboOwner: state.currentComboOwner,
    reversalActive: state.reversalActive,
    trickHistory: state.trickHistory,
    playHistory: state.playHistory,
    winner: state.winner,
    finishers: state.finishers,
    roundOver: state.roundOver,
    mustIncludeLowest: state.mustIncludeLowest,
    message: state.message,
    turnCount: state.turnCount,
    actionLog: state.actionLog,
    round: state.round,
    deckCount: state.deckCount,
  };
}
