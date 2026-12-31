import { Card, Combo, Difficulty, GameState } from '../game/types';
import { allCombos, beats } from '../game/combos';
import { isLowestCard } from '../game/deck';

/**
 * Decide what the current CPU player should do.
 * Returns either { action: 'play', cards: Card[] } or { action: 'pass' }.
 */
export interface AIDecision {
  action: 'play' | 'pass';
  cards?: Card[];
}

export function decide(state: GameState): AIDecision {
  const pid = state.currentPlayer;
  const player = state.players[pid];
  const hand = player.hand;
  const current = state.currentCombo;

  // Candidate combos (from hand).
  const combos = allCombos(hand);

  // Must play on opening (first play of game must include 3C).
  if (state.mustIncludeLowest) {
    return openingPlay(hand, combos, state.difficulty);
  }

  // If leading the trick (no current combo), pick based on difficulty.
  if (!current) {
    return leadPlay(hand, combos, state);
  }

  // Otherwise, must find a combo that beats `current` or pass.
  const legal = combos.filter(c => beats(c, current));
  if (legal.length === 0) {
    return { action: 'pass' };
  }

  switch (state.difficulty) {
    case 'easy':
      return easyFollow(legal);
    case 'medium':
      return mediumFollow(legal, hand, state);
    case 'hard':
      return hardFollow(legal, hand, state);
  }
}

/* -------------------- Opening (must include 3C) -------------------- */

function openingPlay(hand: Card[], combos: Combo[], diff: Difficulty): AIDecision {
  // Combos that include 3C.
  const withLowest = combos.filter(c => c.cards.some(isLowestCard));
  if (withLowest.length === 0) {
    // Shouldn't happen if 3C is in hand, but fallback to the single 3C.
    const low = hand.find(isLowestCard)!;
    return { action: 'play', cards: [low] };
  }

  if (diff === 'easy') {
    // Just play a single 3C.
    const single = withLowest.find(c => c.type === 'single');
    return { action: 'play', cards: (single ?? withLowest[0]).cards };
  }

  // Medium/hard: lead with the longest combo you can (play many cards to shed).
  // Prefer 5-card combos (straight/flush/full house etc.) over triples etc.
  const sorted = [...withLowest].sort((a, b) => b.cards.length - a.cards.length);
  const best = sorted[0];
  return { action: 'play', cards: best.cards };
}

/* -------------------- Leading a trick -------------------- */

function leadPlay(hand: Card[], combos: Combo[], state: GameState): AIDecision {
  const diff = state.difficulty;

  if (diff === 'easy') {
    // Play the lowest single card.
    const lowest = [...hand].sort((a, b) => a.value - b.value)[0];
    return { action: 'play', cards: [lowest] };
  }

  if (diff === 'medium') {
    // Play the lowest low-type combo, preferring to shed cards.
    // Priority: single low -> pair low -> triple -> five-card bomb last.
    const singles = combos.filter(c => c.type === 'single');
    const pairs = combos.filter(c => c.type === 'pair');
    const triples = combos.filter(c => c.type === 'triple');
    // Lead with pair if we have many pairs; otherwise lowest single.
    if (pairs.length >= 2) {
      const p = pairs.sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: p.cards };
    }
    if (triples.length > 0 && hand.length <= 6) {
      const t = triples.sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: t.cards };
    }
    const s = singles.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: s.cards };
  }

  // HARD: a bit of planning — if we can play a combo that wipes out
  // many low cards without giving away a "control" card (2s / high pairs),
  // prefer that.
  return hardLead(hand, combos, state);
}

function hardLead(hand: Card[], combos: Combo[], state: GameState): AIDecision {
  // Prefer 5-card combos that use low cards (shed lots cheaply).
  const fivers = combos.filter(c => c.cards.length === 5);
  // Pick the lowest-average 5-card combo if any exists and we're not saving a bomb.
  const nonBombFivers = fivers.filter(c => c.type !== 'four_kind' && c.type !== 'straight_flush');
  if (nonBombFivers.length > 0 && hand.length >= 8) {
    const best = nonBombFivers.sort(
      (a, b) => avg(a.cards) - avg(b.cards),
    )[0];
    return { action: 'play', cards: best.cards };
  }

  // If we hold a lot of pairs, lead the lowest pair.
  const pairs = combos.filter(c => c.type === 'pair');
  if (pairs.length >= 2) {
    const p = pairs.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: p.cards };
  }

  // End-game: if ≤ 3 cards and we have a triple, slam it.
  const triples = combos.filter(c => c.type === 'triple');
  if (triples.length > 0 && hand.length <= 4) {
    const t = triples.sort((a, b) => b.rank - a.rank)[0];
    return { action: 'play', cards: t.cards };
  }

  // Default: lowest single.
  const singles = combos.filter(c => c.type === 'single');
  const s = singles.sort((a, b) => a.rank - b.rank)[0];
  return { action: 'play', cards: s.cards };
}

/* -------------------- Following a trick -------------------- */

function easyFollow(legal: Combo[]): AIDecision {
  // Always play the LOWEST legal combo.
  const pick = legal.sort((a, b) => a.rank - b.rank)[0];
  return { action: 'play', cards: pick.cards };
}

function mediumFollow(legal: Combo[], hand: Card[], state: GameState): AIDecision {
  const current = state.currentCombo!;
  // Avoid using a bomb (four_kind / straight_flush) unless a bomb is on the table
  // or we're close to winning.
  const isBomb = (c: Combo) => c.type === 'four_kind' || c.type === 'straight_flush';
  const nonBomb = legal.filter(c => !isBomb(c));

  if (nonBomb.length > 0) {
    // Play the lowest non-bomb that beats it.
    const pick = nonBomb.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: pick.cards };
  }

  // Only bombs left. Use them if the pot combo is high (rank-11+) or we're nearly out.
  const shouldBomb = current.rank >= 120 || hand.length <= 4;
  if (shouldBomb) {
    const pick = legal.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: pick.cards };
  }
  return { action: 'pass' };
}

function hardFollow(legal: Combo[], hand: Card[], state: GameState): AIDecision {
  const current = state.currentCombo!;
  const isBomb = (c: Combo) => c.type === 'four_kind' || c.type === 'straight_flush';
  const nonBomb = legal.filter(c => !isBomb(c));

  // Count how many cards opponents still hold.
  const maxOppHand = Math.max(
    ...state.players.filter(p => p.id !== state.currentPlayer).map(p => p.handSize),
  );

  // If an opponent is about to go out (≤ 2 cards), be aggressive.
  const minOppHand = Math.min(
    ...state.players.filter(p => p.id !== state.currentPlayer).map(p => p.handSize),
  );
  const endgame = minOppHand <= 2;

  if (nonBomb.length > 0) {
    // In endgame, play the HIGHEST beater (take control).
    if (endgame) {
      const pick = nonBomb.sort((a, b) => b.rank - a.rank)[0];
      return { action: 'play', cards: pick.cards };
    }
    // Otherwise play the lowest beater but never waste a 2 on a low lead.
    const cheap = nonBomb.filter(c => !containsTwo(c));
    if (cheap.length > 0) {
      const pick = cheap.sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: pick.cards };
    }
    // Only 2s left to beat it — play if lead is high, else pass.
    if (current.rank >= 100) {
      const pick = nonBomb.sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: pick.cards };
    }
    return { action: 'pass' };
  }

  // Bomb decision.
  const shouldBomb = endgame || current.rank >= 130 || hand.length <= 4;
  if (shouldBomb) {
    const pick = legal.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: pick.cards };
  }
  return { action: 'pass' };
}

function containsTwo(c: Combo): boolean {
  return c.cards.some(card => card.rank === 15);
}

function avg(cards: Card[]): number {
  return cards.reduce((s, c) => s + c.value, 0) / cards.length;
}
