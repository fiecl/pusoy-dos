import { Component, ChangeDetectorRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './services/game.service';
import { AscendService } from './services/ascend.service';
import { AuthService } from './services/auth.service';
import {
  GameAction, PublicGameState, PublicMatch,
} from './models/game.models';
import {
  AscendAction, PublicAscendMatch, PublicAscendState,
} from './models/ascend.models';

import { BoardComponent } from './components/board/board.component';
import { SetupComponent, SetupResult } from './components/setup/setup.component';
import { RoundEndComponent } from './components/round-end/round-end.component';
import { MatchEndComponent } from './components/match-end/match-end.component';
import { LoginComponent } from './components/login/login.component';
import { AscendBoardComponent } from './components/ascend-board/ascend-board.component';
import { AscendRoundEndComponent } from './components/ascend-round-end/ascend-round-end.component';
import { AscendMatchEndComponent } from './components/ascend-match-end/ascend-match-end.component';
import { AscendSurvivalBoardComponent } from './components/ascend-survival-board/ascend-survival-board.component';
import { AscendSurvivalRoundEndComponent } from './components/ascend-survival-round-end/ascend-survival-round-end.component';
import { AscendSurvivalMatchEndComponent } from './components/ascend-survival-match-end/ascend-survival-match-end.component';

const CPU_STEP_MS = 850;
const THINK_MS = 400;

type View =
  | 'login' | 'setup'
  | 'pd-play' | 'pd-round-end' | 'pd-match-end'
  | 'asc-play' | 'asc-round-end' | 'asc-match-end'
  | 'surv-play' | 'surv-round-end' | 'surv-match-end';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule, BoardComponent, SetupComponent, RoundEndComponent,
    MatchEndComponent, LoginComponent,
    AscendBoardComponent, AscendRoundEndComponent, AscendMatchEndComponent,
    AscendSurvivalBoardComponent, AscendSurvivalRoundEndComponent, AscendSurvivalMatchEndComponent,
  ],
  template: `
    <ng-container [ngSwitch]="view()">
      <app-login *ngSwitchCase="'login'"
        (ready)="onLoggedIn()" (guest)="onGuest()" />

      <app-setup *ngSwitchCase="'setup'"
        [savedMatch]="savedAscMatch()"
        (start)="startMatch($event)"
        (resumeSaved)="resumeSavedMatch()"
        (discardSaved)="discardSavedMatch()"
        (loggedOut)="returnToLogin()" />

      <!-- Pusoy Dos -->
      <app-board *ngSwitchCase="'pd-play'"
        [match]="pdMatch()!"
        [state]="pdDisplayState() ?? pdMatch()!.game"
        [isAnimating]="animating()"
        [liveMessage]="liveMessage()"
        (play)="pdPlayCards($event)"
        (pass)="pdPass()"
        (newGame)="goToSetup()" />
      <app-round-end *ngSwitchCase="'pd-round-end'"
        [match]="pdMatch()!"
        (next)="pdNextRound()"
        (newMatch)="goToSetup()" />
      <app-match-end *ngSwitchCase="'pd-match-end'"
        [match]="pdMatch()!"
        (newMatch)="goToSetup()"
        (home)="goToSetup()" />

      <!-- Ascend -->
      <app-ascend-board *ngSwitchCase="'asc-play'"
        [match]="ascMatch()!"
        [state]="ascDisplayState() ?? ascMatch()!.game"
        [isAnimating]="animating()"
        [liveMessage]="liveMessage()"
        (play)="ascPlayCards($event)"
        (pass)="ascPass()"
        (newGame)="goToSetup()" />
      <app-ascend-round-end *ngSwitchCase="'asc-round-end'"
        [match]="ascMatch()!"
        (next)="ascNextRound()" />
      <app-ascend-match-end *ngSwitchCase="'asc-match-end'"
        [match]="ascMatch()!"
        (newMatch)="goToSetup()"
        (home)="goToSetup()" />

      <!-- Ascend Survival -->
      <app-ascend-survival-board *ngSwitchCase="'surv-play'"
        [match]="ascMatch()!"
        [state]="ascDisplayState() ?? ascMatch()!.game"
        [isAnimating]="animating()"
        [liveMessage]="liveMessage()"
        (play)="ascPlayCards($event)"
        (pass)="ascPass()"
        (autoPlay)="ascAutoPlay()"
        (newGame)="goToSetup()" />
      <app-ascend-survival-round-end *ngSwitchCase="'surv-round-end'"
        [match]="ascMatch()!"
        (next)="ascNextRound()"
        (home)="goToSetup()" />
      <app-ascend-survival-match-end *ngSwitchCase="'surv-match-end'"
        [match]="ascMatch()!"
        (newMatch)="goToSetup()"
        (home)="goToSetup()" />
    </ng-container>

    <div *ngIf="error()" class="toast" (click)="error.set(null)">
      <strong>Oops:</strong> {{ error() }}
    </div>
  `,
  styles: [`
    .toast {
      position: fixed; top: 20px; left: 50%;
      transform: translateX(-50%);
      background: var(--red); color: #fff;
      padding: 10px 18px; border-radius: 10px;
      font-size: 14px; z-index: 100;
      box-shadow: 0 6px 18px rgba(0,0,0,0.4);
      cursor: pointer;
    }
  `],
})
export class AppComponent {
  private pdSvc = inject(GameService);
  private ascSvc = inject(AscendService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  pdMatch = signal<PublicMatch | null>(null);
  ascMatch = signal<PublicAscendMatch | null>(null);
  /** An in-progress match saved on the backend that the user can resume. */
  savedAscMatch = signal<PublicAscendMatch | null>(null);
  private pendingPd: PublicMatch | null = null;
  private pendingAsc: PublicAscendMatch | null = null;
  pdDisplayState = signal<PublicGameState | null>(null);
  ascDisplayState = signal<PublicAscendState | null>(null);
  liveMessage = signal<string | null>(null);
  animating = signal(false);
  error = signal<string | null>(null);
  guestMode = signal(false);

  view = computed<View>(() => {
    if (!this.auth.user() && !this.guestMode()) return 'login';
    const pm = this.pdMatch();
    const am = this.ascMatch();
    if (pm) {
      if (pm.matchOver) return 'pd-match-end';
      if (pm.game.roundOver) return 'pd-round-end';
      return 'pd-play';
    }
    if (am) {
      const survival = am.config.mode === 'survival';
      if (am.matchOver) return survival ? 'surv-match-end' : 'asc-match-end';
      if (am.game.roundOver) return survival ? 'surv-round-end' : 'asc-round-end';
      return survival ? 'surv-play' : 'asc-play';
    }
    return 'setup';
  });

  onLoggedIn() {
    this.guestMode.set(false);
    this.checkForSavedMatch();
  }
  onGuest() { this.guestMode.set(true); }

  constructor() {
    // If the browser already has a stored token, check right away.
    if (this.auth.user()) this.checkForSavedMatch();
  }

  private checkForSavedMatch(): void {
    this.ascSvc.getActive().subscribe({
      next: m => this.savedAscMatch.set(m),
      error: () => this.savedAscMatch.set(null),
    });
  }

  resumeSavedMatch(): void {
    const saved = this.savedAscMatch();
    if (!saved) return;
    this.savedAscMatch.set(null);
    // Jump straight into the board — state is already up-to-date from the server.
    this.ascMatch.set(saved);
  }

  discardSavedMatch(): void {
    this.ascSvc.discardActive().subscribe({
      next: () => this.savedAscMatch.set(null),
      error: () => this.savedAscMatch.set(null),  // clear optimistically
    });
  }

  returnToLogin_wrapper() {}
  returnToLogin() {
    this.auth.logout();
    this.guestMode.set(false);
    this.pdMatch.set(null);
    this.ascMatch.set(null);
  }

  startMatch(s: SetupResult): void {
    this.error.set(null);
    if (s.gameType === 'pusoy-dos') {
      this.pdSvc.newMatch(s.difficulty, s.endMode, s.rounds).subscribe({
        next: m => this.handlePdResponse(null, m),
        error: e => this.showError(e),
      });
    } else {
      this.ascSvc.newMatch({
        mode: s.ascendMode,
        difficulty: s.difficulty,
        playerCount: s.ascendPlayerCount,
      }).subscribe({
        next: m => this.handleAscResponse(null, m),
        error: e => this.showError(e),
      });
    }
  }

  /* -------- Pusoy Dos -------- */
  pdPlayCards(cardIds: string[]) {
    if (!this.pdMatch() || this.animating()) return;
    const prev = this.pdMatch()!.game;
    this.pdSvc.play(this.pdMatch()!.id, cardIds).subscribe({
      next: m => this.handlePdResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  pdPass() {
    if (!this.pdMatch() || this.animating()) return;
    const prev = this.pdMatch()!.game;
    this.pdSvc.pass(this.pdMatch()!.id).subscribe({
      next: m => this.handlePdResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  pdAutoPlay() {
    if (!this.pdMatch() || this.animating()) return;
    const prev = this.pdMatch()!.game;
    this.pdSvc.autoPlay(this.pdMatch()!.id).subscribe({
      next: m => this.handlePdResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  pdNextRound() {
    if (!this.pdMatch()) return;
    this.pdSvc.nextRound(this.pdMatch()!.id).subscribe({
      next: m => this.handlePdResponse(null, m),
      error: e => this.showError(e),
    });
  }

  /* -------- Ascend -------- */
  ascPlayCards(ev: { cardIds: string[]; useReversal: boolean }) {
    if (!this.ascMatch() || this.animating()) return;
    const prev = this.ascMatch()!.game;
    this.ascSvc.play(this.ascMatch()!.id, ev.cardIds, ev.useReversal).subscribe({
      next: m => this.handleAscResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  ascPass() {
    if (!this.ascMatch() || this.animating()) return;
    const prev = this.ascMatch()!.game;
    this.ascSvc.pass(this.ascMatch()!.id).subscribe({
      next: m => this.handleAscResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  ascAutoPlay() {
    if (!this.ascMatch() || this.animating()) return;
    const prev = this.ascMatch()!.game;
    this.ascSvc.autoPlay(this.ascMatch()!.id).subscribe({
      next: m => this.handleAscResponse(prev, m),
      error: e => this.showError(e),
    });
  }
  ascNextRound() {
    if (!this.ascMatch()) return;
    this.ascSvc.nextRound(this.ascMatch()!.id).subscribe({
      next: m => this.handleAscResponse(null, m),
      error: e => this.showError(e),
    });
  }

  goToSetup() {
    this.pdMatch.set(null);
    this.ascMatch.set(null);
    this.pdDisplayState.set(null);
    this.ascDisplayState.set(null);
    this.liveMessage.set(null);
    this.animating.set(false);
    this.auth.refreshMe();
    // Re-check for a saved match in case a new one was auto-persisted during
    // the finished match's cleanup.
    if (this.auth.user()) this.checkForSavedMatch();
  }

  /* -------- Shared animation stepper (PD) -------- */
  private handlePdResponse(prev: PublicGameState | null, next: PublicMatch) {
    const actions = next.game.actionLog ?? [];
    if (actions.length === 0 || !prev) { this.commitPd(next); return; }
    this.animating.set(true);
    this.pendingPd = next;
    this.pdDisplayState.set(clone(prev));
    this.liveMessage.set(prev.message);
    this.cdr.markForCheck();
    this.stepPdActions([...actions], next.game, THINK_MS);
  }

  private stepPdActions(queue: GameAction[], final: PublicGameState, delay: number): void {
    if (queue.length === 0) {
      setTimeout(() => this.commitPd(this.pendingPd ?? this.pdMatch()!), 300);
      return;
    }
    const a = queue.shift()!;
    setTimeout(() => {
      this.applyPdAction(a, final);
      this.cdr.markForCheck();
      const nd = a.action === 'trick_end' ? 500 :
                 a.action === 'finish' ? 700 :
                 a.playerId === 0 ? 400 : CPU_STEP_MS;
      this.stepPdActions(queue, final, nd);
    }, delay);
  }

  private applyPdAction(a: GameAction, final: PublicGameState): void {
    const ds = this.pdDisplayState();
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
            : o);
      }
    }
    if (a.action === 'play') {
      ds.currentCombo = a.combo;
      ds.currentComboOwner = a.playerId;
      ds.playHistory = [...ds.playHistory, { playerId: a.playerId, combo: a.combo! }];
      ds.currentPlayer = nextPlayerVisually(ds.you, ds.opponents, a.playerId);
    } else if (a.action === 'pass') {
      ds.currentPlayer = nextPlayerVisually(ds.you, ds.opponents, a.playerId);
    } else if (a.action === 'trick_end') {
      ds.currentCombo = null;
      ds.currentComboOwner = null;
      ds.currentPlayer = a.playerId;
      ds.you = { ...ds.you, passed: false };
      ds.opponents = ds.opponents.map(o => ({ ...o, passed: false }));
    } else if (a.action === 'finish') {
      ds.finishers = [...ds.finishers, a.playerId];
    }
    this.pdDisplayState.set(ds);
  }

  private commitPd(next: PublicMatch): void {
    this.pdMatch.set(next);
    this.pdDisplayState.set(null);
    this.liveMessage.set(null);
    this.animating.set(false);
    this.pendingPd = null;
    if (next.matchOver) this.auth.refreshMe();
    this.cdr.markForCheck();
  }

  /* -------- Ascend animation stepper -------- */
  private handleAscResponse(prev: PublicAscendState | null, next: PublicAscendMatch) {
    const actions = next.game.actionLog ?? [];
    if (actions.length === 0 || !prev) { this.commitAsc(next); return; }
    this.animating.set(true);
    this.pendingAsc = next;
    this.ascDisplayState.set(clone(prev));
    this.liveMessage.set(prev.message);
    this.cdr.markForCheck();
    this.stepAscActions([...actions], next.game, THINK_MS);
  }

  private stepAscActions(queue: AscendAction[], final: PublicAscendState, delay: number): void {
    if (queue.length === 0) {
      setTimeout(() => this.commitAsc(this.pendingAsc ?? this.ascMatch()!), 300);
      return;
    }
    const a = queue.shift()!;
    setTimeout(() => {
      this.applyAscAction(a, final);
      this.cdr.markForCheck();

      // --- If the human just emptied their hand (qualify) OR the finish action
      // belongs to the human AND the final state is spectator mode, fast-commit
      // the final state so the UI flips to the spectator view immediately
      // instead of waiting for the long CPU animation chain to complete. ---
      const humanJustQualified =
        a.playerId === 0 &&
        (a.action === 'finish' ||
          (a.action === 'play' && a.handSizeAfter === 0));
      if (humanJustQualified && final.spectatorMode && this.pendingAsc) {
        setTimeout(() => this.commitAsc(this.pendingAsc!), 600);
        return;
      }

      const nd = a.action === 'trick_end' ? 500 :
                 a.action === 'finish' ? 700 :
                 a.action === 'reversal' ? 800 :
                 a.playerId === 0 ? 400 : CPU_STEP_MS;
      this.stepAscActions(queue, final, nd);
    }, delay);
  }

  private applyAscAction(a: AscendAction, final: PublicAscendState): void {
    const ds = this.ascDisplayState();
    if (!ds) return;
    this.liveMessage.set(a.message);
    if (a.action === 'reversal') {
      ds.reversalActive = true;
      if (a.playerId === 0) ds.you = { ...ds.you, hasReversal: false };
      else ds.opponents = ds.opponents.map(o =>
        o.id === a.playerId ? { ...o, hasReversal: false } : o);
    } else if (a.action === 'play' || a.action === 'pass') {
      if (a.playerId === 0) {
        ds.you = { ...ds.you, handSize: a.handSizeAfter, passed: a.action === 'pass' };
        if (a.action === 'play') ds.you = { ...ds.you, hand: final.you.hand };
      } else {
        ds.opponents = ds.opponents.map(o =>
          o.id === a.playerId
            ? { ...o, handSize: a.handSizeAfter, passed: a.action === 'pass' }
            : o);
      }
    }
    if (a.action === 'play') {
      ds.currentCombo = a.combo;
      ds.currentComboOwner = a.playerId;
      ds.playHistory = [...ds.playHistory, {
        playerId: a.playerId, combo: a.combo!, reversed: ds.reversalActive,
      }];
      ds.currentPlayer = nextPlayerVisually(ds.you, ds.opponents, a.playerId);
    } else if (a.action === 'pass') {
      ds.currentPlayer = nextPlayerVisually(ds.you, ds.opponents, a.playerId);
    } else if (a.action === 'trick_end') {
      ds.currentCombo = null;
      ds.currentComboOwner = null;
      ds.currentPlayer = a.playerId;
      ds.reversalActive = false;
      ds.you = { ...ds.you, passed: false };
      ds.opponents = ds.opponents.map(o => ({ ...o, passed: false }));
    } else if (a.action === 'finish') {
      ds.finishers = [...ds.finishers, a.playerId];
    }
    this.ascDisplayState.set(ds);
  }

  private commitAsc(next: PublicAscendMatch): void {
    this.ascMatch.set(next);
    this.ascDisplayState.set(null);
    this.liveMessage.set(null);
    this.animating.set(false);
    this.pendingAsc = null;
    if (next.matchOver) this.auth.refreshMe();
    this.cdr.markForCheck();
  }

  private showError(e: any): void {
    const msg = e?.error?.error || e?.message || 'Something went wrong';
    this.error.set(msg);
    this.animating.set(false);
    this.pendingPd = null; this.pendingAsc = null;
    this.pdDisplayState.set(null); this.ascDisplayState.set(null);
    this.liveMessage.set(null);
    setTimeout(() => this.error.set(null), 3000);
  }
}

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)); }

function nextPlayerVisually(you: any, opponents: any[], from: number): number {
  for (let i = 1; i < 4; i++) {
    const cand = (from + i) % 4;
    const player = cand === 0 ? you : opponents.find(o => o.id === cand);
    if (!player) continue;
    if (player.handSize === 0) continue;
    if (player.passed) continue;
    return cand;
  }
  return from;
}
