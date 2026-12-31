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

/** Build N decks shuffled together; card IDs are unique per physical copy. */
export function buildMultiDeck(deckCount: number): Card[] {
  const result: Card[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const rank of RANKS) {
      for (const suit of SUITS) {
        result.push({
          id: deckCount > 1 ? `${RANK_LABEL[rank]}${suit}_${d}` : `${RANK_LABEL[rank]}${suit}`,
          rank,
          suit,
          value: rank * 10 + SUIT_RANK[suit],
        });
      }
    }
  }
  return result;
}

/** Fisher–Yates shuffle (in place). */
export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Deal fixed cardsPerPlayer cards to each of `players` hands; leftovers stay in reserve. */
export function dealHands(deck: Card[], players: number, cardsPerPlayer = 13): Card[][] {
  const hands: Card[][] = Array.from({ length: players }, () => []);
  const total = Math.min(deck.length, players * cardsPerPlayer);
  for (let i = 0; i < total; i++) {
    hands[i % players].push(deck[i]);
  }
  for (const h of hands) h.sort((a, b) => a.value - b.value);
  return hands;
}

/** The lowest card in any deck is the 3 of Clubs (any copy). */
export function isLowestCard(c: Card): boolean {
  return c.rank === 3 && c.suit === 'C';
}

/** Find which player holds a 3 of Clubs (any copy). */
export function findLowestHolder(hands: Card[][]): number {
  for (let i = 0; i < hands.length; i++) {
    if (hands[i].some(isLowestCard)) return i;
  }
  return 0;
}
