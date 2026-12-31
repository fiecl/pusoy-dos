import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './services/game.service';
import {
  Difficulty, GameAction, PublicGameState,
} from './models/game.models';
import { BoardComponent } from './components/board/board.component';
import { DifficultyComponent } from './components/difficulty/difficulty.component';

/** Milliseconds between CPU action animations. */
const CPU_STEP_MS = 850;
/** First "thinking" pause before any CPU acts. */
const THINK_MS = 400;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, BoardComponent, DifficultyComponent],
  template: `
    <app-difficulty
      *ngIf="!state"
      (start)="startGame($event)"
    />
    <app-board
      *ngIf="state"
      [state]="displayState ?? state"
      [isAnimating]="animating"
      [liveMessage]="liveMessage"
      (play)="playCards($event)"
      (pass)="passTurn()"
      (newGame)="resetGame()"
    />
    <div *ngIf="error" class="toast" (click)="error = null">
      <strong>Oops:</strong> {{ error }}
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
  private cdr = inject(ChangeDetectorRef);

  /** Authoritative state from the server. */
  state: PublicGameState | null = null;
  /** State shown to the user during the animation of CPU turns. */
  displayState: PublicGameState | null = null;
  /** Current live message while animating. */
  liveMessage: string | null = null;
  animating = false;
  error: string | null = null;

  startGame(difficulty: Difficulty): void {
    this.error = null;
    this.gs.newGame(difficulty).subscribe({
      next: s => this.handleResponse(null, s),
      error: e => this.showError(e),
    });
  }

  playCards(cardIds: string[]): void {
    if (!this.state || this.animating) return;
    const id = this.state.id;
    const prev = this.state;
    this.gs.play(id, cardIds).subscribe({
      next: s => this.handleResponse(prev, s),
      error: e => this.showError(e),
    });
  }

  passTurn(): void {
    if (!this.state || this.animating) return;
    const prev = this.state;
    this.gs.pass(this.state.id).subscribe({
      next: s => this.handleResponse(prev, s),
      error: e => this.showError(e),
    });
  }

  resetGame(): void {
    this.state = null;
    this.displayState = null;
    this.liveMessage = null;
    this.animating = false;
  }

  /**
   * Walk through the actionLog with delays so CPU turns feel like real plays.
   * We mutate a "displayState" so the board renders each step, then commit
   * the final state once the queue is empty.
   */
  private handleResponse(prev: PublicGameState | null, next: PublicGameState): void {
    const actions = next.actionLog ?? [];

    // Nothing to animate or no previous state (first load) — just commit.
    if (actions.length === 0 || !prev) {
      this.commit(next);
      return;
    }

    // Start from the previous state we had on screen, and apply actions in
    // order with delays. We clone the state so we don't mutate the live object.
    this.animating = true;
    this.displayState = clone(prev);
    this.liveMessage = prev.message;
    this.cdr.markForCheck();

    this.stepActions([...actions], next, THINK_MS);
  }

  private stepActions(queue: GameAction[], final: PublicGameState, delay: number): void {
    if (queue.length === 0) {
      // Finished: apply the final authoritative state.
      setTimeout(() => this.commit(final), 250);
      return;
    }
    const action = queue.shift()!;

    setTimeout(() => {
      this.applyAction(action, final);
      this.cdr.markForCheck();
      // Human's play is already "instant" — shorter pause after it.
      const nextDelay = action.playerId === 0 ? 400 : CPU_STEP_MS;
      this.stepActions(queue, final, nextDelay);
    }, delay);
  }

  private applyAction(a: GameAction, final: PublicGameState): void {
    if (!this.displayState) return;
    const ds = this.displayState;
    this.liveMessage = a.message;

    // Update the acting player's hand size + passed flag.
    if (a.playerId === 0) {
      ds.you = { ...ds.you, handSize: a.handSizeAfter, passed: a.action === 'pass' };
      // Sync the hand from the final state (don't try to compute which cards left).
      if (a.action === 'play') ds.you = { ...ds.you, hand: final.you.hand };
    } else {
      ds.opponents = ds.opponents.map(o =>
        o.id === a.playerId
          ? { ...o, handSize: a.handSizeAfter, passed: a.action === 'pass' }
          : o
      );
    }

    if (a.action === 'play') {
      ds.currentCombo = a.combo;
      ds.currentComboOwner = a.playerId;
      ds.playHistory = [...ds.playHistory, { playerId: a.playerId, combo: a.combo! }];
      // Advance current player visually to "next" — approximated as next mod 4 that still has cards.
      ds.currentPlayer = nextPlayerVisually(ds, a.playerId);
    } else if (a.action === 'pass') {
      ds.currentPlayer = nextPlayerVisually(ds, a.playerId);
    } else if (a.action === 'trick_end') {
      ds.currentCombo = null;
      ds.currentComboOwner = null;
      ds.currentPlayer = a.playerId;
      ds.you = { ...ds.you, passed: false };
      ds.opponents = ds.opponents.map(o => ({ ...o, passed: false }));
    }
  }

  private commit(next: PublicGameState): void {
    this.state = next;
    this.displayState = null;
    this.liveMessage = null;
    this.animating = false;
    this.cdr.markForCheck();
  }

  private showError(e: any): void {
    const msg = e?.error?.error || e?.message || 'Something went wrong';
    this.error = msg;
    this.animating = false;
    this.displayState = null;
    this.liveMessage = null;
    setTimeout(() => this.error = null, 3000);
  }
}

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

function nextPlayerVisually(ds: PublicGameState, from: number): number {
  // Simple visual heuristic: advance to the next player who hasn't passed and
  // still has cards. We only need this so the "Thinking" pill moves to roughly
  // the right opponent during animation — the final state commit corrects it.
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
