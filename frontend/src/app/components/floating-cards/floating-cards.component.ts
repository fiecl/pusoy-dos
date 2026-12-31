import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Decorative ambient background — slowly drifting playing-card silhouettes
 * behind the main content. No interactivity, pointer-events disabled.
 */
@Component({
  selector: 'app-floating-cards',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="layer" aria-hidden="true">
      <div *ngFor="let c of cards" class="floater"
        [style.left]="c.left"
        [style.top]="c.top"
        [style.animation-duration]="c.duration"
        [style.animation-delay]="c.delay"
        [style.font-size]="c.size"
        [style.color]="c.color"
        [style.opacity]="c.opacity"
      >{{ c.symbol }}</div>
    </div>
  `,
  styles: [`
    .layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      z-index: 0;
    }
    .floater {
      position: absolute;
      font-family: 'Georgia', serif;
      font-weight: 700;
      user-select: none;
      animation-name: drift;
      animation-iteration-count: infinite;
      animation-timing-function: linear;
      text-shadow: 0 2px 6px rgba(0,0,0,0.3);
      will-change: transform;
    }
    @keyframes drift {
      0%   { transform: translate(0, 0) rotate(0deg); }
      25%  { transform: translate(40px, -30px) rotate(10deg); }
      50%  { transform: translate(-20px, -60px) rotate(-5deg); }
      75%  { transform: translate(30px, -90px) rotate(8deg); }
      100% { transform: translate(0, -120px) rotate(0deg); }
    }
  `],
})
export class FloatingCardsComponent {
  // Seeded positions — enough to feel ambient, light enough to ignore.
  cards = [
    { symbol: '♠', left: '5%',  top: '85%', size: '42px', color: 'rgba(255, 209, 102, 0.12)', duration: '24s', delay: '0s',   opacity: '1' },
    { symbol: '♥', left: '92%', top: '80%', size: '38px', color: 'rgba(255, 133, 149, 0.13)', duration: '28s', delay: '-4s',  opacity: '1' },
    { symbol: '♦', left: '15%', top: '95%', size: '52px', color: 'rgba(255, 133, 149, 0.1)',  duration: '32s', delay: '-9s',  opacity: '1' },
    { symbol: '♣', left: '80%', top: '92%', size: '46px', color: 'rgba(255, 209, 102, 0.1)',  duration: '26s', delay: '-2s',  opacity: '1' },
    { symbol: '♠', left: '50%', top: '100%', size: '60px', color: 'rgba(255, 209, 102, 0.08)', duration: '36s', delay: '-14s', opacity: '1' },
    { symbol: '♥', left: '35%', top: '90%', size: '34px', color: 'rgba(255, 133, 149, 0.1)',  duration: '22s', delay: '-6s',  opacity: '1' },
    { symbol: '♦', left: '65%', top: '88%', size: '40px', color: 'rgba(255, 133, 149, 0.08)', duration: '30s', delay: '-11s', opacity: '1' },
    { symbol: '♣', left: '25%', top: '82%', size: '36px', color: 'rgba(255, 209, 102, 0.09)', duration: '27s', delay: '-18s', opacity: '1' },
  ];
}
