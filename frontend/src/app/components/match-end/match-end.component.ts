import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { FloatingCardsComponent } from '../floating-cards/floating-cards.component';
import { ordinal, PlayerTheme, PublicMatch } from '../../models/game.models';

interface StandingRow {
  id: number;
  name: string;
  theme: PlayerTheme;
  totalPoints: number;
  position: number;
  roundsWon: number;
}

/** A line segment for the placement trend chart. */
interface LinePath {
  playerId: number;
  color: string;
  d: string;               // SVG path
  points: { cx: number; cy: number; place: number; round: number }[];
}

@Component({
  selector: 'app-match-end',
  standalone: true,
  imports: [CommonModule, AvatarComponent, FloatingCardsComponent],
  template: `
    <div class="scene">
      <app-floating-cards />

      <div class="wrap">
        <div class="eyebrow">Match complete</div>
        <h1>
          <span *ngIf="match.overallWinner === 0">🏆 You win the match!</span>
          <span *ngIf="match.overallWinner !== 0 && winnerName">
            {{ winnerName }} wins
          </span>
        </h1>
        <p class="sub">
          {{ match.config.rounds }} rounds · {{ match.config.difficulty }} · {{ endModeLabel }}
        </p>

        <div class="grid">
          <!-- STANDINGS -->
          <div class="panel standings-panel">
            <div class="panel-head">
              <div class="label">Final Standings</div>
            </div>
            <div class="rows">
              <div *ngFor="let r of standings" class="standing-row"
                [class.gold]="r.position === 1"
                [class.silver]="r.position === 2"
                [class.bronze]="r.position === 3"
              >
                <div class="medal">{{ ordinalLabel(r.position) }}</div>
                <app-avatar [theme]="r.theme" size="sm" />
                <div class="name-col">
                  <div class="name">{{ r.name }}</div>
                  <div class="won">{{ r.roundsWon }} rounds won</div>
                </div>
                <div class="pts">{{ r.totalPoints }}<span class="pts-u">pt</span></div>
              </div>
            </div>
          </div>

          <!-- TREND CHART -->
          <div class="panel chart-panel">
            <div class="panel-head">
              <div class="label">Placement by round</div>
              <div class="legend">
                <div *ngFor="let p of chartLines" class="legend-item">
                  <div class="swatch" [style.background]="p.color"></div>
                  <span>{{ nameFor(p.playerId) }}</span>
                </div>
              </div>
            </div>
            <svg
              class="chart"
              [attr.viewBox]="'0 0 ' + chartW + ' ' + chartH"
              preserveAspectRatio="xMidYMid meet"
            >
              <!-- Horizontal grid lines (one per placement) -->
              <g class="grid">
                <g *ngFor="let y of yAxisTicks">
                  <line
                    [attr.x1]="padL"
                    [attr.y1]="y.y"
                    [attr.x2]="chartW - padR"
                    [attr.y2]="y.y"
                  />
                  <text
                    [attr.x]="padL - 10"
                    [attr.y]="y.y + 4"
                    text-anchor="end"
                  >{{ y.label }}</text>
                </g>
              </g>

              <!-- X-axis round labels -->
              <g class="xaxis">
                <text
                  *ngFor="let x of xAxisTicks"
                  [attr.x]="x.x"
                  [attr.y]="chartH - 6"
                  text-anchor="middle"
                >R{{ x.round }}</text>
              </g>

              <!-- Trend lines + points -->
              <g *ngFor="let line of chartLines">
                <path
                  [attr.d]="line.d"
                  [attr.stroke]="line.color"
                  fill="none"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <g *ngFor="let p of line.points">
                  <circle
                    [attr.cx]="p.cx"
                    [attr.cy]="p.cy"
                    [attr.r]="5"
                    [attr.fill]="line.color"
                    stroke="rgba(0,0,0,0.3)"
                    stroke-width="1"
                  />
                </g>
              </g>
            </svg>
          </div>

          <!-- ROUND BREAKDOWN -->
          <div class="panel rounds-panel">
            <div class="panel-head">
              <div class="label">Round breakdown</div>
            </div>
            <div class="rounds-table">
              <div class="rt-head">
                <div class="rt-cell round-col">Round</div>
                <div class="rt-cell" *ngFor="let n of match.playerNames">{{ n }}</div>
              </div>
              <div class="rt-row" *ngFor="let r of match.roundResults">
                <div class="rt-cell round-col">{{ r.round }}</div>
                <div
                  class="rt-cell pos-cell"
                  *ngFor="let _ of match.playerNames; let i = index"
                  [class.first]="posIn(r, i) === 1"
                  [class.last]="posIn(r, i) === 4"
                >
                  <span class="pos">{{ ordinalLabel(posIn(r, i)) }}</span>
                  <span class="pt">+{{ r.pointsThisRound[i] }}</span>
                </div>
              </div>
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
    .scene {
      position: fixed;
      inset: 0;
      overflow-y: auto;
      padding: 24px 32px 48px 32px;
    }
    .wrap {
      position: relative;
      z-index: 2;
      max-width: 1180px;
      margin: 0 auto;
      text-align: center;
    }
    .eyebrow {
      font-size: 11px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 6px;
    }
    h1 {
      margin: 0;
      font-family: 'Georgia', serif;
      font-size: 42px;
      color: var(--gold);
      letter-spacing: 3px;
      text-shadow: 0 4px 18px rgba(255, 209, 102, 0.3);
    }
    .sub {
      margin: 6px 0 24px 0;
      color: var(--muted);
      letter-spacing: 2px;
      text-transform: uppercase;
      font-size: 12px;
    }

    .grid {
      display: grid;
      grid-template-columns: 1fr 1.4fr;
      grid-template-rows: auto auto;
      gap: 16px;
      text-align: left;
    }
    .standings-panel { grid-column: 1; grid-row: 1; }
    .chart-panel { grid-column: 2; grid-row: 1 / span 2; }
    .rounds-panel { grid-column: 1; grid-row: 2; }

    .panel {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 209, 102, 0.2);
      border-radius: 18px;
      padding: 16px 18px;
    }
    .panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      flex-wrap: wrap;
      gap: 10px;
    }
    .label {
      font-size: 11px;
      letter-spacing: 2.5px;
      text-transform: uppercase;
      color: var(--gold);
      font-weight: 700;
    }

    /* Standings */
    .rows { display: flex; flex-direction: column; gap: 8px; }
    .standing-row {
      display: grid;
      grid-template-columns: auto auto 1fr auto;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.04);
      border-radius: 12px;
      transition: transform 0.2s ease;
    }
    .standing-row.gold {
      border-color: rgba(255, 209, 102, 0.6);
      background: rgba(255, 209, 102, 0.1);
    }
    .standing-row.silver {
      border-color: rgba(200, 200, 200, 0.35);
    }
    .standing-row.bronze {
      border-color: rgba(205, 127, 50, 0.4);
    }
    .medal {
      font-weight: 800;
      font-family: 'Georgia', serif;
      color: var(--muted);
      font-size: 13px;
      min-width: 30px;
    }
    .gold .medal { color: var(--accent); }
    .silver .medal { color: #c7c7c7; }
    .bronze .medal { color: #c87a3a; }
    .name { font-weight: 800; font-size: 14px; }
    .won { font-size: 11px; color: var(--muted); }
    .pts {
      font-family: 'Georgia', serif;
      font-weight: 800;
      font-size: 22px;
      color: var(--paper);
    }
    .pts-u { font-size: 10px; color: var(--muted); margin-left: 2px; font-family: inherit; font-weight: 500; }
    .gold .pts { color: var(--accent); }

    /* Chart */
    .chart {
      width: 100%;
      height: auto;
      display: block;
    }
    .chart .grid line {
      stroke: rgba(255,255,255,0.08);
      stroke-dasharray: 3 3;
    }
    .chart .grid text {
      fill: var(--muted);
      font-size: 11px;
      font-weight: 600;
    }
    .chart .xaxis text {
      fill: var(--muted);
      font-size: 10px;
    }
    .legend {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: var(--paper);
    }
    .swatch {
      width: 14px;
      height: 3px;
      border-radius: 2px;
    }

    /* Round breakdown */
    .rounds-table { display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
    .rt-head, .rt-row {
      display: grid;
      grid-template-columns: 70px repeat(4, 1fr);
      gap: 4px;
    }
    .rt-head { color: var(--gold); font-weight: 700; letter-spacing: 1px; text-transform: uppercase; font-size: 10px; margin-bottom: 4px; }
    .rt-cell {
      padding: 6px 4px;
      text-align: center;
      background: rgba(0,0,0,0.2);
      border-radius: 6px;
    }
    .round-col { font-weight: 700; color: var(--paper); }
    .pos-cell {
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.2;
    }
    .pos { font-weight: 700; font-size: 12px; }
    .pt { font-size: 10px; color: var(--muted); }
    .pos-cell.first { background: rgba(255, 209, 102, 0.15); color: var(--accent); }
    .pos-cell.first .pt { color: var(--accent); opacity: 0.75; }
    .pos-cell.last { opacity: 0.55; }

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
      transition: all 0.15s;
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
    .btn.secondary:hover { background: rgba(255,255,255,0.15); transform: translateY(-2px); }

    @media (max-width: 920px) {
      .grid { grid-template-columns: 1fr; }
      .standings-panel, .chart-panel, .rounds-panel { grid-column: 1; grid-row: auto; }
    }
  `],
})
export class MatchEndComponent {
  @Input({ required: true }) match!: PublicMatch;
  @Output() newMatch = new EventEmitter<void>();
  @Output() home = new EventEmitter<void>();

  readonly chartW = 500;
  readonly chartH = 260;
  readonly padL = 40;
  readonly padR = 16;
  readonly padT = 16;
  readonly padB = 28;

  get endModeLabel(): string {
    return this.match.config.endMode === 'first' ? 'First winner' : 'Keep playing';
  }

  get winnerName(): string {
    const w = this.match.overallWinner;
    return w === null ? '' : this.match.playerNames[w];
  }

  get standings(): StandingRow[] {
    const list: StandingRow[] = this.match.playerNames.map((name, id) => ({
      id,
      name,
      theme: this.match.playerThemes[id],
      totalPoints: this.match.scores[id] ?? 0,
      position: 0,
      roundsWon: this.match.roundResults.filter(r => r.finishers[0] === id).length,
    }));
    const sorted = [...list].sort((a, b) => b.totalPoints - a.totalPoints);
    let rank = 0;
    let lastScore = Infinity;
    sorted.forEach((r, i) => {
      if (r.totalPoints < lastScore) {
        rank = i + 1;
        lastScore = r.totalPoints;
      }
      r.position = rank;
    });
    return sorted;
  }

  get yAxisTicks() {
    const innerH = this.chartH - this.padT - this.padB;
    return [1, 2, 3, 4].map(place => ({
      y: this.padT + ((place - 1) / 3) * innerH,
      label: ordinal(place),
    }));
  }

  get xAxisTicks() {
    const rounds = this.match.roundResults.length;
    const innerW = this.chartW - this.padL - this.padR;
    return this.match.roundResults.map((r, i) => ({
      round: r.round,
      x: this.padL + (rounds <= 1 ? innerW / 2 : (i / (rounds - 1)) * innerW),
    }));
  }

  get chartLines(): LinePath[] {
    const rounds = this.match.roundResults.length;
    const innerW = this.chartW - this.padL - this.padR;
    const innerH = this.chartH - this.padT - this.padB;

    return [0, 1, 2, 3].map(pid => {
      const points = this.match.roundResults.map((r, idx) => {
        const place = (r.finishers.indexOf(pid) + 1) || 4;
        const cx = this.padL + (rounds <= 1 ? innerW / 2 : (idx / (rounds - 1)) * innerW);
        const cy = this.padT + ((place - 1) / 3) * innerH;
        return { cx, cy, place, round: r.round };
      });
      const d = points.length === 0 ? '' :
        'M ' + points.map(p => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' L ');
      const theme = this.match.playerThemes[pid];
      return {
        playerId: pid,
        color: theme.primary,
        d,
        points,
      };
    });
  }

  nameFor(pid: number): string {
    return this.match.playerNames[pid];
  }

  posIn(result: PublicMatch['roundResults'][number], pid: number): number {
    return (result.finishers.indexOf(pid) + 1) || 4;
  }

  ordinalLabel(n: number): string {
    return ordinal(n);
  }
}
