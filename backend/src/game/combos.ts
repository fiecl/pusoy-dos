import { Card, Combo, ComboType, FIVE_CARD_STRENGTH } from './types';

/**
 * Identify a combo from a set of cards.
 * Returns null if the cards don't form a valid Pusoy Dos combo.
 */
export function identifyCombo(cards: Card[]): Combo | null {
  if (!cards || cards.length === 0) return null;
  const sorted = [...cards].sort((a, b) => a.value - b.value);
  const n = sorted.length;

  if (n === 1) {
    return { type: 'single', cards: sorted, rank: sorted[0].value };
  }

  if (n === 2) {
    if (sorted[0].rank === sorted[1].rank) {
      return { type: 'pair', cards: sorted, rank: sorted[1].value };
    }
    return null;
  }

  if (n === 3) {
    if (sorted[0].rank === sorted[1].rank && sorted[1].rank === sorted[2].rank) {
      return { type: 'triple', cards: sorted, rank: sorted[2].value };
    }
    return null;
  }

  if (n === 5) {
    return identifyFiveCard(sorted);
  }

  return null;
}

function identifyFiveCard(cards: Card[]): Combo | null {
  const isFlush = cards.every(c => c.suit === cards[0].suit);
  const isStraight = checkStraight(cards);

  if (isFlush && isStraight) {
    return { type: 'straight_flush', cards, rank: cards[4].value };
  }

  // Four of a kind + 1
  const counts = rankCounts(cards);
  const quad = Object.entries(counts).find(([, c]) => c === 4);
  if (quad) {
    const quadRank = Number(quad[0]);
    // rank = value of highest card in the quad
    const quadCards = cards.filter(c => c.rank === quadRank);
    const topQuad = quadCards[quadCards.length - 1];
    return { type: 'four_kind', cards, rank: topQuad.value };
  }

  // Full house: a triple + a pair
  const triple = Object.entries(counts).find(([, c]) => c === 3);
  const pair = Object.entries(counts).find(([, c]) => c === 2);
  if (triple && pair) {
    const tripleRank = Number(triple[0]);
    const tripleCards = cards.filter(c => c.rank === tripleRank);
    const topTriple = tripleCards[tripleCards.length - 1];
    return { type: 'full_house', cards, rank: topTriple.value };
  }

  if (isFlush) {
    return { type: 'flush', cards, rank: cards[4].value };
  }

  if (isStraight) {
    return { type: 'straight', cards, rank: cards[4].value };
  }

  return null;
}

function rankCounts(cards: Card[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const c of cards) counts[c.rank] = (counts[c.rank] || 0) + 1;
  return counts;
}

/**
 * Straight check.
 * Straights use the normal consecutive run on ranks 3..15.
 * We do NOT allow wrap-around (A-2-3-4-5 is not a straight; a common house rule).
 * 10-J-Q-K-A (ranks 10..14) is valid.
 * We also disallow straights that contain the 2 (rank 15) across the wrap.
 */
function checkStraight(cards: Card[]): boolean {
  for (let i = 1; i < cards.length; i++) {
    if (cards[i].rank !== cards[i - 1].rank + 1) return false;
  }
  return true;
}

/**
 * Does `attempt` beat `current`?
 * current may be null (leading the trick) — then any valid combo beats.
 */
export function beats(attempt: Combo, current: Combo | null): boolean {
  if (!current) return true;

  // Same shape family: must match card count.
  if (attempt.cards.length !== current.cards.length) return false;

  // 1-, 2-, 3-card combos: must be same type, higher rank.
  if (
    attempt.type === 'single' ||
    attempt.type === 'pair' ||
    attempt.type === 'triple'
  ) {
    if (attempt.type !== current.type) return false;
    return attempt.rank > current.rank;
  }

  // 5-card family: compare type strength first, then rank.
  const a = FIVE_CARD_STRENGTH[attempt.type];
  const c = FIVE_CARD_STRENGTH[current.type];
  if (a !== c) return a > c;
  return attempt.rank > current.rank;
}

/**
 * Enumerate all valid combos from a hand.
 * Returns combos grouped by type. For straights/flushes/etc. we enumerate
 * all unique 5-card sets of that shape.
 */
export function allCombos(hand: Card[]): Combo[] {
  const results: Combo[] = [];
  const sorted = [...hand].sort((a, b) => a.value - b.value);

  // Singles
  for (const c of sorted) {
    results.push({ type: 'single', cards: [c], rank: c.value });
  }

  // Pairs & triples
  const byRank = new Map<number, Card[]>();
  for (const c of sorted) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank)!.push(c);
  }
  for (const [, group] of byRank) {
    if (group.length >= 2) {
      // all pair combinations
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const pair = [group[i], group[j]];
          results.push({
            type: 'pair',
            cards: pair,
            rank: Math.max(pair[0].value, pair[1].value),
          });
        }
      }
    }
    if (group.length >= 3) {
      // all triple combinations (choose 3 of the available)
      const combos = chooseK(group, 3);
      for (const t of combos) {
        results.push({
          type: 'triple',
          cards: t,
          rank: Math.max(...t.map(c => c.value)),
        });
      }
    }
  }

  // 5-card combos: enumerate all 5-card subsets — only feasible for small
  // hands. 13 choose 5 = 1287, OK.
  if (sorted.length >= 5) {
    const subsets = chooseK(sorted, 5);
    for (const s of subsets) {
      const c = identifyCombo(s);
      if (c && c.cards.length === 5) results.push(c);
    }
  }

  return results;
}

function chooseK<T>(arr: T[], k: number): T[][] {
  const result: T[][] = [];
  const combo: T[] = [];
  function recurse(start: number) {
    if (combo.length === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      recurse(i + 1);
      combo.pop();
    }
  }
  recurse(0);
  return result;
}
