import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Difficulty, PublicGameState } from '../models/game.models';

@Injectable({ providedIn: 'root' })
export class GameService {
  private http = inject(HttpClient);
  private base = '/api';

  newGame(difficulty: Difficulty): Observable<PublicGameState> {
    return this.http.post<PublicGameState>(`${this.base}/game/new`, { difficulty });
  }

  getState(id: string): Observable<PublicGameState> {
    return this.http.get<PublicGameState>(`${this.base}/game/${id}`);
  }

  play(id: string, cardIds: string[]): Observable<PublicGameState> {
    return this.http.post<PublicGameState>(`${this.base}/game/${id}/play`, { cardIds });
  }

  pass(id: string): Observable<PublicGameState> {
    return this.http.post<PublicGameState>(`${this.base}/game/${id}/pass`, {});
  }
}
