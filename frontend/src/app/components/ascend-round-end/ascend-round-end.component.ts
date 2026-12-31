import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { PublicAscendMatch } from '../../models/ascend.models';

function ordinal(n: number): string {
  if (n === 1) return '1st'; if (n === 2) return '2nd';
  if (n === 3) return '3rd'; return `${n}th`;
}

@Component({
  selector: 'app-ascend-round-end',
  standalone: true,
  imports: [CommonModule, AvatarComponent],
  template: `
    <div class="backdrop">
      <div class="panel">
        <div class="eyebrow">
          Round {{ match.currentRound }} of {{ match.config.rounds }}
        </div>
        <h1>Round complete</h1>

        <div class="finishers">
          <div *ngFor="let f of finishers" class="finisher"
            [class.best]="f.place === 1"
            [class.worst]="f.penalty >= 10"
          >
            <div class="place">{{ placeLabel(f.place) }}</div>
            <app-avatar [theme]="f.theme" [avatarUrl]="f.avatarUrl" size="md" [active]="f.place === 1" />
            <div class="name">{{ f.name }}</div>
            <div class="cards-left">
              <strong>{{ f.cardsLeft }}</strong>
              <span class="label">cards left</span>
            </div>
            <div class="round-pen">
              <span class="val">+{{ f.penalty }}</span>
              <span class="unit">pen</span>
            </div>
            <div class="total">
              Total <strong>{{ f.total }}</strong>
            </div>
          </div>
        </div>

        <div class="hint">Lower total penalty is better.</div>

        <div class="actions">
          <button class="btn primary" (click)="next.emit()">Next round →</button>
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
    }
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.95) 0%, rgba(8, 43, 30, 0.95) 100%);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 22px;
      padding: 28px 32px;
      max-width: 820px;
      width: 100%;
      box-shadow: 0 24px 70px rgba(0,0,0,0.65);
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
      margin-bottom: 14px;
    }
    .finisher {
      background: rgba(0,0,0,0.3);
      border: 2px solid rgba(255,255,255,0.08);
      border-radius: 16px;
      padding: 16px 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      text-align: center;
    }
    .finisher.best {
      border-color: #7fd97f;
      background: rgba(127,217,127,0.08);
    }
    .finisher.worst { opacity: 0.75; }
    .place {
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      font-weight: 800;
      color: var(--muted);
    }
    .finisher.best .place { color: #7fd97f; }
    .name { font-weight: 800; font-size: 14px; }
    .cards-left strong {
      font-family: 'Georgia', serif;
      font-size: 20px;
      color: var(--paper);
    }
    .cards-left .label {
      font-size: 10px;
      color: var(--muted);
      display: block;
    }
    .round-pen .val {
      font-family: 'Georgia', serif;
      font-weight: 800;
      font-size: 22px;
      color: var(--accent);
    }
    .round-pen .unit {
      font-size: 11px;
      color: var(--muted);
      margin-left: 2px;
    }
    .finisher.best .round-pen .val { color: #7fd97f; }
    .total {
      font-size: 11px;
      color: var(--muted);
    }
    .total strong { color: var(--paper); }
    .hint {
      text-align: center;
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
      letter-spacing: 1px;
      margin-bottom: 20px;
    }
    .actions { text-align: center; }
    .btn {
      padding: 14px 36px;
      border: none;
      border-radius: 12px;
      font-weight: 800;
      font-size: 15px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      cursor: pointer;
    }
    .btn.primary {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
    }
    .btn.primary:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(255, 209, 102, 0.35); }
  `],
})
export class AscendRoundEndComponent {
  @Input({ required: true }) match!: PublicAscendMatch;
  @Output() next = new EventEmitter<void>();

  get finishers() {
    const lastResult = this.match.roundResults[this.match.roundResults.length - 1];
    if (!lastResult) return [];
    const finishers = lastResult.finishers ?? [];
    const cardsRemaining = lastResult.cardsRemaining ?? [];
    const penaltyThisRound = lastResult.penaltyThisRound ?? [];
    return finishers.map((pid, idx) => ({
      id: pid,
      name: this.match.playerNames[pid],
      theme: this.match.playerThemes[pid],
      avatarUrl: this.match.playerAvatars[pid],
      place: idx + 1,
      cardsLeft: cardsRemaining[pid] ?? 0,
      penalty: penaltyThisRound[pid] ?? 0,
      total: this.match.scores[pid] ?? 0,
    }));
  }

  placeLabel(n: number): string { return ordinal(n); }
}
