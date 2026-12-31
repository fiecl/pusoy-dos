import { AscendCombo, AscendState, Difficulty } from './types';
import { allCombos, beats } from './combos';
import { isLowestCard } from '../game/deck';
import { Card } from '../game/types';

export interface AIDecision {
  action: 'play' | 'pass';
  cards?: Card[];
  useReversal?: boolean;
}

export function decide(state: AscendState): AIDecision {
  const pid = state.currentPlayer;
  const player = state.players[pid];
  const hand = player.hand;
  const current = state.currentCombo;
  const direction = state.reversalActive;
  const combos = allCombos(hand, direction);

  if (state.mustIncludeLowest) {
    return openingPlay(hand, combos, state.difficulty);
  }

  if (!current) {
    return leadPlay(hand, combos, state);
  }

  const legal = combos.filter(c => beats(c, current));
  if (legal.length === 0) return { action: 'pass' };

  switch (state.difficulty) {
    case 'easy': {
      const pick = [...legal].sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: pick.cards };
    }
    case 'medium': {
      // Avoid "bomb" categories unless needed.
      const isBomb = (c: AscendCombo) =>
        c.type === 'four_kind' || c.type === 'four_kicker' ||
        c.type === 'straight_flush' || c.type === 'five_kind';
      const nonBomb = legal.filter(c => !isBomb(c));
      const pool = nonBomb.length > 0 ? nonBomb : (current.rank >= 120 ? legal : []);
      if (pool.length === 0) return { action: 'pass' };
      const pick = [...pool].sort((a, b) => a.rank - b.rank)[0];
      return { action: 'play', cards: pick.cards };
    }
    case 'hard': {
      const isBomb = (c: AscendCombo) =>
        c.type === 'four_kind' || c.type === 'four_kicker' ||
        c.type === 'straight_flush' || c.type === 'five_kind';
      const minOpp = Math.min(
        ...state.players.filter(p => p.id !== pid).map(p => p.hand.length || Infinity),
      );
      const endgame = minOpp <= 2;
      const nonBomb = legal.filter(c => !isBomb(c));
      if (nonBomb.length > 0) {
        const pick = endgame
          ? [...nonBomb].sort((a, b) => b.rank - a.rank)[0]
          : [...nonBomb].sort((a, b) => a.rank - b.rank)[0];
        return { action: 'play', cards: pick.cards };
      }
      if (endgame || current.rank >= 130 || hand.length <= 4) {
        const pick = [...legal].sort((a, b) => a.rank - b.rank)[0];
        return { action: 'play', cards: pick.cards };
      }
      return { action: 'pass' };
    }
  }
}

function openingPlay(hand: Card[], combos: AscendCombo[], diff: Difficulty): AIDecision {
  const withLow = combos.filter(c => c.cards.some(isLowestCard));
  if (withLow.length === 0) {
    const low = hand.find(isLowestCard)!;
    return { action: 'play', cards: [low] };
  }
  if (diff === 'easy') {
    const single = withLow.find(c => c.type === 'single');
    return { action: 'play', cards: (single ?? withLow[0]).cards };
  }
  // Prefer the longest combo containing 3C to shed cards.
  const sorted = [...withLow].sort((a, b) => b.cards.length - a.cards.length);
  return { action: 'play', cards: sorted[0].cards };
}

function leadPlay(hand: Card[], combos: AscendCombo[], state: AscendState): AIDecision {
  const diff = state.difficulty;
  const player = state.players[state.currentPlayer];

  // Simple heuristic: hard AI may consider activating Reversal when its hand
  // has several low cards (3/4/5) that would otherwise be hard to beat with.
  let useReversal = false;
  if (diff === 'hard' && player.hasReversal) {
    const lowCount = hand.filter(c => c.rank <= 5).length;
    if (lowCount >= 4 && hand.length >= 8) useReversal = true;
  }

  if (diff === 'easy') {
    const s = [...hand].sort((a, b) => a.value - b.value)[0];
    return { action: 'play', cards: [s] };
  }

  const singles = combos.filter(c => c.type === 'single');
  const pairs = combos.filter(c => c.type === 'pair');
  if (pairs.length >= 2) {
    const p = pairs.sort((a, b) => a.rank - b.rank)[0];
    return { action: 'play', cards: p.cards, useReversal };
  }
  const s = singles.sort((a, b) => a.rank - b.rank)[0];
  return { action: 'play', cards: s.cards, useReversal };
}
