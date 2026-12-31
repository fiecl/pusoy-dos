import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { PublicAscendMatch } from '../../models/ascend.models';

@Component({
  selector: 'app-ascend-survival-round-end',
  standalone: true,
  imports: [CommonModule, AvatarComponent],
  template: `
    <div class="backdrop">
      <div class="panel">
        <div class="eyebrow">
          Round {{ match.currentRound }}
          · {{ activeCount }} of {{ match.playerNames.length }} remain
        </div>

        <div class="banner" *ngIf="eliminatedPlayer">
          <div class="banner-text">
            <span class="skull">💀</span>
            <strong>{{ eliminatedPlayer.name }}</strong> is eliminated
            <span class="place-pill">placed #{{ eliminatedPlayer.place }}</span>
          </div>
        </div>

        <div class="columns">
          <div class="column survivors">
            <div class="col-head">
              <span class="col-title">Survivors</span>
              <span class="col-count">{{ survivors.length }}</span>
            </div>
            <div class="grid">
              <div *ngFor="let s of survivors" class="cell"
                [class.you]="s.globalId === 0">
                <app-avatar [theme]="s.theme" [avatarUrl]="s.avatarUrl" size="sm" />
                <div class="cell-name">{{ s.name }}</div>
              </div>
            </div>
          </div>

          <div class="column eliminated">
            <div class="col-head">
              <span class="col-title">Out</span>
              <span class="col-count">{{ eliminated.length }}</span>
            </div>
            <div class="grid">
              <div *ngFor="let e of eliminated" class="cell dim"
                [class.you]="e.globalId === 0"
                [class.fresh]="e.globalId === lastEliminatedId">
                <app-avatar [theme]="e.theme" [avatarUrl]="e.avatarUrl" size="sm" />
                <div class="cell-name">{{ e.name }}</div>
                <div class="cell-place">#{{ e.placement }}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="actions">
          <button class="btn primary" (click)="next.emit()">
            <span *ngIf="!youEliminated">Continue — Round {{ match.currentRound + 1 }} →</span>
            <span *ngIf="youEliminated">👁️ Watch Round {{ match.currentRound + 1 }} →</span>
          </button>
          <button class="btn secondary" (click)="home.emit()">End match</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .backdrop {
      position: fixed; inset: 0;
      background: rgba(0,0,0,0.65);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center;
      z-index: 60; padding: 16px;
    }
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.95) 0%, rgba(8, 43, 30, 0.95) 100%);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 22px;
      padding: 24px 28px;
      max-width: 1020px;
      width: 100%;
      max-height: 94vh;
      overflow-y: auto;
      box-shadow: 0 24px 70px rgba(0,0,0,0.65);
    }
    .eyebrow {
      text-align: center;
      font-size: 11px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 10px;
    }
    .banner {
      background: rgba(201,52,52,0.14);
      border: 1px solid rgba(201,52,52,0.4);
      border-radius: 14px;
      padding: 14px 20px;
      margin-bottom: 18px;
      text-align: center;
    }
    .banner-text {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 18px;
      color: var(--paper);
    }
    .banner-text strong { color: #ff8080; }
    .skull { font-size: 24px; }
    .place-pill {
      background: rgba(201,52,52,0.3);
      color: #ff8080;
      padding: 3px 10px;
      border-radius: 10px;
      font-size: 12px;
      letter-spacing: 1px;
      text-transform: uppercase;
      font-weight: 800;
    }

    .columns {
      display: grid;
      grid-template-columns: 2fr 1.3fr;
      gap: 16px;
    }
    .column {
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.06);
      border-radius: 14px;
      padding: 12px 14px;
    }
    .col-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .col-title {
      font-weight: 700;
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: var(--gold);
    }
    .column.eliminated .col-title { color: #ff8080; }
    .col-count {
      font-weight: 800;
      font-size: 18px;
      color: var(--paper);
      font-family: 'Georgia', serif;
    }

    .grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 6px 2px;
      background: rgba(255,255,255,0.03);
      border: 1px solid rgba(255,255,255,0.05);
      border-radius: 8px;
    }
    .cell.dim { opacity: 0.55; filter: grayscale(0.8); }
    .cell.fresh {
      border-color: #ff8080;
      opacity: 1; filter: none;
      background: rgba(201,52,52,0.1);
      animation: flashIn 0.6s ease;
    }
    .cell.you {
      border-color: var(--accent);
      background: rgba(255,209,102,0.1);
      opacity: 1; filter: none;
    }
    @keyframes flashIn {
      from { transform: scale(0.85); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .cell-name {
      font-size: 10px;
      color: var(--paper);
      font-weight: 700;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cell-place {
      font-size: 10px;
      color: #ff8080;
      font-weight: 800;
    }

    .actions {
      display: flex;
      justify-content: center;
      gap: 10px;
      margin-top: 20px;
    }
    .btn {
      padding: 12px 28px;
      border: none;
      border-radius: 12px;
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      cursor: pointer;
    }
    .btn.primary {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
    }
    .btn.primary:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(255,209,102,0.35); }
    .btn.secondary {
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      border: 1px solid rgba(255,255,255,0.12);
    }
    .btn.secondary:hover { background: rgba(255,255,255,0.15); }

    @media (max-width: 760px) {
      .columns { grid-template-columns: 1fr; }
      .grid { grid-template-columns: repeat(4, 1fr); }
    }
  `],
})
export class AscendSurvivalRoundEndComponent {
  @Input({ required: true }) match!: PublicAscendMatch;
  @Output() next = new EventEmitter<void>();
  @Output() home = new EventEmitter<void>();

  get activeCount(): number {
    return this.match.playerNames.length - this.match.eliminatedIds.length;
  }

  get youEliminated(): boolean {
    return this.match.eliminatedIds.includes(0);
  }

  get lastEliminatedId(): number | null {
    const ids = this.match.eliminatedIds;
    return ids.length > 0 ? ids[ids.length - 1] : null;
  }

  get eliminatedPlayer() {
    const id = this.lastEliminatedId;
    if (id === null) return null;
    return {
      name: this.match.playerNames[id],
      place: this.match.placements[id],
    };
  }

  get survivors() {
    const list = [];
    for (let g = 0; g < this.match.playerNames.length; g++) {
      if (!this.match.eliminatedIds.includes(g)) {
        list.push({
          globalId: g,
          name: this.match.playerNames[g],
          theme: this.match.playerThemes[g],
          avatarUrl: this.match.playerAvatars[g],
        });
      }
    }
    return list;
  }

  get eliminated() {
    const list = [];
    for (const id of [...this.match.eliminatedIds].reverse()) {
      list.push({
        globalId: id,
        name: this.match.playerNames[id],
        theme: this.match.playerThemes[id],
        avatarUrl: this.match.playerAvatars[id],
        placement: this.match.placements[id],
      });
    }
    return list;
  }
}
