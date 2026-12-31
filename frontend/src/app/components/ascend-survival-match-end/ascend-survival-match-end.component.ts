import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { FloatingCardsComponent } from '../floating-cards/floating-cards.component';
import { ordinal, PublicAscendMatch } from '../../models/ascend.models';

interface Placement {
  globalId: number;
  name: string;
  theme: any;
  avatarUrl?: string;
  place: number;
}

@Component({
  selector: 'app-ascend-survival-match-end',
  standalone: true,
  imports: [CommonModule, AvatarComponent, FloatingCardsComponent],
  template: `
    <div class="scene">
      <app-floating-cards />
      <div class="wrap">
        <div class="eyebrow">Ascend Survival · Match complete</div>

        <div class="verdict" *ngIf="championName">
          <h1>🏆 {{ championName }} is the champion</h1>
          <p class="sub">
            You finished <strong>#{{ humanPlacement || '?' }}</strong>
            out of {{ match.playerNames.length }}
          </p>
        </div>

        <div class="verdict" *ngIf="!championName && youEliminated">
          <h1>You were eliminated</h1>
          <p class="sub">
            Final placement: <strong>#{{ humanPlacement }}</strong>
            of {{ match.playerNames.length }}. The tournament would have continued.
          </p>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="label">Elimination Order</div>
            <div class="hint">Latest first</div>
          </div>
          <div class="placements">
            <div *ngFor="let p of placements" class="placement-row"
              [class.gold]="p.place === 1"
              [class.silver]="p.place === 2"
              [class.bronze]="p.place === 3"
              [class.you]="p.globalId === 0">
              <div class="rank">#{{ p.place }}</div>
              <app-avatar [theme]="p.theme" [avatarUrl]="p.avatarUrl" size="sm" />
              <div class="name">{{ p.name }}</div>
              <div class="stage" *ngIf="p.place === 1">Champion</div>
              <div class="stage" *ngIf="p.place !== 1">Round {{ eliminationRound(p.globalId) }}</div>
            </div>
          </div>
        </div>

        <div class="actions">
          <button class="btn secondary" (click)="newMatch.emit()">New match</button>
          <button class="btn primary" (click)="home.emit()">Home</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .scene { position: fixed; inset: 0; overflow-y: auto; padding: 24px 32px 48px 32px; }
    .wrap { position: relative; z-index: 2; max-width: 820px; margin: 0 auto; text-align: center; }
    .eyebrow {
      font-size: 11px; letter-spacing: 3px; text-transform: uppercase;
      color: var(--muted); margin-bottom: 6px;
    }
    .verdict { margin-bottom: 24px; }
    h1 {
      margin: 0; font-family: 'Georgia', serif; font-size: 36px;
      color: var(--gold); letter-spacing: 2px;
      text-shadow: 0 4px 18px rgba(255, 209, 102, 0.3);
    }
    .sub {
      margin: 6px 0 0 0;
      color: var(--muted);
      letter-spacing: 1px;
      font-size: 13px;
    }
    .sub strong { color: var(--accent); }

    .panel {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 209, 102, 0.2);
      border-radius: 18px;
      padding: 16px 20px;
      text-align: left;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .label {
      font-size: 11px; letter-spacing: 2.5px;
      text-transform: uppercase; color: var(--gold); font-weight: 700;
    }
    .hint { font-size: 11px; color: var(--muted); font-style: italic; }

    .placements {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 60vh;
      overflow-y: auto;
    }
    .placement-row {
      display: grid;
      grid-template-columns: 50px auto 1fr auto;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.05);
      border-radius: 10px;
    }
    .placement-row.gold {
      border-color: var(--accent);
      background: rgba(255,209,102,0.1);
    }
    .placement-row.silver { border-color: rgba(200,200,200,0.35); }
    .placement-row.bronze { border-color: rgba(205,127,50,0.4); }
    .placement-row.you {
      border-left: 4px solid var(--gold);
    }
    .rank {
      font-family: 'Georgia', serif;
      font-weight: 800;
      font-size: 16px;
      color: var(--muted);
    }
    .gold .rank { color: var(--accent); }
    .silver .rank { color: #c7c7c7; }
    .bronze .rank { color: #c87a3a; }
    .name { font-weight: 800; font-size: 14px; }
    .stage {
      font-size: 11px;
      color: var(--muted);
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .gold .stage { color: var(--accent); font-weight: 700; }

    .actions {
      display: flex;
      justify-content: center;
      gap: 12px;
      margin-top: 24px;
    }
    .btn {
      padding: 12px 32px;
      border: none;
      border-radius: 12px;
      font-weight: 800;
      font-size: 14px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      cursor: pointer;
    }
    .btn.primary {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
    }
    .btn.primary:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(255, 209, 102, 0.35); }
    .btn.secondary {
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(255,255,255,0.12);
      color: var(--paper);
    }
    .btn.secondary:hover { background: rgba(255,255,255,0.15); }
  `],
})
export class AscendSurvivalMatchEndComponent {
  @Input({ required: true }) match!: PublicAscendMatch;
  @Output() newMatch = new EventEmitter<void>();
  @Output() home = new EventEmitter<void>();

  get championName(): string | null {
    if (this.match.overallWinnerId === null) return null;
    return this.match.playerNames[this.match.overallWinnerId];
  }

  get humanPlacement(): number { return this.match.placements[0] || 0; }
  get youEliminated(): boolean { return this.match.eliminatedIds.includes(0); }

  get placements(): Placement[] {
    const list: Placement[] = [];
    for (let g = 0; g < this.match.playerNames.length; g++) {
      const place = this.match.placements[g];
      if (place > 0) {
        list.push({
          globalId: g,
          name: this.match.playerNames[g],
          theme: this.match.playerThemes[g],
          avatarUrl: this.match.playerAvatars[g],
          place,
        });
      }
    }
    return list.sort((a, b) => a.place - b.place);
  }

  eliminationRound(globalId: number): number {
    const r = this.match.roundResults.find(rr => rr.eliminatedGlobalId === globalId);
    return r?.round ?? 0;
  }
}
