import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent } from '../card/card.component';
import { OpponentComponent } from '../opponent/opponent.component';
import { PlayAreaComponent } from '../play-area/play-area.component';
import { HistoryComponent } from '../history/history.component';
import { AvatarComponent } from '../avatar/avatar.component';
import { ScoreboardComponent } from '../scoreboard/scoreboard.component';
import {
  Card, COMBO_LABEL, ComboType, PublicGameState, PublicMatch,
} from '../../models/game.models';
import { ComboService } from '../../services/combo.service';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    CommonModule, CardComponent, OpponentComponent, PlayAreaComponent,
    HistoryComponent, AvatarComponent, ScoreboardComponent,
  ],
  template: `
    <div class="board">
      <div class="top-bar">
        <div class="brand">
          <span class="brand-icon">🃏</span>
          <span class="brand-text">Pusoy Dos</span>
          <span class="difficulty pill" [class]="match.config.difficulty">
            {{ match.config.difficulty }}
          </span>
          <span class="mode pill" [class]="match.config.endMode">
            {{ match.config.endMode === 'first' ? 'First-winner' : 'Keep-playing' }}
          </span>
          <span class="round-pill">
            Round <strong>{{ match.currentRound }}</strong> / {{ match.config.rounds }}
          </span>
        </div>
        <button class="btn link" (click)="newGame.emit()">End match</button>
      </div>

      <div class="main-grid">
        <div class="stage-col">
          <div class="opponents">
            <app-opponent
              *ngFor="let opp of state.opponents"
              [player]="opp"
              [isActive]="state.currentPlayer === opp.id && !state.roundOver && !isAnimating"
            />
          </div>

          <div class="middle">
            <div class="message">{{ displayMessage }}</div>
            <app-play-area
              [currentCombo]="state.currentCombo"
              [ownerName]="ownerName"
            />
          </div>

          <div class="bottom">
            <div class="selection-bar" *ngIf="!state.roundOver">
              <div class="you-info">
                <app-avatar [theme]="state.you.theme" size="sm" [active]="isYourTurn && !isAnimating" />
                <div>
                  <div class="you-name">{{ state.you.name }}</div>
                  <div class="you-status">{{ youStatus }}</div>
                </div>
              </div>

              <div class="selection-info">
                <span *ngIf="selected.size > 0 && !selectedCombo" class="invalid">
                  ✗ Not a valid combo
                </span>
                <span *ngIf="selectedCombo" class="valid">
                  ✓ {{ comboLabel(selectedCombo.type) }}
                </span>
                <span *ngIf="selected.size === 0" class="muted">
                  Click cards to select
                </span>
              </div>

              <div class="actions">
                <button class="btn clear"
                  [disabled]="selected.size === 0 || !isYourTurn || isAnimating"
                  (click)="clearSelection()"
                >Clear</button>
                <button class="btn pass"
                  [disabled]="!canPass || isAnimating"
                  (click)="pass.emit()"
                >Pass</button>
                <button class="btn play"
                  [disabled]="!canPlay || isAnimating"
                  (click)="submitPlay()"
                >Play</button>
              </div>
            </div>

            <div class="hand">
              <app-card
                *ngFor="let c of sortedHand; trackBy: cardTrack"
                [card]="c"
                [selected]="selected.has(c.id)"
                [disabled]="!isYourTurn || state.roundOver || isAnimating"
                (cardClick)="toggleCard(c)"
              />
              <div *ngIf="sortedHand.length === 0" class="empty-hand">
                You're out — nice!
              </div>
            </div>
          </div>
        </div>

        <div class="side-col">
          <app-scoreboard [match]="match" />
          <app-history [state]="state" />
        </div>
      </div>
    </div>
  `,
  styles: [`
    .board {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      padding: 12px 18px;
      gap: 8px;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 10px;
      flex-wrap: wrap;
      gap: 8px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .brand-icon { font-size: 22px; }
    .brand-text {
      font-size: 20px;
      font-weight: 800;
      color: var(--gold);
      letter-spacing: 2px;
      font-family: 'Georgia', serif;
    }
    .pill {
      padding: 3px 10px;
      border-radius: 12px;
      font-size: 10px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      font-weight: 700;
    }
    .difficulty.easy { background: rgba(127, 217, 127, 0.2); color: #7fd97f; }
    .difficulty.medium { background: rgba(255, 209, 102, 0.2); color: var(--accent); }
    .difficulty.hard { background: rgba(255, 130, 102, 0.2); color: #ff8266; }
    .mode.first { background: rgba(93, 155, 255, 0.18); color: #8ecaff; }
    .mode.last  { background: rgba(255, 128, 168, 0.18); color: #ffb3cf; }
    .round-pill {
      font-size: 12px;
      color: var(--muted);
      background: rgba(0,0,0,0.3);
      padding: 4px 10px;
      border-radius: 12px;
    }
    .round-pill strong { color: var(--paper); font-weight: 700; }

    .main-grid {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 280px;
      gap: 14px;
      min-height: 0;
    }
    .stage-col {
      display: grid;
      grid-template-rows: auto 1fr auto;
      gap: 14px;
      min-width: 0;
    }
    .side-col {
      display: grid;
      grid-template-rows: auto 1fr;
      gap: 10px;
      min-height: 0;
    }

    .opponents {
      display: flex;
      justify-content: space-around;
      gap: 14px;
      flex-wrap: wrap;
    }
    .middle {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
    }
    .message {
      min-height: 30px;
      padding: 8px 18px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-radius: 20px;
      font-size: 14px;
      color: var(--paper);
      border: 1px solid rgba(255,255,255,0.08);
      max-width: 90%;
      text-align: center;
    }
    .bottom {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: center;
    }
    .selection-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 10px 16px;
      min-width: 640px;
    }
    .you-info {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .you-name { font-weight: 800; font-size: 14px; }
    .you-status {
      font-size: 11px;
      color: var(--muted);
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .selection-info { font-size: 13px; flex: 1; text-align: center; }
    .selection-info .valid { color: var(--accent); font-weight: 700; }
    .selection-info .invalid { color: var(--red); }
    .selection-info .muted { color: var(--muted); font-style: italic; }

    .actions { display: flex; gap: 8px; }
    .btn {
      padding: 8px 18px;
      border-radius: 12px;
      border: none;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 0.5px;
      transition: transform 0.1s, filter 0.1s;
    }
    .btn:not(:disabled):hover { transform: translateY(-2px); filter: brightness(1.1); }
    .btn.clear { background: rgba(255,255,255,0.08); color: var(--paper); }
    .btn.pass  { background: linear-gradient(135deg, #2b6cb5, #1d4a8f); color: #fff; }
    .btn.play  { background: linear-gradient(135deg, #ffd166, #e6b347); color: var(--ink); }
    .btn.link {
      background: transparent;
      color: var(--muted);
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
    }
    .btn.link:hover { color: var(--paper); }

    .hand {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: center;
      padding: 8px;
      max-width: 90vw;
      min-height: 110px;
    }
    .empty-hand {
      padding: 32px 20px;
      color: var(--muted);
      font-style: italic;
    }
  `],
})
export class BoardComponent implements OnChanges {
  @Input({ required: true }) match!: PublicMatch;
  @Input({ required: true }) state!: PublicGameState;
  @Input() isAnimating = false;
  @Input() liveMessage: string | null = null;
  @Output() play = new EventEmitter<string[]>();
  @Output() pass = new EventEmitter<void>();
  @Output() newGame = new EventEmitter<void>();

  selected = new Set<string>();

  constructor(private comboService: ComboService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['state']) {
      if (!this.isYourTurn) {
        this.selected.clear();
      } else {
        const ids = new Set(this.state.you.hand.map(c => c.id));
        for (const sid of [...this.selected]) {
          if (!ids.has(sid)) this.selected.delete(sid);
        }
      }
    }
  }

  get sortedHand(): Card[] {
    return [...this.state.you.hand].sort((a, b) => a.value - b.value);
  }

  get isYourTurn(): boolean {
    return this.state.currentPlayer === 0 && !this.state.roundOver;
  }

  get selectedCards(): Card[] {
    return this.state.you.hand.filter(c => this.selected.has(c.id));
  }

  get selectedCombo() {
    return this.comboService.identify(this.selectedCards);
  }

  get canPlay(): boolean {
    return this.isYourTurn && this.selectedCombo !== null;
  }

  get canPass(): boolean {
    return (
      this.isYourTurn &&
      this.state.currentCombo !== null &&
      !this.state.mustIncludeLowest
    );
  }

  get ownerName(): string | null {
    if (this.state.currentComboOwner === null) return null;
    if (this.state.currentComboOwner === 0) return this.state.you.name;
    const opp = this.state.opponents.find(o => o.id === this.state.currentComboOwner);
    return opp?.name ?? null;
  }

  get displayMessage(): string {
    return this.liveMessage ?? this.state.message;
  }

  get youStatus(): string {
    if (this.state.roundOver) return 'Round over';
    if (this.state.you.hand.length === 0) return 'Finished';
    if (this.isAnimating) return 'Watching…';
    if (this.isYourTurn && this.state.mustIncludeLowest) return 'You lead with 3♣';
    if (this.isYourTurn && !this.state.currentCombo) return 'Your lead';
    if (this.isYourTurn) return 'Your turn';
    return 'Waiting';
  }

  toggleCard(c: Card): void {
    if (!this.isYourTurn || this.isAnimating) return;
    if (this.selected.has(c.id)) this.selected.delete(c.id);
    else this.selected.add(c.id);
  }

  clearSelection(): void { this.selected.clear(); }

  submitPlay(): void {
    if (!this.canPlay) return;
    this.play.emit([...this.selected]);
  }

  comboLabel(type: ComboType): string { return COMBO_LABEL[type]; }

  cardTrack(_: number, c: Card): string { return c.id; }
}
