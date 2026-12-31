import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent } from '../card/card.component';
import { COMBO_LABEL, Combo } from '../../models/game.models';

@Component({
  selector: 'app-play-area',
  standalone: true,
  imports: [CommonModule, CardComponent],
  template: `
    <div class="play-area">
      <div class="label">On the table</div>
      <div class="stage" [class.just-played]="justPlayed">
        <div *ngIf="!currentCombo" class="empty">
          <div class="empty-text">— new trick —</div>
        </div>
        <div *ngIf="currentCombo" class="played">
          <div class="combo-type">{{ comboLabel }}</div>
          <div class="cards" [attr.data-key]="animKey">
            <div class="fly"
              *ngFor="let c of currentCombo.cards; let i = index"
              [style.animation-delay]="(i * 60) + 'ms'">
              <app-card [card]="c" [disabled]="true" />
            </div>
          </div>
          <div class="owner" *ngIf="ownerName">
            <span class="owner-label">Played by</span>
            <strong>{{ ownerName }}</strong>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .play-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      width: 100%;
    }
    .label {
      text-transform: uppercase;
      letter-spacing: 3px;
      font-size: 11px;
      color: var(--muted);
      font-weight: 600;
    }
    .stage {
      padding: 20px 28px;
      border-radius: 20px;
      min-width: 320px;
      min-height: 160px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0,0,0,0.3);
      border: 1px dashed rgba(212, 175, 55, 0.35);
      transition: box-shadow 0.3s ease;
    }
    .stage.just-played {
      box-shadow: 0 0 30px rgba(255, 209, 102, 0.3);
    }
    .empty-text {
      font-style: italic;
      color: var(--muted);
      font-size: 14px;
      letter-spacing: 2px;
    }
    .played {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .combo-type {
      font-size: 11px;
      color: var(--accent);
      font-weight: 800;
      letter-spacing: 3px;
      text-transform: uppercase;
      padding: 4px 12px;
      background: rgba(255, 209, 102, 0.1);
      border-radius: 20px;
      border: 1px solid rgba(255, 209, 102, 0.3);
    }
    .cards {
      display: flex;
      gap: 6px;
    }
    .fly {
      animation: flyIn 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
    }
    .owner {
      font-size: 12px;
      color: var(--muted);
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .owner-label { font-style: italic; }
    .owner strong { color: var(--paper); font-weight: 700; }
    @keyframes flyIn {
      from {
        opacity: 0;
        transform: translateY(-80px) scale(0.6) rotate(-6deg);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1) rotate(0);
      }
    }
  `],
})
export class PlayAreaComponent implements OnChanges {
  @Input() currentCombo: Combo | null = null;
  @Input() ownerName: string | null = null;

  justPlayed = false;
  animKey = 0;

  get comboLabel(): string {
    return this.currentCombo ? COMBO_LABEL[this.currentCombo.type] : '';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['currentCombo']) {
      this.animKey++;
      this.justPlayed = true;
      setTimeout(() => this.justPlayed = false, 600);
    }
  }
}
