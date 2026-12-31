import { Card, SUIT_RANK } from '../game/types';
import { AscendCombo, AscendComboType, FIVE_CARD_STRENGTH } from './types';

/**
 * Comparable value of a card in the current direction.
 * Normal: raw rank * 10 + suit. 3C is the lowest (31).
 * Reversed: ranks are inverted (2 becomes weakest, 3 strongest), suits unchanged.
 */
function valueOf(c: Card, reversed: boolean): number {
  const rank = reversed ? reverseRank(c.rank) : c.rank;
  return rank * 10 + SUIT_RANK[c.suit];
}

/** 3..15 reversed to 15..3: new = 18 - old. */
function reverseRank(r: number): number { return 18 - r; }

export function identifyCombo(cards: Card[], reversed: boolean): AscendCombo | null {
  if (!cards || cards.length === 0) return null;
  const sorted = [...cards].sort((a, b) => valueOf(a, reversed) - valueOf(b, reversed));
  const n = sorted.length;

  if (n === 1) {
    return { type: 'single', cards: sorted, rank: valueOf(sorted[0], reversed) };
  }

  if (n === 2) {
    if (sorted[0].rank === sorted[1].rank) {
      return { type: 'pair', cards: sorted, rank: valueOf(sorted[1], reversed) };
    }
    return null;
  }

  if (n === 3) {
    if (sorted[0].rank === sorted[1].rank && sorted[1].rank === sorted[2].rank) {
      return { type: 'triple', cards: sorted, rank: valueOf(sorted[2], reversed) };
    }
    return null;
  }

  // 4 cards: Four-of-a-kind only (Ascend-specific 4-card combo).
  if (n === 4) {
    const allSame = sorted.every(c => c.rank === sorted[0].rank);
    if (allSame) {
      const top = sorted[sorted.length - 1];
      return { type: 'four_kind', cards: sorted, rank: valueOf(top, reversed) };
    }
    return null;
  }

  if (n === 5) {
    return identifyFive(sorted, reversed);
  }
  return null;
}

function identifyFive(cards: Card[], reversed: boolean): AscendCombo | null {
  const counts = rankCounts(cards);
  const groups = Object.values(counts).sort((a, b) => b - a);
  const isFlush = cards.every(c => c.suit === cards[0].suit);
  const isStraight = checkStraight(cards);

  // 5 of a kind: all 5 share rank. Beats everything.
  if (groups[0] === 5) {
    const top = cards[cards.length - 1];
    return { type: 'five_kind', cards, rank: valueOf(top, reversed) };
  }

  if (isFlush && isStraight) {
    const top = cards[cards.length - 1];
    return { type: 'straight_flush', cards, rank: valueOf(top, reversed) };
  }

  // Four + kicker (not 5 of a kind, so groups are {4, 1})
  if (groups[0] === 4) {
    const quadRank = Number(Object.keys(counts).find(k => counts[+k] === 4));
    const quad = cards.filter(c => c.rank === quadRank);
    const top = quad[quad.length - 1];
    return { type: 'four_kicker', cards, rank: valueOf(top, reversed) };
  }

  // Full house (3 + 2)
  if (groups[0] === 3 && groups[1] === 2) {
    const tRank = Number(Object.keys(counts).find(k => counts[+k] === 3));
    const tri = cards.filter(c => c.rank === tRank);
    const top = tri[tri.length - 1];
    return { type: 'full_house', cards, rank: valueOf(top, reversed) };
  }

  // Flush — Ascend allows repeated ranks!
  if (isFlush) {
    const top = cards[cards.length - 1];
    return { type: 'flush', cards, rank: valueOf(top, reversed) };
  }

  // Straight — distinct consecutive ranks only
  if (isStraight) {
    const top = cards[cards.length - 1];
    return { type: 'straight', cards, rank: valueOf(top, reversed) };
  }

  return null;
}

function rankCounts(cards: Card[]): Record<number, number> {
  const r: Record<number, number> = {};
  for (const c of cards) r[c.rank] = (r[c.rank] || 0) + 1;
  return r;
}

function checkStraight(cards: Card[]): boolean {
  // Must be 5 distinct consecutive ranks in the fixed order 3,4,...,A,2.
  // Reversal does NOT change straight validity (rulebook p.7).
  const ranks = [...new Set(cards.map(c => c.rank))].sort((a, b) => a - b);
  if (ranks.length !== 5) return false;
  for (let i = 1; i < ranks.length; i++) {
    if (ranks[i] !== ranks[i - 1] + 1) return false;
  }
  return true;
}

/** Does `attempt` beat `current` under the given direction? */
export function beats(
  attempt: AscendCombo,
  current: AscendCombo | null,
): boolean {
  if (!current) return true;
  if (attempt.cards.length !== current.cards.length) return false;

  const size = attempt.cards.length;
  if (size === 1 || size === 2 || size === 3 || size === 4) {
    // Must be same type (for 4-card this is always four_kind).
    if (attempt.type !== current.type) return false;
    return attempt.rank > current.rank;
  }

  // 5-card: category first, then rank within.
  const a = FIVE_CARD_STRENGTH[attempt.type];
  const c = FIVE_CARD_STRENGTH[current.type];
  if (a !== c) return a > c;
  return attempt.rank > current.rank;
}

/** Enumerate all legal combos from a hand (both directions evaluated at call sites). */
export function allCombos(hand: Card[], reversed: boolean): AscendCombo[] {
  const results: AscendCombo[] = [];
  const sorted = [...hand].sort((a, b) => valueOf(a, reversed) - valueOf(b, reversed));

  // Singles.
  for (const c of sorted) {
    results.push({ type: 'single', cards: [c], rank: valueOf(c, reversed) });
  }

  // Pairs / triples / 4-of-a-kind.
  const byRank = new Map<number, Card[]>();
  for (const c of sorted) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank)!.push(c);
  }
  for (const [, group] of byRank) {
    if (group.length >= 2) {
      for (const combo of chooseK(group, 2)) {
        results.push({
          type: 'pair',
          cards: combo,
          rank: Math.max(...combo.map(c => valueOf(c, reversed))),
        });
      }
    }
    if (group.length >= 3) {
      for (const combo of chooseK(group, 3)) {
        results.push({
          type: 'triple',
          cards: combo,
          rank: Math.max(...combo.map(c => valueOf(c, reversed))),
        });
      }
    }
    if (group.length >= 4) {
      for (const combo of chooseK(group, 4)) {
        results.push({
          type: 'four_kind',
          cards: combo,
          rank: Math.max(...combo.map(c => valueOf(c, reversed))),
        });
      }
    }
  }

  // 5-card combos.
  if (sorted.length >= 5) {
    for (const s of chooseK(sorted, 5)) {
      const combo = identifyCombo(s, reversed);
      if (combo && combo.cards.length === 5) results.push(combo);
    }
  }
  return results;
}

function chooseK<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  const combo: T[] = [];
  function rec(start: number) {
    if (combo.length === k) { result.push([...combo]); return; }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]); rec(i + 1); combo.pop();
    }
  }
  rec(0);
  return result;
}
