import { Component, ChangeDetectorRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './services/game.service';
import { AuthService } from './services/auth.service';
import {
  GameAction, PublicGameState, PublicMatch,
} from './models/game.models';
import { BoardComponent } from './components/board/board.component';
import { SetupComponent, SetupResult } from './components/setup/setup.component';
import { RoundEndComponent } from './components/round-end/round-end.component';
import { MatchEndComponent } from './components/match-end/match-end.component';
import { LoginComponent } from './components/login/login.component';

const CPU_STEP_MS = 850;
const THINK_MS = 400;

type View = 'login' | 'setup' | 'play' | 'round-end' | 'match-end';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule, BoardComponent, SetupComponent, RoundEndComponent,
    MatchEndComponent, LoginComponent,
  ],
  template: `
    <ng-container [ngSwitch]="view()">
      <app-login
        *ngSwitchCase="'login'"
        (ready)="onLoggedIn()"
        (guest)="onGuest()"
      />

      <app-setup
        *ngSwitchCase="'setup'"
        (start)="startMatch($event)"
        (loggedOut)="returnToLogin()"
      />

      <app-board
        *ngSwitchCase="'play'"
        [match]="match()!"
        [state]="displayState() ?? match()!.game"
        [isAnimating]="animating()"
        [liveMessage]="liveMessage()"
        (play)="playCards($event)"
        (pass)="passTurn()"
        (newGame)="goToSetup()"
      />

      <app-round-end
        *ngSwitchCase="'round-end'"
        [match]="match()!"
        (next)="goNextRound()"
        (newMatch)="goToSetup()"
      />

      <app-match-end
        *ngSwitchCase="'match-end'"
        [match]="match()!"
        (newMatch)="goToSetup()"
        (home)="goToSetup()"
      />
    </ng-container>

    <div *ngIf="error()" class="toast" (click)="error.set(null)">
      <strong>Oops:</strong> {{ error() }}
    </div>
  `,
  styles: [`
    .toast {
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--red);
      color: #fff;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 14px;
      z-index: 100;
      box-shadow: 0 6px 18px rgba(0,0,0,0.4);
      cursor: pointer;
    }
  `],
})
export class AppComponent {
  private gs = inject(GameService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  match = signal<PublicMatch | null>(null);
  private pendingMatch: PublicMatch | null = null;
  displayState = signal<PublicGameState | null>(null);
  liveMessage = signal<string | null>(null);
  animating = signal(false);
  error = signal<string | null>(null);

  guestMode = signal(false);

  /** The current UI view, derived from auth + match state. */
  view = computed<View>(() => {
    const m = this.match();
    if (!this.auth.user() && !this.guestMode()) return 'login';
    if (!m) return 'setup';
    if (m.matchOver) return 'match-end';
    if (m.game.roundOver) return 'round-end';
    return 'play';
  });

  onLoggedIn(): void {
    this.guestMode.set(false);
  }

  onGuest(): void {
    this.guestMode.set(true);
  }

  returnToLogin(): void {
    this.auth.logout();
    this.guestMode.set(false);
    this.match.set(null);
  }

  startMatch(setup: SetupResult): void {
    this.error.set(null);
    this.gs.newMatch(setup.difficulty, setup.endMode, setup.rounds).subscribe({
      next: m => this.handleResponse(null, m),
      error: e => this.showError(e),
    });
  }

  playCards(cardIds: string[]): void {
    if (!this.match() || this.animating()) return;
    const prev = this.match()!.game;
    const id = this.match()!.id;
    this.gs.play(id, cardIds).subscribe({
      next: m => this.handleResponse(prev, m),
      error: e => this.showError(e),
    });
  }

  passTurn(): void {
    if (!this.match() || this.animating()) return;
    const prev = this.match()!.game;
    this.gs.pass(this.match()!.id).subscribe({
      next: m => this.handleResponse(prev, m),
      error: e => this.showError(e),
    });
  }

  goNextRound(): void {
    if (!this.match()) return;
    this.gs.nextRound(this.match()!.id).subscribe({
      next: m => this.handleResponse(null, m),
      error: e => this.showError(e),
    });
  }

  goToSetup(): void {
    this.match.set(null);
    this.displayState.set(null);
    this.liveMessage.set(null);
    this.animating.set(false);
    // Refresh user stats after a match ends — the backend updated them.
    this.auth.refreshMe();
  }

  private handleResponse(prev: PublicGameState | null, next: PublicMatch): void {
    const actions = next.game.actionLog ?? [];
    if (actions.length === 0 || !prev) {
      this.commit(next);
      return;
    }
    this.animating.set(true);
    this.pendingMatch = next;
    this.displayState.set(clone(prev));
    this.liveMessage.set(prev.message);
    this.cdr.markForCheck();
    this.stepActions([...actions], next.game, THINK_MS);
  }

  private stepActions(queue: GameAction[], final: PublicGameState, delay: number): void {
    if (queue.length === 0) {
      setTimeout(() => this.commit(this.pendingMatch ?? this.match()!), 300);
      return;
    }
    const action = queue.shift()!;
    setTimeout(() => {
      this.applyAction(action, final);
      this.cdr.markForCheck();
      const nextDelay =
        action.action === 'trick_end' ? 500 :
        action.action === 'finish'    ? 700 :
        action.playerId === 0         ? 400 :
        CPU_STEP_MS;
      this.stepActions(queue, final, nextDelay);
    }, delay);
  }

  private applyAction(a: GameAction, final: PublicGameState): void {
    const ds = this.displayState();
    if (!ds) return;
    this.liveMessage.set(a.message);

    if (a.action === 'play' || a.action === 'pass') {
      if (a.playerId === 0) {
        ds.you = { ...ds.you, handSize: a.handSizeAfter, passed: a.action === 'pass' };
        if (a.action === 'play') ds.you = { ...ds.you, hand: final.you.hand };
      } else {
        ds.opponents = ds.opponents.map(o =>
          o.id === a.playerId
            ? { ...o, handSize: a.handSizeAfter, passed: a.action === 'pass' }
            : o
        );
      }
    }

    if (a.action === 'play') {
      ds.currentCombo = a.combo;
      ds.currentComboOwner = a.playerId;
      ds.playHistory = [...ds.playHistory, { playerId: a.playerId, combo: a.combo! }];
      ds.currentPlayer = nextPlayerVisually(ds, a.playerId);
    } else if (a.action === 'pass') {
      ds.currentPlayer = nextPlayerVisually(ds, a.playerId);
    } else if (a.action === 'trick_end') {
      ds.currentCombo = null;
      ds.currentComboOwner = null;
      ds.currentPlayer = a.playerId;
      ds.you = { ...ds.you, passed: false };
      ds.opponents = ds.opponents.map(o => ({ ...o, passed: false }));
    } else if (a.action === 'finish') {
      ds.finishers = [...ds.finishers, a.playerId];
    }
    this.displayState.set(ds);
  }

  private commit(next: PublicMatch): void {
    this.match.set(next);
    this.displayState.set(null);
    this.liveMessage.set(null);
    this.animating.set(false);
    this.pendingMatch = null;

    if (next.matchOver) {
      // After a match ends, refresh user stats.
      this.auth.refreshMe();
    }
    this.cdr.markForCheck();
  }

  private showError(e: any): void {
    const msg = e?.error?.error || e?.message || 'Something went wrong';
    this.error.set(msg);
    this.animating.set(false);
    this.pendingMatch = null;
    this.displayState.set(null);
    this.liveMessage.set(null);
    setTimeout(() => this.error.set(null), 3000);
  }
}

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)); }

function nextPlayerVisually(ds: PublicGameState, from: number): number {
  for (let i = 1; i < 4; i++) {
    const cand = (from + i) % 4;
    const player = cand === 0 ? ds.you : ds.opponents.find(o => o.id === cand);
    if (!player) continue;
    if (player.handSize === 0) continue;
    if (player.passed) continue;
    return cand;
  }
  return from;
}
