import { Card, RANKS, SUITS, SUIT_RANK, RANK_LABEL } from './types';

/** Build a fresh 52-card deck with pre-computed comparable values. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const rank of RANKS) {
    for (const suit of SUITS) {
      deck.push({
        id: `${RANK_LABEL[rank]}${suit}`,
        rank,
        suit,
        value: rank * 10 + SUIT_RANK[suit],
      });
    }
  }
  return deck;
}

/** Fisher–Yates shuffle (in place). */
export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Deal the deck evenly to `players` hands. */
export function dealHands(deck: Card[], players: number): Card[][] {
  const hands: Card[][] = Array.from({ length: players }, () => []);
  for (let i = 0; i < deck.length; i++) {
    hands[i % players].push(deck[i]);
  }
  for (const h of hands) h.sort((a, b) => a.value - b.value);
  return hands;
}

/** The lowest card in Pusoy Dos is the 3 of Clubs. */
export function isLowestCard(c: Card): boolean {
  return c.rank === 3 && c.suit === 'C';
}

/** Find which player holds the 3 of Clubs. */
export function findLowestHolder(hands: Card[][]): number {
  for (let i = 0; i < hands.length; i++) {
    if (hands[i].some(isLowestCard)) return i;
  }
  return 0;
}
