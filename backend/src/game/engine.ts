import { v4 as uuid } from 'uuid';
import {
  Card, Combo, Difficulty, EndMode, GameAction, GameState, Player,
  PlayerTheme, PublicGameState, TrickEntry,
} from './types';
import {
  buildDeck, dealHands, findLowestHolder, isLowestCard, shuffle,
} from './deck';
import { beats, identifyCombo } from './combos';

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

export function defaultPlayerNames(): string[] {
  return ['You', ...CPU_PROFILES.map(p => p.name)];
}

export function defaultPlayerThemes(): PlayerTheme[] {
  return [HUMAN_THEME, ...CPU_PROFILES.map(p => p.theme)];
}

export interface CreateGameOptions {
  difficulty: Difficulty;
  endMode: EndMode;
  names?: string[];
  themes?: PlayerTheme[];
  avatars?: (string | undefined)[];
}

export function createGame(opts: CreateGameOptions): GameState {
  const deck = shuffle(buildDeck());
  const hands = dealHands(deck, 4);
  const starter = findLowestHolder(hands);

  const names = opts.names ?? defaultPlayerNames();
  const themes = opts.themes ?? defaultPlayerThemes();
  const avatars = opts.avatars ?? [undefined, undefined, undefined, undefined];

  const players: Player[] = hands.map((hand, i) => ({
    id: i,
    name: names[i] ?? `P${i}`,
    isHuman: i === 0,
    handSize: hand.length,
    hand,
    passed: false,
    theme: themes[i],
    avatarUrl: avatars[i],
  }));

  return {
    id: uuid(),
    difficulty: opts.difficulty,
    endMode: opts.endMode,
    players,
    currentPlayer: starter,
    currentCombo: null,
    currentComboOwner: null,
    trickHistory: [],
    playHistory: [],
    winner: null,
    finishers: [],
    roundOver: false,
    mustIncludeLowest: true,
    message: `${players[starter].name} starts (holds 3♣).`,
    turnCount: 0,
    actionLog: [],
  };
}

export class PlayError extends Error {
  constructor(msg: string) { super(msg); }
}

export function clearActionLog(state: GameState): void {
  state.actionLog = [];
}

export function playCards(
  state: GameState,
  playerId: number,
  cardIds: string[],
): GameState {
  if (state.roundOver) throw new PlayError('Round already over.');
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

  // Finishing (emptied hand).
  if (remaining.length === 0) {
    if (!state.finishers.includes(playerId)) {
      state.finishers.push(playerId);
    }
    if (state.winner === null) state.winner = playerId;

    const placeNumber = state.finishers.length; // 1st, 2nd, 3rd
    const placeLabel = ordinal(placeNumber);
    state.actionLog.push({
      playerId,
      action: 'finish',
      combo: null,
      handSizeAfter: 0,
      message: `${player.name} finished ${placeLabel}!`,
    });
    state.message += ` ${player.name} finished ${placeLabel}!`;
  }

  // Check end of round based on endMode.
  if (isRoundOver(state)) {
    // Last person left (if any) is the 'loser' — append to finishers so scoring is complete.
    const remaining = state.players.filter(p => !state.finishers.includes(p.id));
    if (remaining.length > 0) {
      state.finishers.push(remaining[0].id);
      state.actionLog.push({
        playerId: remaining[0].id,
        action: 'finish',
        combo: null,
        handSizeAfter: remaining[0].hand.length,
        message: `${remaining[0].name} came last.`,
      });
    }
    state.roundOver = true;
    state.message = buildRoundEndMessage(state);
    return state;
  }

  advanceTurn(state, playerId);
  return state;
}

export function passTurn(state: GameState, playerId: number): GameState {
  if (state.roundOver) throw new PlayError('Round already over.');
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

  advanceTurn(state, playerId);
  return state;
}

/**
 * Decide whose turn it is next.
 * Trick ends when everyone with cards (except the combo owner) has passed.
 */
function advanceTurn(state: GameState, from: number): void {
  // Count players still in the trick: those with cards AND not passed.
  // (The combo owner may or may not still have cards.)
  const stillIn = state.players.filter(
    p => p.hand.length > 0 && !p.passed,
  );

  const ownerHasCards =
    state.currentComboOwner !== null &&
    state.players[state.currentComboOwner].hand.length > 0;

  // Trick ends when nobody else can respond.
  // Case A: owner has cards, only they are left in the trick.
  // Case B: owner is out, everyone remaining (with cards) has passed.
  const trickEnded = ownerHasCards
    ? stillIn.length === 1 && stillIn[0].id === state.currentComboOwner
    : state.currentCombo !== null && stillIn.every(p => p.passed);

  if (trickEnded && state.currentCombo) {
    // Decide who leads next.
    let leader: number;
    if (ownerHasCards) {
      leader = state.currentComboOwner!;
    } else {
      // Next player with cards after the owner.
      leader = nextWithCards(state, state.currentComboOwner ?? from);
    }
    resetTrick(state);
    state.currentPlayer = leader;
    state.actionLog.push({
      playerId: leader,
      action: 'trick_end',
      combo: null,
      handSizeAfter: state.players[leader].hand.length,
      message: `New trick — ${state.players[leader].name} leads`,
    });
    state.message += ` New trick — ${state.players[leader].name} leads.`;
    return;
  }

  // Otherwise rotate to the next active player.
  state.currentPlayer = nextActivePlayer(state, from);
}

function nextActivePlayer(state: GameState, from: number): number {
  for (let i = 1; i <= 4; i++) {
    const p = (from + i) % 4;
    if (state.players[p].hand.length === 0) continue;
    if (state.players[p].passed) continue;
    return p;
  }
  return from;
}

function nextWithCards(state: GameState, from: number): number {
  for (let i = 1; i <= 4; i++) {
    const p = (from + i) % 4;
    if (state.players[p].hand.length > 0) return p;
  }
  return from;
}

function resetTrick(state: GameState) {
  state.currentCombo = null;
  state.currentComboOwner = null;
  state.trickHistory = [];
  for (const p of state.players) {
    // Keep passed=false only for players who still have cards.
    p.passed = false;
  }
}

function isRoundOver(state: GameState): boolean {
  if (state.endMode === 'first') {
    return state.finishers.length >= 1;
  }
  // 'last' mode — play until 3 are out, leaving 1 loser.
  return state.finishers.length >= 3;
}

function buildRoundEndMessage(state: GameState): string {
  const parts: string[] = [];
  state.finishers.forEach((pid, idx) => {
    const name = state.players[pid].name;
    parts.push(`${ordinal(idx + 1)}: ${name}`);
  });
  return `Round over — ${parts.join(' · ')}`;
}

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

const SUIT_UI: Record<string, string> = { C: '♣', S: '♠', H: '♥', D: '♦' };
const RANK_UI: Record<number, string> = {
  3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',10:'10',
  11:'J',12:'Q',13:'K',14:'A',15:'2',
};
export function describeCombo(c: Combo): string {
  const cards = c.cards.map(x => `${RANK_UI[x.rank]}${SUIT_UI[x.suit]}`).join(' ');
  return `${c.type.replace('_', ' ')} [${cards}]`;
}

export function publicState(state: GameState): PublicGameState {
  return {
    id: state.id,
    difficulty: state.difficulty,
    endMode: state.endMode,
    you: state.players[0],
    opponents: state.players.slice(1).map(p => ({
      id: p.id,
      name: p.name,
      isHuman: p.isHuman,
      handSize: p.handSize,
      passed: p.passed,
      theme: p.theme,
      avatarUrl: p.avatarUrl,
    })),
    currentPlayer: state.currentPlayer,
    currentCombo: state.currentCombo,
    currentComboOwner: state.currentComboOwner,
    trickHistory: state.trickHistory,
    playHistory: state.playHistory,
    winner: state.winner,
    finishers: state.finishers,
    roundOver: state.roundOver,
    mustIncludeLowest: state.mustIncludeLowest,
    message: state.message,
    turnCount: state.turnCount,
    actionLog: state.actionLog,
  };
}
