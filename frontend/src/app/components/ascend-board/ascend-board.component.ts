import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent } from '../card/card.component';
import { AvatarComponent } from '../avatar/avatar.component';
import { PlayAreaComponent } from '../play-area/play-area.component';
import { Card, COMBO_LABEL, ComboType } from '../../models/game.models';
import {
  ASCEND_COMBO_LABEL, AscendComboType, PublicAscendMatch, PublicAscendState,
} from '../../models/ascend.models';
import { AscendComboService } from '../../services/ascend.service';

@Component({
  selector: 'app-ascend-board',
  standalone: true,
  imports: [CommonModule, CardComponent, AvatarComponent, PlayAreaComponent],
  template: `
    <div class="board">
      <div class="top-bar">
        <div class="brand">
          <span class="suit">⤊</span>
          <span class="brand-text">Ascend</span>
          <span class="difficulty pill" [class]="match.config.difficulty">
            {{ match.config.difficulty }}
          </span>
          <span class="round-pill">
            Round <strong>{{ state.round }}</strong> / {{ match.config.rounds }}
          </span>
          <span class="reversal-indicator" *ngIf="state.reversalActive">
            ⟲ Reversal active · ranks inverted
          </span>
        </div>
        <button class="btn link" (click)="newGame.emit()">End match</button>
      </div>

      <div class="main-grid">
        <div class="stage-col">
          <div class="opponents">
            <div *ngFor="let opp of state.opponents"
              class="opponent"
              [class.active]="state.currentPlayer === opp.id && !state.roundOver && !isAnimating"
              [class.passed]="opp.passed"
            >
              <app-avatar
                [theme]="opp.theme"
                [avatarUrl]="opp.avatarUrl"
                [active]="state.currentPlayer === opp.id && !state.roundOver && !isAnimating"
                size="md"
              />
              <div class="info">
                <div class="name">
                  {{ opp.name }}
                  <span class="token" *ngIf="opp.hasReversal" title="Still holds Reversal token">⟲</span>
                </div>
                <div class="meta">
                  <span class="cards-count"><span class="icon">🂠</span> {{ opp.handSize }}</span>
                  <span class="pill thinking" *ngIf="state.currentPlayer === opp.id && !opp.passed && !state.roundOver && !isAnimating">Thinking…</span>
                  <span class="pill passed" *ngIf="opp.passed">Passed</span>
                </div>
              </div>
            </div>
          </div>

          <div class="middle">
            <div class="message">{{ displayMessage }}</div>
            <app-play-area
              [currentCombo]="currentComboAsPd"
              [ownerName]="ownerName"
            />
          </div>

          <div class="bottom">
            <div class="selection-bar" *ngIf="!state.roundOver">
              <div class="you-info">
                <app-avatar [theme]="state.you.theme" size="sm"
                  [active]="isYourTurn && !isAnimating" />
                <div>
                  <div class="you-name">
                    {{ state.you.name }}
                    <span class="token" *ngIf="state.you.hasReversal" title="You still hold Reversal">⟲</span>
                  </div>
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
                <button
                  *ngIf="canUseReversal"
                  class="btn reversal"
                  [class.armed]="willUseReversal"
                  (click)="toggleReversal()"
                  title="Toggle Reversal for your next play (only usable on fresh leads)"
                >⟲ {{ willUseReversal ? 'Reversal ON' : 'Use Reversal' }}</button>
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
              <div *ngIf="sortedHand.length === 0" class="empty-hand">You're out!</div>
            </div>
          </div>
        </div>

        <div class="side-col">
          <div class="side-panel">
            <div class="panel-head">
              <div class="label">Penalty</div>
              <div class="hint">Lower is better</div>
            </div>
            <div class="rows">
              <div *ngFor="let r of sortedScores" class="row"
                [class.leader]="r.position === 1">
                <div class="rank">{{ r.position }}</div>
                <app-avatar [theme]="r.theme" [avatarUrl]="r.avatarUrl" size="sm" />
                <div class="name">{{ r.name }}</div>
                <div class="score">{{ r.score }}<span class="pts">pen</span></div>
              </div>
            </div>
          </div>

          <div class="side-panel history-panel">
            <div class="panel-head">
              <div class="label">History</div>
              <div class="hint">{{ state.playHistory.length }} plays</div>
            </div>
            <div class="history-scroll">
              <div *ngIf="state.playHistory.length === 0" class="empty">
                Waiting for the opening move.
              </div>
              <div *ngFor="let p of reversedHistory" class="entry">
                <div class="entry-head">
                  <div class="dot" [style.background]="themeFor(p.playerId)"></div>
                  <div class="who">{{ nameFor(p.playerId) }}</div>
                  <div class="type">
                    {{ ascendComboLabel(p.combo.type) }}
                    <span *ngIf="p.reversed" class="rev">⟲</span>
                  </div>
                </div>
                <div class="mini-cards">
                  <app-card
                    *ngFor="let c of p.combo.cards"
                    [card]="c"
                    [disabled]="true"
                    size="small"
                  />
                </div>
              </div>
            </div>
          </div>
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
    .brand { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .brand .suit { font-size: 22px; color: var(--gold); }
    .brand-text {
      font-size: 20px;
      font-weight: 800;
      color: var(--gold);
      letter-spacing: 3px;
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
    .round-pill {
      font-size: 12px; color: var(--muted);
      background: rgba(0,0,0,0.3);
      padding: 4px 10px; border-radius: 12px;
    }
    .round-pill strong { color: var(--paper); font-weight: 700; }
    .reversal-indicator {
      font-weight: 800;
      color: #ff8080;
      background: rgba(201,52,52,0.18);
      border: 1px solid rgba(201,52,52,0.4);
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      animation: pulseRev 1.5s ease-in-out infinite;
    }
    @keyframes pulseRev { 0%, 100% { opacity: 1; } 50% { opacity: 0.65; } }

    .main-grid {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 280px;
      gap: 14px;
      min-height: 0;
    }
    .stage-col { display: grid; grid-template-rows: auto 1fr auto; gap: 14px; min-width: 0; }
    .side-col { display: grid; grid-template-rows: auto 1fr; gap: 10px; min-height: 0; }

    .opponents { display: flex; justify-content: space-around; gap: 14px; flex-wrap: wrap; }
    .opponent {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 18px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      min-width: 120px;
    }
    .opponent.active {
      border-color: var(--accent);
      box-shadow: 0 8px 24px rgba(255, 209, 102, 0.18);
    }
    .opponent.passed { opacity: 0.6; }
    .info { text-align: center; }
    .name { font-weight: 800; font-size: 14px; }
    .token {
      display: inline-block;
      background: rgba(255,128,128,0.2);
      color: #ffb3b3;
      border-radius: 50%;
      width: 18px;
      height: 18px;
      font-size: 11px;
      line-height: 18px;
      text-align: center;
      font-weight: 800;
      margin-left: 4px;
      border: 1px solid rgba(255,128,128,0.4);
    }
    .meta {
      display: flex;
      gap: 6px;
      align-items: center;
      justify-content: center;
      margin-top: 4px;
      font-size: 12px;
      color: var(--muted);
    }
    .cards-count {
      background: rgba(255,255,255,0.05);
      padding: 2px 8px;
      border-radius: 10px;
    }
    .icon { font-size: 10px; }
    .pill.thinking { background: var(--accent); color: var(--ink); animation: pulse 1.2s infinite; }
    .pill.passed { background: rgba(255,255,255,0.1); color: var(--muted); }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.55; } }

    .middle {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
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
      text-align: center;
      max-width: 90%;
    }

    .bottom { display: flex; flex-direction: column; gap: 10px; align-items: center; }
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
      min-width: 720px;
    }
    .you-info { display: flex; align-items: center; gap: 10px; }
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
      padding: 8px 14px;
      border-radius: 12px;
      border: none;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.5px;
      transition: transform 0.1s, filter 0.1s;
      cursor: pointer;
    }
    .btn:not(:disabled):hover { transform: translateY(-2px); filter: brightness(1.1); }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn.clear { background: rgba(255,255,255,0.08); color: var(--paper); }
    .btn.pass  { background: linear-gradient(135deg, #2b6cb5, #1d4a8f); color: #fff; }
    .btn.play  { background: linear-gradient(135deg, #ffd166, #e6b347); color: var(--ink); }
    .btn.reversal {
      background: rgba(201,52,52,0.15);
      border: 1px solid rgba(201,52,52,0.4);
      color: #ff8080;
    }
    .btn.reversal.armed {
      background: rgba(201,52,52,0.4);
      color: #fff;
      box-shadow: 0 0 20px rgba(201,52,52,0.4);
    }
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
    .empty-hand { padding: 32px 20px; color: var(--muted); font-style: italic; }

    .side-panel {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-height: 0;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .panel-head .label {
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: var(--gold);
    }
    .panel-head .hint { font-size: 11px; color: var(--muted); }

    .rows { display: flex; flex-direction: column; gap: 6px; }
    .row {
      display: grid;
      grid-template-columns: 24px auto 1fr auto;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      background: rgba(0,0,0,0.25);
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.04);
    }
    .row.leader { border-color: rgba(127,217,127,0.4); background: rgba(127,217,127,0.08); }
    .rank { font-weight: 800; color: var(--muted); font-size: 13px; text-align: center; }
    .row.leader .rank { color: #7fd97f; }
    .row .name { font-weight: 700; font-size: 13px; }
    .row .score {
      font-weight: 800;
      font-size: 16px;
      color: var(--paper);
      font-family: 'Georgia', serif;
    }
    .row.leader .score { color: #7fd97f; }
    .pts { font-size: 10px; color: var(--muted); margin-left: 2px; font-family: inherit; }

    .history-panel { flex: 1; min-height: 0; }
    .history-scroll {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .history-scroll::-webkit-scrollbar { width: 6px; }
    .history-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 3px; }
    .empty {
      text-align: center;
      font-style: italic;
      color: var(--muted);
      font-size: 13px;
      padding: 30px 10px;
    }
    .entry {
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.05);
      border-radius: 10px;
      padding: 8px 10px;
    }
    .entry-head { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
    .who { font-weight: 700; font-size: 12px; color: var(--paper); }
    .type {
      font-size: 10px;
      color: var(--accent);
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-left: auto;
    }
    .rev { color: #ff8080; margin-left: 4px; }
    .mini-cards { display: flex; gap: 3px; flex-wrap: wrap; }
  `],
})
export class AscendBoardComponent implements OnChanges {
  @Input({ required: true }) match!: PublicAscendMatch;
  @Input({ required: true }) state!: PublicAscendState;
  @Input() isAnimating = false;
  @Input() liveMessage: string | null = null;
  @Output() play = new EventEmitter<{ cardIds: string[], useReversal: boolean }>();
  @Output() pass = new EventEmitter<void>();
  @Output() newGame = new EventEmitter<void>();

  selected = new Set<string>();
  willUseReversal = false;

  constructor(private combo: AscendComboService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['state']) {
      if (!this.isYourTurn) {
        this.selected.clear();
        this.willUseReversal = false;
      } else {
        const ids = new Set(this.state.you.hand.map(c => c.id));
        for (const sid of [...this.selected]) if (!ids.has(sid)) this.selected.delete(sid);
      }
      // Reversal auto-disables if conditions no longer allow it.
      if (!this.canUseReversal) this.willUseReversal = false;
    }
  }

  get sortedHand(): Card[] { return [...this.state.you.hand].sort((a, b) => a.value - b.value); }
  get isYourTurn(): boolean { return this.state.currentPlayer === 0 && !this.state.roundOver; }
  get selectedCards(): Card[] { return this.state.you.hand.filter(c => this.selected.has(c.id)); }
  get selectedCombo() {
    // The direction we'd be playing under: reversalActive (if following) OR willUseReversal (if leading)
    const dir = this.state.currentCombo ? this.state.reversalActive : this.willUseReversal;
    return this.combo.identify(this.selectedCards, dir);
  }
  get canPlay(): boolean { return this.isYourTurn && this.selectedCombo !== null; }
  get canPass(): boolean {
    return this.isYourTurn && this.state.currentCombo !== null && !this.state.mustIncludeLowest;
  }
  get canUseReversal(): boolean {
    return this.isYourTurn && !this.state.currentCombo && this.state.you.hasReversal;
  }
  get currentComboAsPd() {
    // The PlayAreaComponent takes a PD Combo shape. The ascend one is close enough —
    // it has type, cards, rank. We cast through any because the shapes are compatible.
    return this.state.currentCombo as any;
  }
  get ownerName(): string | null {
    const oid = this.state.currentComboOwner;
    if (oid === null) return null;
    return this.nameFor(oid);
  }
  get displayMessage(): string { return this.liveMessage ?? this.state.message; }
  get youStatus(): string {
    if (this.state.roundOver) return 'Round over';
    if (this.state.you.hand.length === 0) return 'Finished';
    if (this.isAnimating) return 'Watching…';
    if (this.isYourTurn && this.state.mustIncludeLowest) return 'You lead with 3♣';
    if (this.isYourTurn && !this.state.currentCombo) return 'Your lead';
    if (this.isYourTurn) return 'Your turn';
    return 'Waiting';
  }

  nameFor(pid: number): string {
    if (pid === 0) return this.state.you.name;
    return this.state.opponents.find(o => o.id === pid)?.name ?? '?';
  }
  themeFor(pid: number): string {
    const t = pid === 0 ? this.state.you.theme : this.state.opponents.find(o => o.id === pid)?.theme;
    if (!t) return '#999';
    return `linear-gradient(135deg, ${t.primary}, ${t.secondary})`;
  }

  get reversedHistory() { return [...this.state.playHistory].reverse(); }

  get sortedScores() {
    // Position by ascending score (lower penalty is better).
    const rows = this.match.playerNames.map((name, id) => ({
      id, name,
      theme: this.match.playerThemes[id],
      avatarUrl: this.match.playerAvatars[id],
      score: this.match.scores[id] ?? 0,
      position: 0,
    }));
    const sorted = [...rows].sort((a, b) => a.score - b.score);
    let rank = 0; let last = -1;
    sorted.forEach((r, i) => {
      if (r.score > last) { rank = i + 1; last = r.score; }
      r.position = rank;
    });
    return sorted;
  }

  toggleCard(c: Card): void {
    if (!this.isYourTurn || this.isAnimating) return;
    if (this.selected.has(c.id)) this.selected.delete(c.id);
    else this.selected.add(c.id);
  }
  clearSelection(): void { this.selected.clear(); }
  toggleReversal(): void {
    if (!this.canUseReversal) return;
    this.willUseReversal = !this.willUseReversal;
  }
  submitPlay(): void {
    if (!this.canPlay) return;
    this.play.emit({ cardIds: [...this.selected], useReversal: this.willUseReversal });
    this.willUseReversal = false;
  }

  cardTrack(_: number, c: Card): string { return c.id; }
  comboLabel(type: AscendComboType): string { return ASCEND_COMBO_LABEL[type]; }
  ascendComboLabel(type: AscendComboType): string { return ASCEND_COMBO_LABEL[type]; }
}
