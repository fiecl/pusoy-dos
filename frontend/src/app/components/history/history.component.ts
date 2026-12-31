import { Component, Input, AfterViewChecked, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  COMBO_LABEL, PublicGameState, TrickEntry, playerName, playerTheme,
} from '../../models/game.models';
import { CardComponent } from '../card/card.component';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, CardComponent],
  template: `
    <div class="history">
      <div class="header">
        <div class="title">Play History</div>
        <div class="count">{{ state.playHistory.length }} plays</div>
      </div>

      <div class="scroll" #scroll>
        <div *ngIf="state.playHistory.length === 0" class="empty">
          No plays yet — waiting for the opening move.
        </div>

        <div *ngFor="let play of reversed; let i = index" class="entry">
          <div class="entry-head">
            <div
              class="dot"
              [style.background]="themeFor(play.playerId)"
            ></div>
            <div class="who">{{ nameFor(play.playerId) }}</div>
            <div class="type">{{ typeLabel(play) }}</div>
          </div>
          <div class="mini-cards">
            <app-card
              *ngFor="let c of play.combo.cards"
              [card]="c"
              [disabled]="true"
            />
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .history {
      width: 260px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow: hidden;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .title {
      font-weight: 700;
      font-size: 14px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: var(--gold);
    }
    .count {
      font-size: 11px;
      color: var(--muted);
    }
    .scroll {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-right: 4px;
    }
    .scroll::-webkit-scrollbar { width: 6px; }
    .scroll::-webkit-scrollbar-track { background: transparent; }
    .scroll::-webkit-scrollbar-thumb {
      background: rgba(255,255,255,0.12);
      border-radius: 3px;
    }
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
      animation: slideIn 0.3s ease;
    }
    .entry-head {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .who {
      font-weight: 700;
      font-size: 12px;
      color: var(--paper);
    }
    .type {
      font-size: 10px;
      color: var(--accent);
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-left: auto;
    }
    .mini-cards {
      display: flex;
      gap: 2px;
      transform: scale(0.52);
      transform-origin: top left;
      height: 56px;
      overflow: hidden;
    }
    @keyframes slideIn {
      from { opacity: 0; transform: translateX(10px); }
      to   { opacity: 1; transform: translateX(0); }
    }
  `],
})
export class HistoryComponent implements AfterViewChecked {
  @Input({ required: true }) state!: PublicGameState;
  @ViewChild('scroll') private scrollEl?: ElementRef<HTMLDivElement>;

  get reversed(): TrickEntry[] {
    return [...this.state.playHistory].reverse();
  }

  nameFor(pid: number): string {
    return playerName(this.state, pid);
  }

  themeFor(pid: number): string {
    const t = playerTheme(this.state, pid);
    if (!t) return '#999';
    return `linear-gradient(135deg, ${t.primary}, ${t.secondary})`;
  }

  typeLabel(play: TrickEntry): string {
    return COMBO_LABEL[play.combo.type];
  }

  ngAfterViewChecked(): void {
    // Keep latest play at top (we reverse the list, so scroll to top).
    if (this.scrollEl) {
      this.scrollEl.nativeElement.scrollTop = 0;
    }
  }
}
