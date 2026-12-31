import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvatarComponent } from '../avatar/avatar.component';
import { PublicPlayer } from '../../models/game.models';

@Component({
  selector: 'app-opponent',
  standalone: true,
  imports: [CommonModule, AvatarComponent],
  template: `
    <div class="opponent" [class.active]="isActive" [class.passed]="player.passed">
      <app-avatar
        [theme]="player.theme"
        [active]="isActive"
        [avatarUrl]="player.avatarUrl"
        size="md"
      />
      <div class="info">
        <div class="name">{{ player.name }}</div>
        <div class="meta">
          <span class="cards-count">
            <span class="icon">🂠</span>
            {{ player.handSize }}
          </span>
          <span class="pill thinking" *ngIf="isActive && !player.passed">Thinking…</span>
          <span class="pill passed" *ngIf="player.passed">Passed</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .opponent {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 18px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      transition: all 0.25s ease;
      min-width: 130px;
    }
    .opponent.active {
      border-color: var(--accent);
      box-shadow: 0 8px 24px rgba(255, 209, 102, 0.18);
      transform: translateY(-2px);
    }
    .opponent.passed { opacity: 0.55; }
    .info { text-align: center; }
    .name {
      font-weight: 700;
      font-size: 15px;
      color: var(--paper);
      letter-spacing: 0.5px;
    }
    .meta {
      display: flex;
      gap: 6px;
      align-items: center;
      justify-content: center;
      margin-top: 4px;
      font-size: 12px;
      color: var(--muted);
    }
    .cards-count {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: rgba(255,255,255,0.05);
      padding: 2px 8px;
      border-radius: 10px;
    }
    .icon { font-size: 11px; }
    .pill {
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .pill.thinking {
      background: var(--accent);
      color: var(--ink);
      animation: pulse 1.2s infinite;
    }
    .pill.passed {
      background: rgba(255,255,255,0.1);
      color: var(--muted);
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.55; }
    }
  `],
})
export class OpponentComponent {
  @Input({ required: true }) player!: PublicPlayer;
  @Input() isActive = false;
}
