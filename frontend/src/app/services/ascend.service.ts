import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { AscendMode, Difficulty, PublicAscendMatch } from '../models/ascend.models';
import { AuthService } from './auth.service';
import { Card } from '../models/game.models';

@Injectable({ providedIn: 'root' })
export class AscendService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = '/api/ascend';
  private opts() { return { headers: this.auth.authHeaders() }; }

  newMatch(opts: {
    mode: AscendMode;
    difficulty: Difficulty;
    playerCount: number;
    rounds?: number;
  }): Observable<PublicAscendMatch> {
    return this.http.post<PublicAscendMatch>(`${this.base}/new`, opts, this.opts());
  }
  play(id: string, cardIds: string[], useReversal: boolean): Observable<PublicAscendMatch> {
    return this.http.post<PublicAscendMatch>(
      `${this.base}/${id}/play`, { cardIds, useReversal }, this.opts(),
    );
  }
  pass(id: string): Observable<PublicAscendMatch> {
    return this.http.post<PublicAscendMatch>(`${this.base}/${id}/pass`, {}, this.opts());
  }
  nextRound(id: string): Observable<PublicAscendMatch> {
    return this.http.post<PublicAscendMatch>(`${this.base}/${id}/next-round`, {}, this.opts());
  }
  autoPlay(id: string): Observable<PublicAscendMatch> {
    return this.http.post<PublicAscendMatch>(`${this.base}/${id}/auto-play`, {}, this.opts());
  }
  /** Returns the saved in-progress match, or null if none exists. */
  getActive(): Observable<PublicAscendMatch | null> {
    return this.http.get<PublicAscendMatch>(`${this.base}/active`, {
      ...this.opts(),
      observe: 'response',
    }).pipe(
      map(r => r.status === 204 ? null : (r.body as PublicAscendMatch)),
    );
  }
  discardActive(): Observable<void> {
    return this.http.delete<void>(`${this.base}/active`, this.opts());
  }
}

const FIVE_CARD_STRENGTH: Record<string, number> = {
  single: 0, pair: 0, triple: 0, four_kind: 0,
  straight: 1, flush: 2, full_house: 3,
  four_kicker: 4, straight_flush: 5, five_kind: 6,
};

@Injectable({ providedIn: 'root' })
export class AscendComboService {
  /** Does attempt beat current? Mirrors the backend beats() so the UI can
   *  preview whether a selected play will actually win the trick. */
  beats(
    attempt: import('../models/ascend.models').AscendCombo,
    current: import('../models/ascend.models').AscendCombo | null,
  ): boolean {
    if (!current) return true;
    if (attempt.cards.length !== current.cards.length) return false;
    const size = attempt.cards.length;
    if (size === 1 || size === 2 || size === 3 || size === 4) {
      if (attempt.type !== current.type) return false;
      return attempt.rank > current.rank;
    }
    const a = FIVE_CARD_STRENGTH[attempt.type];
    const c = FIVE_CARD_STRENGTH[current.type];
    if (a !== c) return a > c;
    return attempt.rank > current.rank;
  }

  identify(cards: Card[], reversed: boolean): import('../models/ascend.models').AscendCombo | null {
    if (!cards || cards.length === 0) return null;
    const val = (c: any) => {
      const r = reversed ? (18 - c.rank) : c.rank;
      return r * 10 + suitRank(c.suit);
    };
    const sorted = [...cards].sort((a, b) => val(a) - val(b));
    const n = sorted.length;
    if (n === 1) return { type: 'single', cards: sorted, rank: val(sorted[0]) };
    if (n === 2) {
      if (sorted[0].rank === sorted[1].rank) return { type: 'pair', cards: sorted, rank: val(sorted[1]) };
      return null;
    }
    if (n === 3) {
      if (sorted[0].rank === sorted[1].rank && sorted[1].rank === sorted[2].rank) {
        return { type: 'triple', cards: sorted, rank: val(sorted[2]) };
      }
      return null;
    }
    if (n === 4) {
      if (sorted.every(c => c.rank === sorted[0].rank)) {
        return { type: 'four_kind', cards: sorted, rank: val(sorted[3]) };
      }
      return null;
    }
    if (n === 5) {
      const counts: Record<number, number> = {};
      for (const c of sorted) counts[c.rank] = (counts[c.rank] || 0) + 1;
      const groups = Object.values(counts).sort((a, b) => b - a);
      const flush = sorted.every(c => c.suit === sorted[0].suit);
      const ranks = [...new Set(sorted.map(c => c.rank))].sort((a, b) => a - b);
      const straight = ranks.length === 5 && ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);
      const top = val(sorted[sorted.length - 1]);
      if (groups[0] === 5) return { type: 'five_kind', cards: sorted, rank: top };
      if (flush && straight) return { type: 'straight_flush', cards: sorted, rank: top };
      if (groups[0] === 4) return { type: 'four_kicker', cards: sorted, rank: top };
      if (groups[0] === 3 && groups[1] === 2) return { type: 'full_house', cards: sorted, rank: top };
      if (flush) return { type: 'flush', cards: sorted, rank: top };
      if (straight) return { type: 'straight', cards: sorted, rank: top };
      return null;
    }
    return null;
  }
}

function suitRank(s: string): number {
  return { C: 1, S: 2, H: 3, D: 4 }[s as 'C'|'S'|'H'|'D'] ?? 0;
}
