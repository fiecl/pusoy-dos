import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Card, RANK_LABEL, SUIT_SYMBOL } from '../../models/game.models';

export type CardSize = 'normal' | 'small' | 'tiny';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="card"
      [class.red]="isRed"
      [class.selected]="selected"
      [class.face-down]="faceDown"
      [class.playable]="!faceDown && !disabled"
      [class.disabled]="disabled"
      [class.size-small]="size === 'small'"
      [class.size-tiny]="size === 'tiny'"
      (click)="onClick()"
    >
      <ng-container *ngIf="!faceDown; else back">
        <div class="shine"></div>
        <div class="corner top">
          <div class="rank">{{ rankLabel }}</div>
          <div class="suit">{{ suitSymbol }}</div>
        </div>
        <div class="center">{{ suitSymbol }}</div>
        <div class="corner bottom">
          <div class="rank">{{ rankLabel }}</div>
          <div class="suit">{{ suitSymbol }}</div>
        </div>
      </ng-container>
      <ng-template #back>
        <div class="back-pattern">
          <div class="back-logo">PD</div>
        </div>
      </ng-template>
    </div>
  `,
  styles: [`
    .card {
      width: 68px;
      height: 96px;
      border-radius: 10px;
      background: linear-gradient(145deg, #fff 0%, #f1ead8 100%);
      color: #1a1a1a;
      box-shadow:
        0 4px 10px rgba(0,0,0,0.3),
        inset 0 1px 0 rgba(255,255,255,0.9);
      position: relative;
      user-select: none;
      transition: transform 0.18s cubic-bezier(0.2, 0.9, 0.3, 1.2),
                  box-shadow 0.18s ease;
      border: 1px solid rgba(0,0,0,0.12);
      flex-shrink: 0;
      overflow: hidden;
    }
    /* Smaller variants shrink the actual layout box so flex rows don't overflow. */
    .card.size-small {
      width: 38px;
      height: 54px;
      border-radius: 6px;
    }
    .card.size-tiny {
      width: 26px;
      height: 38px;
      border-radius: 4px;
    }

    .card.playable:hover {
      transform: translateY(-14px);
      box-shadow: 0 14px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.9);
    }
    .card.selected {
      transform: translateY(-24px);
      box-shadow: 0 18px 28px rgba(255, 209, 102, 0.55), 0 0 0 2px var(--accent) inset;
    }
    .card.disabled { filter: saturate(0.9) brightness(0.98); }
    .card.red { color: var(--red); }
    .shine {
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 40%;
      background: linear-gradient(180deg, rgba(255,255,255,0.4) 0%, transparent 100%);
      pointer-events: none;
    }
    .corner {
      position: absolute;
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1;
      font-weight: 700;
      font-family: 'Georgia', serif;
    }
    .corner.top { top: 5px; left: 6px; }
    .corner.bottom { bottom: 5px; right: 6px; transform: rotate(180deg); }
    .corner .rank { font-size: 15px; }
    .corner .suit { font-size: 14px; margin-top: 1px; }
    .center {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 34px;
      opacity: 0.9;
    }

    /* Small variant scales inner elements proportionally. */
    .card.size-small .corner.top { top: 2px; left: 3px; }
    .card.size-small .corner.bottom { bottom: 2px; right: 3px; }
    .card.size-small .corner .rank { font-size: 10px; }
    .card.size-small .corner .suit { font-size: 9px; }
    .card.size-small .center { font-size: 20px; }

    .card.size-tiny .corner { display: none; }
    .card.size-tiny .center { font-size: 14px; font-weight: 700; }

    .face-down {
      background: linear-gradient(135deg, #0e5339 0%, #072019 100%);
      border-color: #0a3d2e;
    }
    .back-pattern {
      position: absolute;
      inset: 4px;
      border: 2px solid rgba(212, 175, 55, 0.5);
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      background-image:
        repeating-linear-gradient(45deg, transparent 0 6px, rgba(212,175,55,0.08) 6px 7px);
    }
    .back-logo {
      font-weight: 900;
      font-size: 22px;
      color: var(--gold);
      letter-spacing: 2px;
      font-family: 'Georgia', serif;
    }
  `],
})
export class CardComponent {
  @Input() card?: Card;
  @Input() selected = false;
  @Input() disabled = false;
  @Input() faceDown = false;
  @Input() size: CardSize = 'normal';
  @Output() cardClick = new EventEmitter<Card>();

  get rankLabel(): string { return this.card ? RANK_LABEL[this.card.rank] : ''; }
  get suitSymbol(): string { return this.card ? SUIT_SYMBOL[this.card.suit] : ''; }
  get isRed(): boolean {
    return this.card ? (this.card.suit === 'H' || this.card.suit === 'D') : false;
  }

  onClick(): void {
    if (this.disabled || this.faceDown || !this.card) return;
    this.cardClick.emit(this.card);
  }
}
