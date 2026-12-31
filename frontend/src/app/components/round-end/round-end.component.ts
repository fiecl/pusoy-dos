import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import {
  PublicMatch, POINTS_BY_POSITION, ordinal,
} from '../../models/game.models';

interface Finisher {
  id: number;
  name: string;
  theme: any;
  place: number;
  points: number;
  totalScore: number;
}

@Component({
  selector: 'app-round-end',
  standalone: true,
  imports: [CommonModule, AvatarComponent],
  template: `
    <div class="backdrop">
      <div class="panel">
        <div class="eyebrow">
          <span *ngIf="!match.matchOver">
            Round {{ match.currentRound }} of {{ match.config.rounds }}
          </span>
          <span *ngIf="match.matchOver">Match complete</span>
        </div>
        <h1 *ngIf="!match.matchOver">Round complete</h1>
        <h1 *ngIf="match.matchOver">
          <span *ngIf="match.overallWinner === 0">🏆 You win the match!</span>
          <span *ngIf="match.overallWinner !== 0">
            {{ overallWinnerName }} wins the match
          </span>
        </h1>

        <div class="finishers">
          <div
            *ngFor="let f of finishers"
            class="finisher"
            [class.first]="f.place === 1"
            [class.last]="f.place === 4"
          >
            <div class="place">{{ ordinalLabel(f.place) }}</div>
            <app-avatar [theme]="f.theme" size="md" [active]="f.place === 1" />
            <div class="name">{{ f.name }}</div>
            <div class="round-pts">
              <span class="plus" *ngIf="f.points > 0">+</span>{{ f.points }}
              <span class="unit">pt</span>
            </div>
            <div class="total">
              Total: <strong>{{ f.totalScore }}</strong>
            </div>
          </div>
        </div>

        <div class="actions">
          <button
            *ngIf="!match.matchOver"
            class="btn primary"
            (click)="next.emit()"
          >Next round →</button>
          <button
            *ngIf="match.matchOver"
            class="btn primary"
            (click)="newMatch.emit()"
          >New match</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .backdrop {
      position: fixed; inset: 0;
      background: rgba(0,0,0,0.6);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center;
      z-index: 60; padding: 16px;
      animation: fadeIn 0.35s ease;
    }
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.95) 0%, rgba(8, 43, 30, 0.95) 100%);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 22px;
      padding: 28px 32px;
      max-width: 780px;
      width: 100%;
      box-shadow: 0 24px 70px rgba(0,0,0,0.65);
      animation: slideUp 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.2);
    }
    .eyebrow {
      text-align: center;
      font-size: 11px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 4px;
    }
    h1 {
      margin: 0 0 24px 0;
      font-size: 32px;
      text-align: center;
      color: var(--gold);
      font-family: 'Georgia', serif;
      letter-spacing: 2px;
    }
    .finishers {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }
    .finisher {
      background: rgba(0,0,0,0.3);
      border: 2px solid rgba(255,255,255,0.08);
      border-radius: 16px;
      padding: 16px 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      text-align: center;
      transition: transform 0.2s ease;
    }
    .finisher.first {
      border-color: var(--accent);
      background: rgba(255, 209, 102, 0.1);
      box-shadow: 0 8px 24px rgba(255, 209, 102, 0.25);
      transform: translateY(-4px);
    }
    .finisher.last { opacity: 0.75; }
    .place {
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 800;
      color: var(--muted);
    }
    .finisher.first .place { color: var(--accent); }
    .name {
      font-weight: 800;
      font-size: 14px;
      color: var(--paper);
    }
    .round-pts {
      font-weight: 800;
      font-size: 24px;
      color: var(--accent);
      font-family: 'Georgia', serif;
    }
    .finisher.last .round-pts { color: var(--muted); }
    .plus { margin-right: 1px; }
    .unit { font-size: 11px; color: var(--muted); margin-left: 2px; font-family: inherit; font-weight: 400; }
    .total {
      font-size: 11px;
      color: var(--muted);
    }
    .total strong { color: var(--paper); }

    .actions { text-align: center; }
    .btn {
      padding: 14px 36px;
      border: none;
      border-radius: 12px;
      font-weight: 800;
      font-size: 15px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      transition: all 0.15s;
    }
    .btn.primary {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
    }
    .btn.primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 24px rgba(255, 209, 102, 0.35);
    }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes slideUp {
      from { opacity: 0; transform: translateY(20px); }
      to   { opacity: 1; transform: translateY(0); }
    }
  `],
})
export class RoundEndComponent {
  @Input({ required: true }) match!: PublicMatch;
  @Output() next = new EventEmitter<void>();
  @Output() newMatch = new EventEmitter<void>();

  get finishers(): Finisher[] {
    const lastResult = this.match.roundResults[this.match.roundResults.length - 1];
    if (!lastResult) return [];
    return lastResult.finishers.map((pid, idx) => ({
      id: pid,
      name: this.match.playerNames[pid],
      theme: this.match.playerThemes[pid],
      place: idx + 1,
      points: lastResult.pointsThisRound[pid] ?? 0,
      totalScore: this.match.scores[pid] ?? 0,
    }));
  }

  get overallWinnerName(): string {
    const w = this.match.overallWinner;
    return w === null ? '' : this.match.playerNames[w];
  }

  ordinalLabel(n: number): string { return ordinal(n); }
}
