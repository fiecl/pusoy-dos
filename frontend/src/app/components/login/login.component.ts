import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { FloatingCardsComponent } from '../floating-cards/floating-cards.component';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, FloatingCardsComponent],
  template: `
    <div class="scene">
      <app-floating-cards />

      <div class="hero">
        <div class="suit-row">
          <span class="suit red">♦</span>
          <span class="suit">♣</span>
          <span class="suit red">♥</span>
          <span class="suit">♠</span>
        </div>
        <h1 class="title">Pusoy<span class="dot">·</span>Dos</h1>
        <p class="tagline">Play the Filipino card classic</p>
      </div>

      <div class="card-stack">
        <div class="auth-card">
          <div class="tabs">
            <button
              class="tab"
              [class.active]="mode === 'login'"
              (click)="setMode('login')"
            >Sign in</button>
            <button
              class="tab"
              [class.active]="mode === 'register'"
              (click)="setMode('register')"
            >Create account</button>
          </div>

          <form (submit)="submit($event)">
            <div class="field">
              <label>Username</label>
              <input
                type="text"
                [(ngModel)]="username"
                name="username"
                autocomplete="username"
                placeholder="your_name"
                maxlength="20"
                required
              />
            </div>
            <div class="field">
              <label>Password</label>
              <input
                type="password"
                [(ngModel)]="password"
                name="password"
                [attr.autocomplete]="mode === 'register' ? 'new-password' : 'current-password'"
                placeholder="••••••••"
                required
              />
              <div class="hint" *ngIf="mode === 'register'">
                3–20 characters, letters/numbers/underscores. Password min 4 characters.
              </div>
            </div>

            <div class="error" *ngIf="error()">{{ error() }}</div>

            <button type="submit" class="submit-btn" [disabled]="busy()">
              <span *ngIf="!busy()">{{ mode === 'login' ? 'Sign in' : 'Create account' }}</span>
              <span *ngIf="busy()">…</span>
              <span class="arrow" *ngIf="!busy()">→</span>
            </button>
          </form>

          <div class="divider"><span>or</span></div>

          <button class="guest-btn" (click)="guest.emit()">
            Play as guest
          </button>
        </div>

        <div class="deco-card c1"></div>
        <div class="deco-card c2"></div>
        <div class="deco-card c3"></div>
      </div>
    </div>
  `,
  styles: [`
    .scene {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px;
      gap: 28px;
      overflow: hidden;
    }
    .hero { text-align: center; z-index: 2; }
    .suit-row {
      display: flex;
      justify-content: center;
      gap: 16px;
      margin-bottom: 8px;
    }
    .suit {
      font-size: 24px;
      color: var(--gold);
      opacity: 0.9;
      animation: suitFloat 3.5s ease-in-out infinite;
    }
    .suit.red { color: #ff8595; }
    .suit:nth-child(2) { animation-delay: 0.3s; }
    .suit:nth-child(3) { animation-delay: 0.6s; }
    .suit:nth-child(4) { animation-delay: 0.9s; }

    .title {
      margin: 0;
      font-family: 'Georgia', serif;
      font-size: 64px;
      letter-spacing: 6px;
      color: var(--gold);
      text-shadow: 0 4px 24px rgba(255, 209, 102, 0.4);
    }
    .title .dot {
      color: var(--paper);
      margin: 0 4px;
      font-weight: 400;
      opacity: 0.6;
    }
    .tagline {
      margin: 6px 0 0 0;
      color: var(--muted);
      letter-spacing: 3px;
      font-size: 13px;
      text-transform: uppercase;
    }

    .card-stack {
      position: relative;
      z-index: 2;
    }
    .auth-card {
      position: relative;
      z-index: 3;
      width: 400px;
      max-width: 90vw;
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.92) 0%, rgba(8, 43, 30, 0.95) 100%);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 20px;
      padding: 22px 26px;
      box-shadow:
        0 20px 60px rgba(0,0,0,0.5),
        inset 0 1px 0 rgba(255,255,255,0.05);
    }
    .tabs {
      display: flex;
      gap: 6px;
      background: rgba(0,0,0,0.3);
      padding: 4px;
      border-radius: 12px;
      margin-bottom: 20px;
    }
    .tab {
      flex: 1;
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 8px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1px;
      text-transform: uppercase;
      transition: all 0.15s;
    }
    .tab.active {
      background: rgba(255, 209, 102, 0.15);
      color: var(--accent);
      box-shadow: inset 0 0 0 1px rgba(255, 209, 102, 0.4);
    }

    .field { margin-bottom: 14px; }
    label {
      display: block;
      font-size: 11px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: var(--muted);
      font-weight: 700;
      margin-bottom: 5px;
    }
    input {
      width: 100%;
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.1);
      color: var(--paper);
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 14px;
      font-family: inherit;
      transition: all 0.15s;
    }
    input:focus {
      outline: none;
      border-color: var(--accent);
      background: rgba(0,0,0,0.4);
      box-shadow: 0 0 0 3px rgba(255, 209, 102, 0.1);
    }
    .hint {
      margin-top: 6px;
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
      line-height: 1.4;
    }
    .error {
      background: rgba(201, 52, 52, 0.15);
      border: 1px solid rgba(201, 52, 52, 0.4);
      color: #ff8080;
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 12px;
    }
    .submit-btn {
      width: 100%;
      padding: 12px;
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
      border: none;
      border-radius: 12px;
      font-weight: 800;
      font-size: 14px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      transition: all 0.15s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .submit-btn:not(:disabled):hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 24px rgba(255, 209, 102, 0.35);
    }
    .submit-btn:disabled { opacity: 0.6; cursor: wait; }

    .divider {
      display: flex;
      align-items: center;
      margin: 18px 0 14px 0;
      gap: 10px;
      font-size: 11px;
      color: var(--muted);
      letter-spacing: 2px;
      text-transform: uppercase;
    }
    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: rgba(255,255,255,0.1);
    }

    .guest-btn {
      width: 100%;
      padding: 10px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.12);
      color: var(--paper);
      border-radius: 10px;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1px;
      transition: all 0.15s;
    }
    .guest-btn:hover {
      background: rgba(255,255,255,0.1);
      transform: translateY(-2px);
    }

    /* Decorative playing cards peeking behind the auth card */
    .deco-card {
      position: absolute;
      width: 96px;
      height: 136px;
      background: linear-gradient(135deg, #0e5339 0%, #082b1e 100%);
      border: 2px solid rgba(212, 175, 55, 0.5);
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.5);
      pointer-events: none;
    }
    .deco-card::before {
      content: '';
      position: absolute;
      inset: 4px;
      border: 1.5px solid rgba(212, 175, 55, 0.3);
      border-radius: 8px;
      background: repeating-linear-gradient(
        45deg, transparent 0 8px, rgba(212,175,55,0.08) 8px 9px);
    }
    .c1 { top: -30px; left: -70px; transform: rotate(-16deg); z-index: 2; }
    .c2 { top: 30px; left: -40px; transform: rotate(-9deg); z-index: 1; }
    .c3 { top: -20px; right: -60px; transform: rotate(14deg); z-index: 2; }

    @keyframes suitFloat {
      0%, 100% { transform: translateY(0) scale(1); }
      50% { transform: translateY(-4px) scale(1.08); }
    }

    @media (max-width: 500px) {
      .title { font-size: 44px; letter-spacing: 3px; }
      .deco-card { display: none; }
    }
  `],
})
export class LoginComponent {
  @Output() ready = new EventEmitter<void>();
  @Output() guest = new EventEmitter<void>();

  private auth = inject(AuthService);
  mode: Mode = 'login';
  username = '';
  password = '';
  busy = signal(false);
  error = signal<string | null>(null);

  setMode(m: Mode): void {
    this.mode = m;
    this.error.set(null);
  }

  submit(ev: Event): void {
    ev.preventDefault();
    if (this.busy()) return;
    this.error.set(null);
    this.busy.set(true);
    const call = this.mode === 'login'
      ? this.auth.login(this.username, this.password)
      : this.auth.register(this.username, this.password);
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.ready.emit();
      },
      error: e => {
        this.busy.set(false);
        this.error.set(e?.error?.error || 'Something went wrong.');
      },
    });
  }
}
