import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Difficulty, EndMode } from '../../models/game.models';
import { AscendMode } from '../../models/ascend.models';
import { AuthService } from '../../services/auth.service';
import { FloatingCardsComponent } from '../floating-cards/floating-cards.component';
import { AvatarComponent } from '../avatar/avatar.component';
import { CpuCustomizeComponent } from '../cpu-customize/cpu-customize.component';

export type GameType = 'pusoy-dos' | 'ascend';

export interface SetupResult {
  gameType: GameType;
  difficulty: Difficulty;
  endMode: EndMode;        // Pusoy Dos only
  ascendMode: AscendMode;  // Ascend only
  ascendPlayerCount: number;  // Ascend only: 2..17
  rounds: number;
}

@Component({
  selector: 'app-setup',
  standalone: true,
  imports: [
    CommonModule, FloatingCardsComponent, AvatarComponent, CpuCustomizeComponent,
  ],
  template: `
    <div class="scene">
      <app-floating-cards />

      <div class="topbar">
        <div class="brand">
          <span class="suit">♠</span>
          <span class="brand-text">Pusoy·Dos</span>
        </div>
        <div class="user" *ngIf="user()">
          <app-avatar [theme]="userTheme" [avatarUrl]="user()?.avatarUrl" size="sm" />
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

      <!-- Resume banner shown when the user has an in-progress Ascend match -->
      <div class="resume-banner" *ngIf="savedMatch">
        <div class="resume-icon">💾</div>
        <div class="resume-info">
          <div class="resume-title">
            Match in progress — you can pick up where you left off
          </div>
          <div class="resume-sub">
            Ascend · {{ savedMatch.config.mode === 'survival' ? 'Survival' : 'Classic' }}
            · {{ savedMatch.config.playerCount }}p
            · Round {{ savedMatch.currentRound }}
            <span *ngIf="savedMatch.eliminatedIds?.length">
              · {{ savedMatch.playerNames.length - savedMatch.eliminatedIds.length }} alive
            </span>
            <span *ngIf="savedMatch.humanEliminated" class="resume-ko"> · you were eliminated</span>
          </div>
        </div>
        <div class="resume-actions">
          <button class="btn resume-primary" (click)="resumeSaved.emit()">
            Resume →
          </button>
          <button class="btn resume-secondary"
            (click)="confirmDiscard()"
            [disabled]="confirmingDiscard()"
          >
            {{ confirmingDiscard() ? 'Click again to confirm' : 'Discard' }}
          </button>
        </div>
      </div>

      <div class="layout">
        <div class="hero">
          <div class="hero-cards">
            <div class="h-card"><div class="h-rank">A</div><div class="h-suit red">♦</div></div>
            <div class="h-card"><div class="h-rank">K</div><div class="h-suit">♠</div></div>
            <div class="h-card"><div class="h-rank">Q</div><div class="h-suit red">♥</div></div>
            <div class="h-card"><div class="h-rank">J</div><div class="h-suit">♣</div></div>
          </div>
          <h1>New match</h1>
          <p class="sub">Pick a game, set the rules, take the table.</p>

          <button *ngIf="user()" class="cust-btn" (click)="showCustomize.set(true)">
            🎨 Customize players
          </button>
          <div *ngIf="!user()" class="cust-hint">Sign in to customize player names + avatars.</div>
        </div>

        <div class="panel">
          <section>
            <div class="section-label"><span class="num">01</span> Game</div>
            <div class="choices two">
              <button
                class="choice game-choice"
                [class.active]="gameType === 'pusoy-dos'"
                (click)="setGame('pusoy-dos')"
              >
                <div class="level">Pusoy Dos</div>
                <div class="description">Filipino classic · first to empty hand</div>
              </button>
              <button
                class="choice game-choice"
                [class.active]="gameType === 'ascend'"
                (click)="setGame('ascend')"
              >
                <div class="level">Ascend <span class="new-pill">NEW</span></div>
                <div class="description">Battle of Ranks · Reversal tokens + penalty scoring</div>
              </button>
            </div>
          </section>

          <section>
            <div class="section-label"><span class="num">02</span> Difficulty</div>
            <div class="choices three">
              <button *ngFor="let d of difficulties"
                class="choice" [class]="d.value"
                [class.active]="difficulty === d.value"
                (click)="difficulty = d.value"
              >
                <div class="level">{{ d.label }}</div>
                <div class="description">{{ d.description }}</div>
              </button>
            </div>
          </section>

          <section *ngIf="gameType === 'pusoy-dos'">
            <div class="section-label"><span class="num">03</span> Round ends…</div>
            <div class="choices two">
              <button *ngFor="let m of endModes"
                class="choice mode"
                [class.active]="endMode === m.value"
                (click)="endMode = m.value"
              >
                <div class="level">{{ m.label }}</div>
                <div class="description">{{ m.description }}</div>
              </button>
            </div>
          </section>

          <section *ngIf="gameType === 'ascend'">
            <div class="section-label"><span class="num">03</span> Ascend mode</div>
            <div class="choices two">
              <button
                *ngFor="let m of ascendModes"
                class="choice mode"
                [class.active]="ascendMode === m.value"
                (click)="setAscendMode(m.value)"
              >
                <div class="level">{{ m.label }}</div>
                <div class="description">{{ m.description }}</div>
              </button>
            </div>
          </section>

          <section *ngIf="gameType === 'ascend' && ascendMode === 'survival'">
            <div class="section-label"><span class="num">03b</span> Tournament size</div>
            <div class="choices four">
              <button *ngFor="let p of playerCountOptions"
                class="choice pc-choice"
                [class.active]="ascendPlayerCount === p.n"
                (click)="ascendPlayerCount = p.n"
              >
                <div class="level">{{ p.n }}p</div>
                <div class="description">{{ p.description }}</div>
              </button>
            </div>
            <div class="info-card" style="margin-top:10px;">
              <div class="info-row">
                <strong>Survival Royale:</strong> one player knocked out per round until a champion remains. {{ ascendPlayerCount - 1 }} rounds total. Deck count scales with the field ({{ decksFor(ascendPlayerCount) }} deck<span *ngIf="decksFor(ascendPlayerCount) > 1">s</span> to start).
              </div>
            </div>
          </section>

          <section *ngIf="gameType === 'ascend' && ascendMode === 'classic'">
            <div class="section-label"><span class="num">03b</span> Classic info</div>
            <div class="info-card">
              <div class="info-row">
                <strong>Classic Ascend:</strong> 4 players, 1 deck, 5 rounds. First-out wins each round; lowest cumulative penalty wins the match.
              </div>
            </div>
          </section>

          <!-- Rounds selector — Pusoy Dos only. Ascend derives its round count
               from the mode (classic = 5, survival = playerCount - 1). -->
          <section *ngIf="gameType === 'pusoy-dos'">
            <div class="section-label"><span class="num">04</span> Rounds</div>
            <div class="rounds-row">
              <button *ngFor="let r of roundOptions"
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
          <div class="side-card">
            <h3>Rank (low → high)</h3>
            <div class="rank-strip">
              3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · J · Q · K · A · <strong class="hi">2</strong>
            </div>
            <h3>Suit (low → high)</h3>
            <div class="suit-strip">
              ♣ &lt; ♠ &lt; ♥ &lt; <strong class="hi">♦</strong>
            </div>
            <div class="side-note">
              Both games use the same rank &amp; suit order. Holder of <strong>3♣</strong> opens.
            </div>
          </div>
        </div>
      </div>
    </div>

    <app-cpu-customize *ngIf="showCustomize()" (close)="showCustomize.set(false)" />
  `,
  styles: [`
    .scene {
      position: fixed;
      inset: 0;
      overflow-y: auto;
      padding: 18px 32px 40px 32px;
    }
    .topbar {
      position: relative; z-index: 2;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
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
      background: transparent; border: none;
      color: var(--muted);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      padding: 4px 10px;
      border-radius: 10px;
      transition: color 0.15s;
      cursor: pointer;
    }
    .btn-link:hover { color: var(--accent); }

    .resume-banner {
      position: relative;
      z-index: 2;
      max-width: 1300px;
      margin: 0 auto 16px auto;
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px 20px;
      background: linear-gradient(135deg, rgba(93, 155, 255, 0.15) 0%, rgba(93, 155, 255, 0.08) 100%);
      border: 1px solid rgba(93, 155, 255, 0.4);
      border-radius: 14px;
      box-shadow: 0 8px 24px rgba(93, 155, 255, 0.15);
      animation: slideIn 0.35s ease;
    }
    .resume-icon { font-size: 32px; }
    .resume-info { flex: 1; }
    .resume-title {
      font-weight: 800;
      font-size: 15px;
      color: var(--paper);
      letter-spacing: 0.3px;
    }
    .resume-sub {
      font-size: 12px;
      color: var(--muted);
      margin-top: 2px;
      letter-spacing: 0.3px;
    }
    .resume-ko { color: #ff8080; font-weight: 700; }
    .resume-actions { display: flex; gap: 8px; }
    .resume-primary {
      padding: 10px 24px;
      background: linear-gradient(135deg, #5aa9ff, #3b7bd6);
      color: #fff;
      border: none;
      border-radius: 10px;
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      cursor: pointer;
      transition: all 0.15s;
    }
    .resume-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 18px rgba(93, 155, 255, 0.45);
    }
    .resume-secondary {
      padding: 10px 18px;
      background: rgba(201, 52, 52, 0.12);
      color: #ff8080;
      border: 1px solid rgba(201, 52, 52, 0.3);
      border-radius: 10px;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 1px;
      text-transform: uppercase;
      cursor: pointer;
    }
    .resume-secondary:hover { background: rgba(201, 52, 52, 0.22); }
    .resume-secondary:disabled { opacity: 0.6; cursor: not-allowed; }
    @keyframes slideIn {
      from { opacity: 0; transform: translateY(-12px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .layout {
      position: relative; z-index: 2;
      display: grid;
      grid-template-columns: 1fr 1.5fr 1fr;
      gap: 24px;
      align-items: start;
      max-width: 1300px;
      margin: 0 auto;
    }

    .hero {
      text-align: center;
      padding-top: 24px;
    }
    .hero-cards {
      display: flex;
      justify-content: center;
      margin-bottom: 18px;
      position: relative;
      height: 140px;
    }
    .h-card {
      width: 72px; height: 102px;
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
    }
    .h-card:nth-child(1) { transform: rotate(-18deg) translateY(6px); }
    .h-card:nth-child(2) { transform: rotate(-6deg); }
    .h-card:nth-child(3) { transform: rotate(6deg); }
    .h-card:nth-child(4) { transform: rotate(18deg) translateY(6px); }
    .h-rank { font-family: 'Georgia', serif; font-weight: 800; font-size: 28px; color: #1a1a1a; }
    .h-rank.red { color: var(--red); }
    .h-suit { font-size: 32px; color: #1a1a1a; }
    .h-suit.red { color: var(--red); }
    .hero h1 {
      margin: 0;
      font-family: 'Georgia', serif;
      font-size: 42px;
      letter-spacing: 3px;
      color: var(--gold);
    }
    .hero .sub {
      margin: 6px 0 16px 0;
      color: var(--muted);
      letter-spacing: 2px;
      font-size: 12px;
      text-transform: uppercase;
    }
    .cust-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(255, 209, 102, 0.1);
      border: 1px solid rgba(255, 209, 102, 0.3);
      color: var(--accent);
      padding: 10px 18px;
      border-radius: 10px;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .cust-btn:hover {
      background: rgba(255, 209, 102, 0.2);
      transform: translateY(-2px);
    }
    .cust-hint {
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
    }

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
      font-size: 11px; letter-spacing: 2.5px;
      text-transform: uppercase; color: var(--gold);
      margin-bottom: 10px; font-weight: 700;
      display: flex; align-items: center; gap: 10px;
    }
    .num {
      font-family: 'Georgia', serif;
      background: rgba(255, 209, 102, 0.12);
      border-radius: 10px;
      padding: 2px 8px;
      font-size: 11px;
    }

    .choices { display: grid; gap: 10px; }
    .choices.three { grid-template-columns: repeat(3, 1fr); }
    .choices.two { grid-template-columns: repeat(2, 1fr); }
    .choices.four { grid-template-columns: repeat(4, 1fr); }
    .choice {
      background: rgba(255,255,255,0.05);
      border: 2px solid rgba(255,255,255,0.1);
      color: var(--paper);
      border-radius: 14px;
      padding: 14px 12px;
      text-align: center;
      cursor: pointer;
      transition: all 0.15s;
    }
    .choice:hover {
      background: rgba(255,255,255,0.1);
      border-color: rgba(255, 209, 102, 0.3);
      transform: translateY(-2px);
    }
    .choice.active {
      background: rgba(255, 209, 102, 0.15);
      border-color: var(--accent);
    }
    .choice .level { font-size: 16px; font-weight: 800; margin-bottom: 4px; }
    .choice .description { font-size: 11px; color: var(--muted); line-height: 1.4; }
    .choice.easy .level { color: #7fd97f; }
    .choice.medium .level { color: var(--accent); }
    .choice.hard .level { color: #ff8266; }
    .game-choice .level { color: var(--gold); display: flex; align-items: center; justify-content: center; gap: 6px; }
    .new-pill {
      background: linear-gradient(135deg, #ff8266, #c93434);
      color: #fff;
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 9px;
      letter-spacing: 1.5px;
    }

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
      cursor: pointer;
      transition: all 0.15s;
    }
    .round-btn:hover { background: rgba(255,255,255,0.1); transform: translateY(-2px); }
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
    }

    .info-card {
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 10px;
      padding: 12px 14px;
      font-size: 12px;
      line-height: 1.6;
    }
    .info-row { margin-bottom: 4px; color: var(--paper); }
    .info-row strong { color: var(--accent); }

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
      cursor: pointer;
      transition: all 0.15s;
    }
    .start-btn:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 28px rgba(255, 209, 102, 0.4);
    }
    .arrow { margin-left: 10px; }

    .side { padding-top: 24px; }
    .side-card {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 18px;
      padding: 16px 20px;
    }
    .side-card h3 {
      margin: 10px 0 6px 0;
      font-size: 11px;
      letter-spacing: 2.5px;
      color: var(--gold);
      text-transform: uppercase;
    }
    .side-card h3:first-child { margin-top: 0; }
    .rank-strip, .suit-strip {
      font-size: 13px;
      line-height: 1.6;
      color: var(--paper);
      font-family: 'Georgia', serif;
    }
    .hi { color: var(--accent); }
    .side-note {
      margin-top: 10px;
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
    }

    @media (max-width: 1100px) {
      .layout { grid-template-columns: 1fr; }
      .side { padding-top: 0; }
      .hero { padding-top: 0; }
    }
  `],
})
export class SetupComponent {
  @Input() savedMatch: any = null;   // PublicAscendMatch | null
  @Output() start = new EventEmitter<SetupResult>();
  @Output() loggedOut = new EventEmitter<void>();
  @Output() resumeSaved = new EventEmitter<void>();
  @Output() discardSaved = new EventEmitter<void>();

  auth = inject(AuthService);
  user = this.auth.user;
  showCustomize = signal(false);
  confirmingDiscard = signal(false);
  private discardTimer: any = null;

  confirmDiscard(): void {
    if (this.confirmingDiscard()) {
      this.confirmingDiscard.set(false);
      if (this.discardTimer) clearTimeout(this.discardTimer);
      this.discardSaved.emit();
      return;
    }
    this.confirmingDiscard.set(true);
    this.discardTimer = setTimeout(() => this.confirmingDiscard.set(false), 4000);
  }

  gameType: GameType = 'pusoy-dos';
  difficulty: Difficulty = 'medium';
  endMode: EndMode = 'first';
  ascendMode: AscendMode = 'classic';
  ascendPlayerCount = 4;
  rounds = 3;

  ascendModes: { value: AscendMode; label: string; description: string }[] = [
    { value: 'classic',  label: 'Classic',  description: '4 players · penalty scoring · 5 rounds' },
    { value: 'survival', label: 'Survival', description: 'Up to 17 players · elimination tournament' },
  ];

  playerCountOptions = [
    { n: 5,  description: 'Quick field' },
    { n: 8,  description: 'Half house' },
    { n: 13, description: 'Grand battle' },
    { n: 17, description: 'Full house' },
  ];

  decksFor(n: number): number {
    return Math.max(1, Math.ceil(n / 4));
  }

  setAscendMode(mode: AscendMode): void {
    this.ascendMode = mode;
    if (mode === 'classic') {
      this.ascendPlayerCount = 4;
    } else {
      if (this.ascendPlayerCount < 5) this.ascendPlayerCount = 17;
    }
  }

  readonly userTheme = {
    primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: 'U',
  };

  difficulties: { value: Difficulty; label: string; description: string }[] = [
    { value: 'easy',   label: 'Easy',   description: 'Minimum legal plays' },
    { value: 'medium', label: 'Medium', description: 'Saves bombs' },
    { value: 'hard',   label: 'Hard',   description: 'Strategic endgame' },
  ];

  endModes: { value: EndMode; label: string; description: string }[] = [
    { value: 'first', label: 'First winner', description: 'Ends when 1st player is out' },
    { value: 'last',  label: 'Keep playing', description: 'Until 3 are out' },
  ];

  roundOptions = [1, 3, 5, 7, 10];

  setGame(g: GameType) {
    this.gameType = g;
    // Default round counts suit each game
    if (g === 'ascend' && this.rounds < 5) this.rounds = 5;
  }

  emitStart(): void {
    this.start.emit({
      gameType: this.gameType,
      difficulty: this.difficulty,
      endMode: this.endMode,
      ascendMode: this.ascendMode,
      ascendPlayerCount: this.ascendPlayerCount,
      rounds: this.rounds,
    });
  }
}
