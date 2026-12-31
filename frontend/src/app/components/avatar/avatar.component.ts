import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlayerTheme } from '../../models/game.models';

/**
 * Stylized gradient avatar. Original artwork — a circular gradient with the
 * player's initial, color-themed per character. No third-party art is bundled.
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="avatar"
      [class.active]="active"
      [class.small]="size === 'sm'"
      [class.large]="size === 'lg'"
      [style.background]="gradient"
      [style.box-shadow]="active ? glow : shadow"
    >
      <span class="initial" [style.text-shadow]="textShadow">{{ theme.initial }}</span>
      <div class="ring" *ngIf="active" [style.border-color]="theme.accent"></div>
      <div class="note" aria-hidden="true">♪</div>
    </div>
  `,
  styles: [`
    .avatar {
      position: relative;
      width: 64px;
      height: 64px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.25s ease, box-shadow 0.25s ease;
      border: 2px solid rgba(255,255,255,0.18);
    }
    .avatar.small { width: 42px; height: 42px; }
    .avatar.large { width: 92px; height: 92px; }
    .avatar.active { transform: scale(1.06); }
    .initial {
      color: #fff;
      font-weight: 800;
      font-size: 26px;
      font-family: 'Georgia', serif;
      letter-spacing: 1px;
      user-select: none;
    }
    .avatar.small .initial { font-size: 18px; }
    .avatar.large .initial { font-size: 38px; }
    .ring {
      position: absolute;
      inset: -5px;
      border-radius: 50%;
      border: 2px solid;
      animation: spin 4s linear infinite;
    }
    .note {
      position: absolute;
      bottom: -2px;
      right: -2px;
      background: rgba(255,255,255,0.95);
      color: #333;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      font-size: 11px;
      line-height: 20px;
      text-align: center;
      font-weight: 700;
      border: 1.5px solid rgba(0,0,0,0.1);
    }
    .avatar.small .note { width: 14px; height: 14px; font-size: 8px; line-height: 14px; }
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  `],
})
export class AvatarComponent {
  @Input({ required: true }) theme!: PlayerTheme;
  @Input() active = false;
  @Input() size: 'sm' | 'md' | 'lg' = 'md';

  get gradient(): string {
    return `linear-gradient(135deg, ${this.theme.primary} 0%, ${this.theme.secondary} 100%)`;
  }
  get glow(): string {
    return `0 0 24px ${this.theme.accent}, 0 6px 14px rgba(0,0,0,0.35)`;
  }
  get shadow(): string {
    return `0 6px 14px rgba(0,0,0,0.35)`;
  }
  get textShadow(): string {
    return `0 2px 4px rgba(0,0,0,0.3)`;
  }
}
