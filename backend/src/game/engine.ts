import { v4 as uuid } from 'uuid';
import {
  Card, Combo, Difficulty, GameAction, GameState, Player,
  PlayerTheme, PublicGameState, TrickEntry,
} from './types';
import {
  buildDeck, dealHands, findLowestHolder, isLowestCard, shuffle,
} from './deck';
import { beats, identifyCombo } from './combos';

/**
 * CPU identities. Names only — no character artwork is bundled;
 * avatars are rendered from these theme colors + the initial letter.
 */
const CPU_PROFILES: { name: string; theme: PlayerTheme }[] = [
  { name: 'Ichika', theme: { primary: '#5aa9ff', secondary: '#3b7bd6', accent: '#8ecaff', initial: 'I' } },
  { name: 'Saki',   theme: { primary: '#ff9a7a', secondary: '#f26f5e', accent: '#ffc19b', initial: 'S' } },
  { name: 'Honami', theme: { primary: '#ff80a8', secondary: '#d14a7c', accent: '#ffb3cf', initial: 'H' } },
];

const HUMAN_THEME: PlayerTheme = {
  primary: '#ffd166',
  secondary: '#d4a017',
  accent: '#ffe39f',
  initial: 'Y',
};

export function createGame(difficulty: Difficulty): GameState {
  const deck = shuffle(buildDeck());
  const hands = dealHands(deck, 4);
  const starter = findLowestHolder(hands);

  const players: Player[] = hands.map((hand, i) => ({
    id: i,
    name: i === 0 ? 'You' : CPU_PROFILES[i - 1].name,
    isHuman: i === 0,
    handSize: hand.length,
    hand,
    passed: false,
    theme: i === 0 ? HUMAN_THEME : CPU_PROFILES[i - 1].theme,
  }));

  return {
    id: uuid(),
    difficulty,
    players,
    currentPlayer: starter,
    currentCombo: null,
    currentComboOwner: null,
    trickHistory: [],
    playHistory: [],
    winner: null,
    mustIncludeLowest: true,
    message: `${players[starter].name} starts (holds 3♣).`,
    turnCount: 0,
    actionLog: [],
  };
}

export class PlayError extends Error {
  constructor(msg: string) { super(msg); }
}

/** Reset the per-request action log. Server calls this before each API call. */
export function clearActionLog(state: GameState): void {
  state.actionLog = [];
}

export function playCards(
  state: GameState,
  playerId: number,
  cardIds: string[],
): GameState {
  if (state.winner !== null) throw new PlayError('Game already over.');
  if (state.currentPlayer !== playerId) throw new PlayError('Not your turn.');

  const player = state.players[playerId];
  const cards = cardIds.map(id => {
    const c = player.hand.find(h => h.id === id);
    if (!c) throw new PlayError(`Card ${id} not in hand.`);
    return c;
  });

  const combo = identifyCombo(cards);
  if (!combo) throw new PlayError('Not a valid combo.');

  if (state.mustIncludeLowest && !cards.some(isLowestCard)) {
    throw new PlayError('First play must include the 3 of Clubs.');
  }

  if (!beats(combo, state.currentCombo)) {
    throw new PlayError('Combo does not beat the current play.');
  }

  const remaining = player.hand.filter(c => !cardIds.includes(c.id));
  state.players[playerId] = {
    ...player,
    hand: remaining,
    handSize: remaining.length,
    passed: false,
  };

  const entry: TrickEntry = { playerId, combo };
  state.currentCombo = combo;
  state.currentComboOwner = playerId;
  state.trickHistory.push(entry);
  state.playHistory.push(entry);
  state.mustIncludeLowest = false;
  state.turnCount++;
  state.message = `${player.name} played ${describeCombo(combo)}.`;

  state.actionLog.push({
    playerId,
    action: 'play',
    combo,
    handSizeAfter: remaining.length,
    message: `${player.name} played ${describeCombo(combo)}`,
  });

  if (remaining.length === 0) {
    state.winner = playerId;
    state.message = `${player.name} wins the game!`;
    return state;
  }

  state.currentPlayer = nextActivePlayer(state, playerId);
  if (state.currentPlayer === state.currentComboOwner) {
    resetTrick(state);
    state.actionLog.push({
      playerId: state.currentPlayer,
      action: 'trick_end',
      combo: null,
      handSizeAfter: state.players[state.currentPlayer].hand.length,
      message: `New trick — ${state.players[state.currentPlayer].name} leads`,
    });
    state.message += ` New trick — ${state.players[state.currentPlayer].name} leads.`;
  }
  return state;
}

export function passTurn(state: GameState, playerId: number): GameState {
  if (state.winner !== null) throw new PlayError('Game already over.');
  if (state.currentPlayer !== playerId) throw new PlayError('Not your turn.');
  if (!state.currentCombo) throw new PlayError('Cannot pass when leading.');
  if (state.mustIncludeLowest) throw new PlayError('Cannot pass the opening play.');

  const player = state.players[playerId];
  state.players[playerId] = { ...player, passed: true };
  state.message = `${player.name} passed.`;
  state.turnCount++;

  state.actionLog.push({
    playerId,
    action: 'pass',
    combo: null,
    handSizeAfter: player.hand.length,
    message: `${player.name} passed`,
  });

  state.currentPlayer = nextActivePlayer(state, playerId);

  if (state.currentPlayer === state.currentComboOwner) {
    resetTrick(state);
    state.actionLog.push({
      playerId: state.currentPlayer,
      action: 'trick_end',
      combo: null,
      handSizeAfter: state.players[state.currentPlayer].hand.length,
      message: `New trick — ${state.players[state.currentPlayer].name} leads`,
    });
    state.message += ` New trick — ${state.players[state.currentPlayer].name} leads.`;
  }
  return state;
}

function nextActivePlayer(state: GameState, from: number): number {
  let p = (from + 1) % 4;
  for (let safety = 0; safety < 8; safety++) {
    if (state.players[p].hand.length === 0) {
      p = (p + 1) % 4;
      continue;
    }
    if (state.players[p].passed && p !== state.currentComboOwner) {
      p = (p + 1) % 4;
      continue;
    }
    return p;
  }
  return p;
}

function resetTrick(state: GameState) {
  state.currentCombo = null;
  state.currentComboOwner = null;
  state.trickHistory = [];
  for (const p of state.players) p.passed = false;
}

export function describeCombo(c: Combo): string {
  const ids = c.cards.map(x => x.id).join(' ');
  return `${c.type} [${ids}]`;
}

export function publicState(state: GameState): PublicGameState {
  return {
    id: state.id,
    difficulty: state.difficulty,
    you: state.players[0],
    opponents: state.players.slice(1).map(p => ({
      id: p.id,
      name: p.name,
      isHuman: p.isHuman,
      handSize: p.handSize,
      passed: p.passed,
      theme: p.theme,
    })),
    currentPlayer: state.currentPlayer,
    currentCombo: state.currentCombo,
    currentComboOwner: state.currentComboOwner,
    trickHistory: state.trickHistory,
    playHistory: state.playHistory,
    winner: state.winner,
    mustIncludeLowest: state.mustIncludeLowest,
    message: state.message,
    turnCount: state.turnCount,
    actionLog: state.actionLog,
  };
}
