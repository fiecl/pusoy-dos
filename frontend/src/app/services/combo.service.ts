import { Injectable } from '@angular/core';
import { Card, Combo, ComboType } from '../models/game.models';

/**
 * Client-side combo identifier — mirrors the backend logic so we can
 * show the player what their current selection represents before they play.
 * The backend is still the source of truth and validates every submission.
 */
@Injectable({ providedIn: 'root' })
export class ComboService {
  identify(cards: Card[]): Combo | null {
    if (!cards || cards.length === 0) return null;
    const sorted = [...cards].sort((a, b) => a.value - b.value);
    const n = sorted.length;

    if (n === 1) return { type: 'single', cards: sorted, rank: sorted[0].value };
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
      const flush = sorted.every(c => c.suit === sorted[0].suit);
      const straight = this.isStraight(sorted);

      if (flush && straight) {
        return { type: 'straight_flush', cards: sorted, rank: sorted[4].value };
      }
      const counts = this.rankCounts(sorted);
      const groups = Object.values(counts).sort((a, b) => b - a);
      if (groups[0] === 4) {
        const quadRank = Number(Object.keys(counts).find(k => counts[+k] === 4));
        const topQuad = sorted.filter(c => c.rank === quadRank).slice(-1)[0];
        return { type: 'four_kind', cards: sorted, rank: topQuad.value };
      }
      if (groups[0] === 3 && groups[1] === 2) {
        const tRank = Number(Object.keys(counts).find(k => counts[+k] === 3));
        const topT = sorted.filter(c => c.rank === tRank).slice(-1)[0];
        return { type: 'full_house', cards: sorted, rank: topT.value };
      }
      if (flush) return { type: 'flush', cards: sorted, rank: sorted[4].value };
      if (straight) return { type: 'straight', cards: sorted, rank: sorted[4].value };
      return null;
    }
    return null;
  }

  private rankCounts(cards: Card[]): Record<number, number> {
    const r: Record<number, number> = {};
    for (const c of cards) r[c.rank] = (r[c.rank] || 0) + 1;
    return r;
  }

  private isStraight(cards: Card[]): boolean {
    for (let i = 1; i < cards.length; i++) {
      if (cards[i].rank !== cards[i - 1].rank + 1) return false;
    }
    return true;
  }
}
