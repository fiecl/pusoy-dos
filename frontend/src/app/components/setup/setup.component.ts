import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Difficulty, EndMode } from '../../models/game.models';
import { AuthService } from '../../services/auth.service';
import { FloatingCardsComponent } from '../floating-cards/floating-cards.component';
import { AvatarComponent } from '../avatar/avatar.component';

export interface SetupResult {
  difficulty: Difficulty;
  endMode: EndMode;
  rounds: number;
}

@Component({
  selector: 'app-setup',
  standalone: true,
  imports: [CommonModule, FloatingCardsComponent, AvatarComponent],
  template: `
    <div class="scene">
      <app-floating-cards />

      <div class="topbar">
        <div class="brand">
          <span class="suit">♠</span>
          <span class="brand-text">Pusoy·Dos</span>
        </div>
        <div class="user" *ngIf="user()">
          <app-avatar [theme]="userTheme" size="sm" />
          <div class="user-info">
            <div class="username">{{ user()!.username }}</div>
            <div class="user-stats">
              {{ user()!.stats.matchesWon }}W / {{ user()!.stats.matchesPlayed }} · {{ user()!.stats.totalPoints }}pt
            </div>
          </div>
          <button class="btn-link" (click)="auth.logout(); loggedOut.emit()">Sign out</button>
        </div>
        <div class="user guest" *ngIf="!user()">
          <span class="guest-label">Guest</span>
          <button class="btn-link" (click)="loggedOut.emit()">Sign in</button>
        </div>
      </div>

      <div class="layout">
        <div class="hero">
          <div class="hero-cards">
            <div class="h-card">
              <div class="h-rank">A</div>
              <div class="h-suit red">♦</div>
            </div>
            <div class="h-card">
              <div class="h-rank">K</div>
              <div class="h-suit">♠</div>
            </div>
            <div class="h-card">
              <div class="h-rank">Q</div>
              <div class="h-suit red">♥</div>
            </div>
            <div class="h-card">
              <div class="h-rank">J</div>
              <div class="h-suit">♣</div>
            </div>
          </div>
          <h1>New match</h1>
          <p class="sub">Shape your round, then take the table.</p>
        </div>

        <div class="panel">
          <section>
            <div class="section-label">
              <span class="num">01</span> Difficulty
            </div>
            <div class="choices three">
              <button
                *ngFor="let d of difficulties"
                class="choice"
                [class]="d.value"
                [class.active]="difficulty === d.value"
                (click)="difficulty = d.value"
              >
                <div class="level">{{ d.label }}</div>
                <div class="description">{{ d.description }}</div>
              </button>
            </div>
          </section>

          <section>
            <div class="section-label">
              <span class="num">02</span> Round ends…
            </div>
            <div class="choices two">
              <button
                *ngFor="let m of endModes"
                class="choice mode"
                [class.active]="endMode === m.value"
                (click)="endMode = m.value"
              >
                <div class="level">{{ m.label }}</div>
                <div class="description">{{ m.description }}</div>
              </button>
            </div>
          </section>

          <section>
            <div class="section-label">
              <span class="num">03</span> Rounds
            </div>
            <div class="rounds-row">
              <button
                *ngFor="let r of roundOptions"
                class="round-btn"
                [class.active]="rounds === r"
                (click)="rounds = r"
              >{{ r }}</button>
            </div>
            <div class="rounds-hint">
              Scoring per round — 1st: 3pt · 2nd: 2pt · 3rd: 1pt · last: 0pt
            </div>
          </section>

          <button class="start-btn" (click)="emitStart()">
            Deal cards
            <span class="arrow">→</span>
          </button>
        </div>

        <div class="side">
          <div class="side-card rules-card">
            <h3>House rules</h3>
            <ul>
              <li><strong>Ranks:</strong> 3, 4, 5, …, A, <strong class="hi">2</strong> (highest)</li>
              <li><strong>Suits:</strong> ♣ &lt; ♠ &lt; ♥ &lt; <strong class="hi">♦</strong></li>
              <li>Holder of <strong>3♣</strong> opens, must include it.</li>
              <li>Match the count, beat the combo, or pass.</li>
            </ul>
          </div>
          <div class="side-card combos-card">
            <h3>Valid combos</h3>
            <div class="combo-list">
              <span class="combo-pill">Single</span>
              <span class="combo-pill">Pair</span>
              <span class="combo-pill">Triple</span>
              <span class="combo-pill">Straight</span>
              <span class="combo-pill">Flush</span>
              <span class="combo-pill">Full House</span>
              <span class="combo-pill hot">Bomb</span>
              <span class="combo-pill hot">Straight Flush</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .scene {
      position: fixed;
      inset: 0;
      overflow-y: auto;
      padding: 18px 32px 40px 32px;
    }
    .topbar {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand .suit { font-size: 26px; color: var(--gold); }
    .brand-text {
      font-family: 'Georgia', serif;
      font-size: 22px;
      color: var(--gold);
      letter-spacing: 3px;
    }
    .user {
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      padding: 6px 10px 6px 6px;
      border-radius: 32px;
    }
    .user.guest { padding: 10px 16px; }
    .guest-label { font-size: 12px; color: var(--muted); letter-spacing: 2px; text-transform: uppercase; font-weight: 700; }
    .username { font-weight: 800; font-size: 13px; }
    .user-stats { font-size: 10px; color: var(--muted); letter-spacing: 0.5px; }
    .btn-link {
      background: transparent;
      border: none;
      color: var(--muted);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      padding: 4px 10px;
      border-radius: 10px;
      transition: all 0.15s;
    }
    .btn-link:hover { color: var(--accent); }

    .layout {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: 1fr 1.3fr 1fr;
      gap: 24px;
      align-items: start;
      max-width: 1240px;
      margin: 0 auto;
    }

    /* Hero */
    .hero {
      text-align: center;
      padding-top: 36px;
    }
    .hero-cards {
      display: flex;
      justify-content: center;
      margin-bottom: 18px;
      position: relative;
      height: 140px;
    }
    .h-card {
      width: 72px;
      height: 102px;
      background: linear-gradient(145deg, #fff 0%, #f1ead8 100%);
      border-radius: 10px;
      box-shadow: 0 8px 20px rgba(0,0,0,0.4);
      border: 1px solid rgba(0,0,0,0.1);
      position: relative;
      margin: 0 -18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transition: transform 0.3s ease, box-shadow 0.3s ease;
      animation: fanIn 0.6s cubic-bezier(0.2, 0.9, 0.3, 1.2) backwards;
    }
    .h-card:nth-child(1) { transform: rotate(-18deg) translateY(6px); animation-delay: 0.05s; }
    .h-card:nth-child(2) { transform: rotate(-6deg); animation-delay: 0.15s; }
    .h-card:nth-child(3) { transform: rotate(6deg); animation-delay: 0.25s; }
    .h-card:nth-child(4) { transform: rotate(18deg) translateY(6px); animation-delay: 0.35s; }
    .h-card:hover {
      transform: translateY(-14px) rotate(0);
      box-shadow: 0 16px 32px rgba(0,0,0,0.5);
      z-index: 5;
    }
    .h-rank {
      font-family: 'Georgia', serif;
      font-weight: 800;
      font-size: 28px;
      color: #1a1a1a;
    }
    .h-rank.red, .h-card:has(.h-suit.red) .h-rank { color: var(--red); }
    .h-suit {
      font-size: 32px;
      color: #1a1a1a;
    }
    .h-suit.red { color: var(--red); }

    .hero h1 {
      margin: 0;
      font-family: 'Georgia', serif;
      font-size: 48px;
      letter-spacing: 4px;
      color: var(--gold);
      text-shadow: 0 4px 24px rgba(255, 209, 102, 0.35);
    }
    .hero .sub {
      margin: 6px 0 0 0;
      color: var(--muted);
      letter-spacing: 2px;
      font-size: 13px;
      text-transform: uppercase;
    }

    /* Panel */
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.85) 0%, rgba(8, 43, 30, 0.9) 100%);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 209, 102, 0.25);
      border-radius: 22px;
      padding: 24px 28px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }
    section { margin-bottom: 18px; }
    .section-label {
      font-size: 11px;
      letter-spacing: 2.5px;
      text-transform: uppercase;
      color: var(--gold);
      margin-bottom: 10px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .num {
      font-family: 'Georgia', serif;
      background: rgba(255, 209, 102, 0.12);
      border-radius: 10px;
      padding: 2px 8px;
      font-size: 11px;
      letter-spacing: 1px;
    }

    .choices { display: grid; gap: 10px; }
    .choices.three { grid-template-columns: repeat(3, 1fr); }
    .choices.two   { grid-template-columns: repeat(2, 1fr); }
    .choice {
      background: rgba(255,255,255,0.05);
      border: 2px solid rgba(255,255,255,0.1);
      color: var(--paper);
      border-radius: 14px;
      padding: 14px 10px;
      transition: all 0.15s;
      text-align: center;
      cursor: pointer;
    }
    .choice:hover {
      background: rgba(255,255,255,0.1);
      border-color: rgba(255, 209, 102, 0.3);
      transform: translateY(-2px);
    }
    .choice.active {
      background: rgba(255, 209, 102, 0.15);
      border-color: var(--accent);
      box-shadow: 0 6px 18px rgba(255, 209, 102, 0.22);
    }
    .choice .level { font-size: 16px; font-weight: 800; margin-bottom: 4px; letter-spacing: 0.5px; }
    .choice .description { font-size: 11px; color: var(--muted); line-height: 1.4; }
    .choice.easy .level { color: #7fd97f; }
    .choice.medium .level { color: var(--accent); }
    .choice.hard .level { color: #ff8266; }

    .rounds-row { display: flex; gap: 8px; }
    .round-btn {
      flex: 1;
      padding: 12px 0;
      background: rgba(255,255,255,0.05);
      border: 2px solid rgba(255,255,255,0.1);
      color: var(--paper);
      border-radius: 10px;
      font-size: 16px;
      font-weight: 800;
      transition: all 0.15s;
      cursor: pointer;
    }
    .round-btn:hover {
      background: rgba(255,255,255,0.1);
      transform: translateY(-2px);
    }
    .round-btn.active {
      background: rgba(255, 209, 102, 0.2);
      border-color: var(--accent);
      color: var(--accent);
    }
    .rounds-hint {
      margin-top: 10px;
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
      letter-spacing: 0.5px;
    }

    .start-btn {
      width: 100%;
      margin-top: 8px;
      padding: 14px;
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
      border: none;
      border-radius: 14px;
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 2px;
      text-transform: uppercase;
      transition: all 0.15s;
      cursor: pointer;
    }
    .start-btn:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 28px rgba(255, 209, 102, 0.4);
    }
    .arrow { margin-left: 10px; }

    /* Side cards */
    .side { display: flex; flex-direction: column; gap: 16px; padding-top: 36px; }
    .side-card {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 16px 20px;
    }
    .side-card h3 {
      margin: 0 0 10px 0;
      font-size: 11px;
      letter-spacing: 2.5px;
      color: var(--gold);
      text-transform: uppercase;
    }
    .rules-card ul {
      margin: 0;
      padding-left: 16px;
      font-size: 13px;
      line-height: 1.7;
      color: var(--paper);
    }
    .hi { color: var(--accent); }
    .combo-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .combo-pill {
      font-size: 11px;
      padding: 4px 10px;
      border-radius: 10px;
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      letter-spacing: 0.5px;
    }
    .combo-pill.hot {
      background: rgba(255, 209, 102, 0.15);
      color: var(--accent);
      font-weight: 700;
    }

    @keyframes fanIn {
      from { opacity: 0; transform: translateY(40px) rotate(0); }
    }

    @media (max-width: 1000px) {
      .layout { grid-template-columns: 1fr; }
      .side { padding-top: 0; flex-direction: row; }
      .side-card { flex: 1; }
      .hero { padding-top: 0; }
      .hero-cards { height: 110px; }
      .h-card { width: 58px; height: 82px; }
      .h-rank { font-size: 22px; }
      .h-suit { font-size: 24px; }
    }
    @media (max-width: 640px) {
      .side { flex-direction: column; }
      .scene { padding: 12px 16px 32px 16px; }
      .hero h1 { font-size: 32px; letter-spacing: 2px; }
    }
  `],
})
export class SetupComponent {
  @Output() start = new EventEmitter<SetupResult>();
  @Output() loggedOut = new EventEmitter<void>();

  auth = inject(AuthService);
  user = this.auth.user;

  difficulty: Difficulty = 'medium';
  endMode: EndMode = 'first';
  rounds = 3;

  readonly userTheme = {
    primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: 'U',
  };

  difficulties: { value: Difficulty; label: string; description: string }[] = [
    { value: 'easy',   label: 'Easy',   description: 'Minimum legal plays, no strategy' },
    { value: 'medium', label: 'Medium', description: 'Saves bombs, prefers safe plays' },
    { value: 'hard',   label: 'Hard',   description: 'Reads table, takes control in endgame' },
  ];

  endModes: { value: EndMode; label: string; description: string }[] = [
    { value: 'first', label: 'First winner', description: 'Ends when 1st player empties their hand' },
    { value: 'last',  label: 'Keep playing', description: 'Continues until 3 are out (true Pusoy Dos)' },
  ];

  roundOptions = [1, 3, 5, 7, 10];

  emitStart(): void {
    this.start.emit({ difficulty: this.difficulty, endMode: this.endMode, rounds: this.rounds });
  }
}
