import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Difficulty } from '../../models/game.models';

@Component({
  selector: 'app-difficulty',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="modal-backdrop">
      <div class="modal">
        <h1>Pusoy Dos</h1>
        <p class="subtitle">Choose your opponent's skill</p>

        <div class="choices">
          <button
            *ngFor="let diff of difficulties"
            class="choice"
            [class]="diff.value"
            (click)="start.emit(diff.value)"
          >
            <div class="level">{{ diff.label }}</div>
            <div class="description">{{ diff.description }}</div>
          </button>
        </div>

        <div class="rules">
          <h3>Rules reminder</h3>
          <ul>
            <li><strong>Ranks (low → high):</strong> 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, <strong>2</strong></li>
            <li><strong>Suits (low → high):</strong> ♣ &lt; ♠ &lt; ♥ &lt; <strong>♦</strong></li>
            <li>The player with the <strong>3♣</strong> starts.</li>
            <li>Valid plays: single, pair, triple, straight (5), flush (5), full house, 4-of-a-kind + 1, straight flush.</li>
            <li>Match the count on the table; beat it, or pass.</li>
          </ul>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 16px;
    }
    .modal {
      background: linear-gradient(135deg, #0e5339 0%, #082b1e 100%);
      border: 2px solid var(--gold);
      border-radius: 16px;
      padding: 32px;
      max-width: 620px;
      width: 100%;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6);
    }
    h1 {
      margin: 0 0 4px 0;
      font-size: 42px;
      text-align: center;
      color: var(--gold);
      font-family: 'Georgia', serif;
      letter-spacing: 2px;
    }
    .subtitle {
      margin: 0 0 24px 0;
      text-align: center;
      color: var(--muted);
    }
    .choices {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }
    .choice {
      background: rgba(255,255,255,0.08);
      border: 2px solid rgba(255,255,255,0.15);
      color: var(--paper);
      border-radius: 12px;
      padding: 18px 12px;
      transition: all 0.15s;
      text-align: center;
    }
    .choice:hover {
      background: rgba(255,255,255,0.15);
      border-color: var(--accent);
      transform: translateY(-3px);
    }
    .choice .level {
      font-size: 22px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .choice .description {
      font-size: 12px;
      color: var(--muted);
      line-height: 1.4;
    }
    .choice.easy .level { color: #7fd97f; }
    .choice.medium .level { color: var(--accent); }
    .choice.hard .level { color: #ff8266; }

    .rules {
      background: rgba(0,0,0,0.25);
      border-radius: 10px;
      padding: 14px 18px;
      font-size: 13px;
    }
    .rules h3 {
      margin: 0 0 8px 0;
      color: var(--gold);
      font-size: 14px;
      letter-spacing: 1px;
    }
    .rules ul {
      margin: 0;
      padding-left: 18px;
      color: var(--paper);
      line-height: 1.5;
    }
  `],
})
export class DifficultyComponent {
  @Output() start = new EventEmitter<Difficulty>();

  difficulties: { value: Difficulty; label: string; description: string }[] = [
    { value: 'easy',   label: 'Easy',   description: 'Plays minimum valid cards. No strategy.' },
    { value: 'medium', label: 'Medium', description: 'Saves bombs, prefers safe plays.' },
    { value: 'hard',   label: 'Hard',   description: 'Reads the table, takes control in endgame.' },
  ];
}
