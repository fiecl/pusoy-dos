import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { PlayerTheme, PublicMatch } from '../../models/game.models';

interface Row {
  id: number;
  name: string;
  theme: PlayerTheme;
  score: number;
  position: number;
}

@Component({
  selector: 'app-scoreboard',
  standalone: true,
  imports: [CommonModule, AvatarComponent],
  template: `
    <div class="scoreboard">
      <div class="header">
        <div class="title">Scoreboard</div>
        <div class="round">
          Round <span class="now">{{ match.currentRound }}</span>
          <span class="of">/</span>
          <span>{{ match.config.rounds }}</span>
        </div>
      </div>
      <div class="rows">
        <div *ngFor="let r of rows" class="row" [class.leader]="r.position === 1">
          <div class="rank">{{ r.position }}</div>
          <app-avatar [theme]="r.theme" size="sm" />
          <div class="name">{{ r.name }}</div>
          <div class="score">{{ r.score }}<span class="pts">pt</span></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .scoreboard {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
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
    .round {
      font-size: 12px;
      color: var(--muted);
    }
    .round .now { color: var(--paper); font-weight: 700; font-size: 14px; }
    .round .of { margin: 0 4px; }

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
    .row.leader { border-color: rgba(255,209,102,0.35); background: rgba(255,209,102,0.08); }
    .rank {
      font-weight: 800;
      color: var(--muted);
      font-size: 13px;
      text-align: center;
    }
    .row.leader .rank { color: var(--accent); }
    .name {
      font-weight: 700;
      font-size: 13px;
    }
    .score {
      font-weight: 800;
      font-size: 16px;
      color: var(--paper);
      font-family: 'Georgia', serif;
    }
    .row.leader .score { color: var(--accent); }
    .pts {
      font-size: 10px;
      color: var(--muted);
      margin-left: 2px;
      font-family: inherit;
    }
  `],
})
export class ScoreboardComponent {
  @Input({ required: true }) match!: PublicMatch;

  get rows(): Row[] {
    const list: Row[] = this.match.playerNames.map((name, id) => ({
      id,
      name,
      theme: this.match.playerThemes[id],
      score: this.match.scores[id] ?? 0,
      position: 0,
    }));
    // Assign positions by descending score with dense ranking (ties share rank).
    const sorted = [...list].sort((a, b) => b.score - a.score);
    let currentRank = 0;
    let lastScore = Infinity;
    sorted.forEach((row, idx) => {
      if (row.score < lastScore) {
        currentRank = idx + 1;
        lastScore = row.score;
      }
      row.position = currentRank;
    });
    return sorted;
  }
}
