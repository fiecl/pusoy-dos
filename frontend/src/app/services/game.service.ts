import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Difficulty, EndMode, PublicMatch } from '../models/game.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class GameService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private base = '/api';

  private opts() {
    return { headers: this.auth.authHeaders() };
  }

  newMatch(difficulty: Difficulty, endMode: EndMode, rounds: number): Observable<PublicMatch> {
    return this.http.post<PublicMatch>(
      `${this.base}/match/new`,
      { difficulty, endMode, rounds },
      this.opts(),
    );
  }

  getMatch(id: string): Observable<PublicMatch> {
    return this.http.get<PublicMatch>(`${this.base}/match/${id}`, this.opts());
  }

  play(id: string, cardIds: string[]): Observable<PublicMatch> {
    return this.http.post<PublicMatch>(
      `${this.base}/match/${id}/play`,
      { cardIds },
      this.opts(),
    );
  }

  pass(id: string): Observable<PublicMatch> {
    return this.http.post<PublicMatch>(`${this.base}/match/${id}/pass`, {}, this.opts());
  }

  nextRound(id: string): Observable<PublicMatch> {
    return this.http.post<PublicMatch>(
      `${this.base}/match/${id}/next-round`, {}, this.opts(),
    );
  }
  autoPlay(id: string): Observable<PublicMatch> {
    return this.http.post<PublicMatch>(
      `${this.base}/match/${id}/auto-play`, {}, this.opts(),
    );
  }
}
