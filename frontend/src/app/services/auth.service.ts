import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, Observable, tap } from 'rxjs';

export interface UserStats {
  matchesPlayed: number;
  matchesWon: number;
  roundsPlayed: number;
  roundsWon: number;
  totalPoints: number;
}

export interface User {
  id: string;
  username: string;
  createdAt: string;
  avatarUrl: string | null;
  stats: UserStats;
}

export interface AuthResponse {
  user: User;
  token: string;
}

const TOKEN_KEY = 'pusoy-dos-token';
const USER_KEY = 'pusoy-dos-user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private base = '/api/auth';

  /** Reactive signals so components can react to login state. */
  user = signal<User | null>(null);
  token = signal<string | null>(null);

  constructor() {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = localStorage.getItem(USER_KEY);
    if (storedToken && storedUser) {
      try {
        this.token.set(storedToken);
        this.user.set(JSON.parse(storedUser));
        // Refresh in background to check token validity.
        this.refreshMe().catch(() => this.clearSession());
      } catch {
        this.clearSession();
      }
    }
  }

  /** Call this before sending authenticated requests. */
  authHeaders(): HttpHeaders {
    const t = this.token();
    if (!t) return new HttpHeaders();
    return new HttpHeaders({ authorization: `Bearer ${t}` });
  }

  register(username: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/register`, { username, password })
      .pipe(tap(r => this.setSession(r)));
  }

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.base}/login`, { username, password })
      .pipe(tap(r => this.setSession(r)));
  }

  logout(): void {
    this.clearSession();
  }

  async refreshMe(): Promise<User | null> {
    try {
      const r = await firstValueFrom(
        this.http.get<{ user: User }>(`${this.base}/me`, { headers: this.authHeaders() }),
      );
      this.user.set(r.user);
      localStorage.setItem(USER_KEY, JSON.stringify(r.user));
      return r.user;
    } catch {
      return null;
    }
  }

  /** Replace the current user with an updated version (e.g. after avatar upload). */
  updateUser(u: User): void {
    this.user.set(u);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  }

  private setSession(r: AuthResponse): void {
    this.user.set(r.user);
    this.token.set(r.token);
    localStorage.setItem(TOKEN_KEY, r.token);
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
  }

  private clearSession(): void {
    this.user.set(null);
    this.token.set(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}
