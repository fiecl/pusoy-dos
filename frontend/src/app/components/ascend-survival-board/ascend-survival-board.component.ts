import { Component, Input, Output, EventEmitter, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardComponent } from '../card/card.component';
import { AvatarComponent } from '../avatar/avatar.component';
import { PlayAreaComponent } from '../play-area/play-area.component';
import { Card } from '../../models/game.models';
import {
  ASCEND_COMBO_LABEL, AscendComboType,
  PublicAscendMatch, PublicAscendState,
} from '../../models/ascend.models';
import { AscendComboService } from '../../services/ascend.service';

interface SlotView {
  globalId: number;
  name: string;
  theme: any;
  avatarUrl?: string;
  eliminated: boolean;
  placement: number;        // 0 if not eliminated (final match placement)
  qualifiedRank: number;    // 0 if not yet qualified this round; else 1,2,3,…
  // When active in current round:
  active: boolean;
  seat?: number;            // seat index in current game
  handSize?: number;
  passed?: boolean;
  hasReversal?: boolean;
  isTurn?: boolean;
}

@Component({
  selector: 'app-ascend-survival-board',
  standalone: true,
  imports: [CommonModule, CardComponent, AvatarComponent, PlayAreaComponent],
  template: `
    <div class="board">
      <div class="top-bar">
        <div class="brand">
          <span class="suit">⤊</span>
          <span class="brand-text">Ascend · Survival</span>
          <span class="pill mode-pill">{{ match.config.playerCount }}p</span>
          <span class="difficulty pill" [class]="match.config.difficulty">
            {{ match.config.difficulty }}
          </span>
          <span class="round-pill">
            Round <strong>{{ state.round }}</strong>
            · {{ state.deckCount }} deck<span *ngIf="state.deckCount > 1">s</span>
            · {{ activeCount }} left
          </span>
          <span class="reversal-indicator" *ngIf="state.reversalActive"
            title="Rank order is flipped: 3 is highest, 2 is lowest. Suits and straight validity are unchanged.">
            ⟲ Reversal · <strong>3 is strongest</strong>
          </span>
        </div>
        <button class="btn link" (click)="newGame.emit()">End match</button>
      </div>

      <!-- TOP ROW: first 10 opponents -->
      <div class="top-row">
        <div *ngFor="let s of topRowSlots"
          class="opp-slot"
          [class.active]="s.isTurn"
          [class.eliminated]="s.eliminated"
          [class.passed]="s.passed"
          [title]="s.name + (s.eliminated ? ' · eliminated' : '')"
        >
          <app-avatar [theme]="s.theme" [avatarUrl]="s.avatarUrl"
            [active]="!!s.isTurn" size="sm" />
          <div class="opp-name">{{ s.name }}</div>
          <div class="opp-meta">
            <span *ngIf="!s.eliminated" class="h">{{ s.handSize }}</span>
            <span *ngIf="s.hasReversal" class="rev">⟲</span>
            <span *ngIf="s.passed" class="p-tag">pass</span>
            <span *ngIf="s.eliminated" class="place">#{{ s.placement }}</span>
          <span *ngIf="!s.eliminated && s.qualifiedRank > 0" class="qual-rank">✓ Q{{ s.qualifiedRank }}</span>
          </div>
        </div>
      </div>

      <!-- MIDDLE ROW: left column + center + right column -->
      <div class="mid-row">
        <div class="left-col">
          <div *ngFor="let s of leftColSlots"
            class="opp-slot side"
            [class.active]="s.isTurn"
            [class.eliminated]="s.eliminated"
            [class.passed]="s.passed"
            [title]="s.name + (s.eliminated ? ' · eliminated' : '')"
          >
            <app-avatar [theme]="s.theme" [avatarUrl]="s.avatarUrl"
              [active]="!!s.isTurn" size="sm" />
            <div class="opp-name">{{ s.name }}</div>
            <div class="opp-meta">
              <span *ngIf="!s.eliminated" class="h">{{ s.handSize }}</span>
              <span *ngIf="s.hasReversal" class="rev">⟲</span>
              <span *ngIf="s.passed" class="p-tag">pass</span>
              <span *ngIf="s.eliminated" class="place">#{{ s.placement }}</span>
          <span *ngIf="!s.eliminated && s.qualifiedRank > 0" class="qual-rank">✓ Q{{ s.qualifiedRank }}</span>
            </div>
          </div>
        </div>

        <div class="center">
          <div class="message">{{ displayMessage }}</div>
          <app-play-area
            [currentCombo]="currentComboAsPd"
            [ownerName]="ownerName"
          />
        </div>

        <div class="right-col">
          <!-- Normal mode: Last plays + Bracket -->
          <ng-container *ngIf="!spectatorMode">
            <!-- Live standings panel (Feature 3) -->
            <div class="side-panel standings-panel">
              <div class="panel-head">
                <div class="label">Standings</div>
                <div class="hint">{{ match.eliminatedIds.length }} out · {{ (state.finishers?.length ?? 0) }} qualified this round</div>
              </div>
              <div class="standings-list">
                <div *ngFor="let row of liveStandings"
                     class="standing-row"
                     [class.k-eliminated]="row.kind === 'eliminated'"
                     [class.k-qualified]="row.kind === 'qualified'"
                     [class.k-playing]="row.kind === 'playing'"
                     [class.k-me]="row.globalId === 0">
                  <div class="st-badge" [style.background]="row.theme?.primary">
                    <img *ngIf="row.avatarUrl" [src]="row.avatarUrl" alt="" />
                    <span *ngIf="!row.avatarUrl">{{ row.theme?.initial || row.name.charAt(0) }}</span>
                  </div>
                  <div class="st-name">{{ row.name }}</div>
                  <div class="st-label">{{ row.label }}</div>
                </div>
              </div>
            </div>

            <div class="side-panel">
              <div class="panel-head">
                <div class="label">Last plays</div>
              </div>
              <div class="plays-scroll">
                <div *ngIf="state.playHistory.length === 0" class="empty">—</div>
                <div *ngFor="let p of reversedHistory.slice(0, 6)" class="entry">
                  <div class="entry-head">
                    <div class="dot" [style.background]="themeForSeat(p.playerId)"></div>
                    <div class="who">{{ nameForSeat(p.playerId) }}</div>
                    <div class="type">
                      {{ comboLabel(p.combo.type) }}
                      <span *ngIf="p.reversed" class="rev">⟲</span>
                    </div>
                  </div>
                  <div class="mini-cards">
                    <app-card *ngFor="let c of p.combo.cards"
                      [card]="c" [disabled]="true" size="tiny" />
                  </div>
                </div>
              </div>
            </div>

            <div class="side-panel bracket-panel">
              <div class="panel-head">
                <div class="label">Bracket</div>
              </div>
              <div class="bracket">
                <div class="bracket-row">
                  <span class="bracket-label">Alive</span>
                  <span class="bracket-val alive">{{ activeCount }}</span>
                </div>
                <div class="bracket-row">
                  <span class="bracket-label">Eliminated</span>
                  <span class="bracket-val ko">{{ match.eliminatedIds.length }}</span>
                </div>
                <div class="bracket-row" *ngIf="humanPlacement">
                  <span class="bracket-label">Your place</span>
                  <span class="bracket-val">#{{ humanPlacement }}</span>
                </div>
              </div>
            </div>
          </ng-container>

          <!-- Spectator mode: compact bracket + revealed hands -->
          <ng-container *ngIf="spectatorMode">
            <div class="side-panel bracket-panel compact">
              <div class="bracket-inline">
                <span class="b-item"><span class="b-dot alive"></span>{{ activeCount }} alive</span>
                <span class="b-item"><span class="b-dot ko"></span>{{ match.eliminatedIds.length }} out</span>
                <span class="b-item" *ngIf="humanPlacement">You · #{{ humanPlacement }}</span>
              </div>
            </div>

            <div class="side-panel hands-panel">
              <div class="panel-head">
                <div class="label">Revealed hands</div>
                <div class="hint">👁️ live</div>
              </div>
              <div class="hands-scroll">
                <div *ngFor="let opp of revealedOpponents" class="hand-row">
                  <div class="hand-head">
                    <div class="dot" [style.background]="themeForSeat(opp.id)"></div>
                    <div class="who">{{ opp.name }}</div>
                    <div class="count">{{ opp.handSize }}</div>
                  </div>
                  <div class="hand-cards">
                    <app-card *ngFor="let c of (opp.hand ?? [])"
                      [card]="c" [disabled]="true" size="tiny" />
                    <div *ngIf="(opp.hand ?? []).length === 0" class="qualified-tag">
                      ✓ qualified
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </ng-container>
        </div>
      </div>

      <!-- BOTTOM: You + hand + actions -->
      <div class="bottom">
        <div class="you-bar" *ngIf="!state.roundOver && !spectatorMode">
          <div class="you-info">
            <app-avatar [theme]="state.you.theme" [avatarUrl]="state.you.avatarUrl"
              size="md" [active]="isYourTurn && !isAnimating" />
            <div>
              <div class="you-name">
                {{ state.you.name }}
                <span class="token" *ngIf="state.you.hasReversal" title="Reversal token">⟲</span>
              </div>
              <div class="you-status">{{ youStatus }}</div>
            </div>
          </div>

          <div class="selection-info">
            <span *ngIf="autoMode" class="auto">
              🤖 AUTO-PLAY — AI picks your moves
            </span>
            <ng-container *ngIf="!autoMode">
              <span *ngIf="selected.size > 0 && !selectedCombo" class="invalid">
                ✗ Not a valid combo
              </span>
              <span *ngIf="selectedCombo && selectedBeatsCurrent" class="valid">
                ✓ {{ comboLabel(selectedCombo.type) }}
                <span class="valid-sub">beats the table</span>
              </span>
              <span *ngIf="selectedCombo && !selectedBeatsCurrent" class="weak">
                ⚠ {{ comboLabel(selectedCombo.type) }} —
                <span class="weak-sub">
                  <span *ngIf="!state.reversalActive">too low to beat the current play</span>
                  <span *ngIf="state.reversalActive">too low under <strong>Reversal</strong> (3 is strongest)</span>
                </span>
              </span>
              <span *ngIf="selected.size === 0" class="muted">
                Click cards to select
              </span>
            </ng-container>
          </div>

          <div class="actions">
            <button class="btn auto"
              [class.on]="autoMode"
              [disabled]="isAnimating"
              (click)="toggleAutoMode()"
              title="Let the AI pick your moves">
              {{ autoMode ? '🤖 Auto ON' : '🤖 Auto' }}
            </button>
            <button *ngIf="canUseReversal"
              class="btn reversal" [class.armed]="willUseReversal"
              (click)="toggleReversal()">⟲ {{ willUseReversal ? 'ON' : 'Reversal' }}</button>
            <button class="btn clear"
              [disabled]="selected.size === 0 || !isYourTurn || isAnimating"
              (click)="clearSelection()">Clear</button>
            <button class="btn pass"
              [disabled]="!canPass || isAnimating"
              (click)="pass.emit()">Pass</button>
            <button class="btn play"
              [disabled]="!canPlay || isAnimating"
              (click)="submitPlay()">Play</button>
          </div>
        </div>

        <!-- Spectator banner (qualified this round OR eliminated from match) -->
        <div class="you-bar spectator" *ngIf="!state.roundOver && spectatorMode">
          <app-avatar [theme]="state.you.theme" [avatarUrl]="state.you.avatarUrl" size="md" />
          <div class="spectator-info">
            <div class="spectator-title">
              <span *ngIf="humanEliminated">You were eliminated · #{{ humanPlacement }}</span>
              <span *ngIf="!humanEliminated">You qualified for next round</span>
            </div>
            <div class="spectator-sub">
              👁️ Watching live — opponent hands are revealed
            </div>
          </div>
          <button class="btn link" (click)="newGame.emit()">End match</button>
        </div>

        <div class="hand" *ngIf="sortedHand.length > 0">
          <app-card *ngFor="let c of sortedHand; trackBy: cardTrack"
            [card]="c"
            [selected]="selected.has(c.id)"
            [disabled]="!isYourTurn || state.roundOver || isAnimating"
            (cardClick)="toggleCard(c)" />
        </div>
      </div>
    </div>
  `,
  styles: [`
    .board {
      position: fixed;
      inset: 0;
      display: grid;
      grid-template-rows: auto auto 1fr auto;
      padding: 8px 12px;
      gap: 6px;
      overflow: hidden;
    }
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 2px 4px;
      flex-wrap: wrap;
      gap: 6px;
    }
    .brand { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .brand .suit { font-size: 20px; color: var(--gold); }
    .brand-text {
      font-size: 18px;
      font-weight: 800;
      color: var(--gold);
      letter-spacing: 2px;
      font-family: 'Georgia', serif;
    }
    .pill {
      padding: 2px 8px;
      border-radius: 10px;
      font-size: 10px;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      font-weight: 700;
    }
    .mode-pill { background: rgba(255, 128, 168, 0.18); color: #ffb3cf; }
    .difficulty.easy { background: rgba(127, 217, 127, 0.2); color: #7fd97f; }
    .difficulty.medium { background: rgba(255, 209, 102, 0.2); color: var(--accent); }
    .difficulty.hard { background: rgba(255, 130, 102, 0.2); color: #ff8266; }
    .round-pill {
      font-size: 11px; color: var(--muted);
      background: rgba(0,0,0,0.3);
      padding: 3px 10px; border-radius: 12px;
    }
    .round-pill strong { color: var(--paper); font-weight: 700; }
    .reversal-indicator {
      font-weight: 800;
      color: #fff;
      background: linear-gradient(135deg, #c93434, #8a2222);
      border: 1px solid #ff8080;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      animation: pulseRev 1.5s ease-in-out infinite;
      box-shadow: 0 0 14px rgba(201,52,52,0.4);
      cursor: help;
    }
    .reversal-indicator strong { color: #ffd700; }
    @keyframes pulseRev { 0%,100% { opacity: 1; } 50% { opacity: 0.6; } }

    /* TOP ROW: 10 opponents */
    .top-row {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 6px;
      padding: 0 2px;
    }

    /* MIDDLE ROW: left column (6) + center + right (side panels) */
    .mid-row {
      display: grid;
      grid-template-columns: 120px 1fr 230px;
      gap: 10px;
      min-height: 0;
    }
    .left-col {
      display: grid;
      grid-template-rows: repeat(6, 1fr);
      gap: 6px;
    }
    .center {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      min-width: 0;
    }
    .message {
      padding: 6px 14px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border-radius: 18px;
      font-size: 13px;
      color: var(--paper);
      border: 1px solid rgba(255,255,255,0.08);
      max-width: 95%;
      text-align: center;
    }
    .right-col {
      display: grid;
      grid-template-rows: 1fr auto;
      gap: 8px;
      min-height: 0;
    }

    /* Opponent slots */
    .opp-slot {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      padding: 6px 4px;
      background: rgba(10, 30, 22, 0.55);
      border: 1.5px solid rgba(255,255,255,0.08);
      border-radius: 10px;
      transition: all 0.2s;
      min-width: 0;
    }
    .opp-slot.side { padding: 6px 4px; }
    .opp-slot.active {
      border-color: var(--accent);
      box-shadow: 0 0 14px rgba(255, 209, 102, 0.3);
    }
    .opp-slot.eliminated {
      opacity: 0.35;
      filter: grayscale(0.9);
    }
    .opp-slot.passed { opacity: 0.7; }
    .opp-name {
      font-weight: 700;
      font-size: 10px;
      color: var(--paper);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .opp-slot.side .opp-name { font-size: 10px; }
    .opp-meta {
      display: flex;
      gap: 3px;
      align-items: center;
      font-size: 9px;
      color: var(--muted);
    }
    .opp-meta .h {
      background: rgba(255,255,255,0.08);
      padding: 1px 5px;
      border-radius: 6px;
      font-weight: 700;
      color: var(--paper);
    }
    .opp-meta .rev {
      color: #ffb3b3;
      background: rgba(255,128,128,0.18);
      border-radius: 50%;
      width: 14px; height: 14px;
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 9px;
    }
    .opp-meta .p-tag {
      background: rgba(255,255,255,0.08);
      padding: 1px 4px;
      border-radius: 4px;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .opp-meta .place {
      background: rgba(201,52,52,0.18);
      color: #ff8080;
      padding: 1px 5px;
      border-radius: 6px;
      font-weight: 800;
    }

    /* Right-side panels */
    /* Feature 2 — turn counter / safety indicator */
    .turn-pill {
      position: fixed;
      top: 14px; right: 14px;
      z-index: 50;
      min-width: 180px;
      padding: 8px 12px;
      background: rgba(10, 14, 22, 0.85);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      font-size: 11px;
      color: var(--muted);
      letter-spacing: 0.4px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
    }
    .turn-pill[data-level="warn"]  { border-color: rgba(255, 193, 7, 0.45); }
    .turn-pill[data-level="danger"]{ border-color: rgba(255, 70, 70, 0.6); box-shadow: 0 6px 18px rgba(255,70,70,0.35); }
    .turn-top { display: flex; justify-content: space-between; align-items: baseline; }
    .turn-label { font-weight: 700; text-transform: uppercase; }
    .turn-val { font-weight: 800; color: var(--paper); font-size: 14px; font-variant-numeric: tabular-nums; }
    .turn-max { color: var(--muted); font-weight: 600; font-size: 11px; }
    .turn-track {
      margin-top: 6px;
      height: 4px;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 2px;
      overflow: hidden;
    }
    .turn-fill {
      height: 100%;
      background: linear-gradient(90deg, #4caf50, #81c784);
      transition: width 0.25s ease;
    }
    .turn-pill[data-level="warn"] .turn-fill {
      background: linear-gradient(90deg, #ffb300, #ffc947);
    }
    .turn-pill[data-level="danger"] .turn-fill {
      background: linear-gradient(90deg, #d32f2f, #ff5252);
    }
    .turn-bot { margin-top: 3px; font-size: 10px; letter-spacing: 0.5px; opacity: 0.75; }

    /* Feature 3 — live standings panel + qual rank badge */
    .qual-rank {
      display: inline-block;
      padding: 2px 6px;
      background: linear-gradient(135deg, rgba(76, 175, 80, 0.3), rgba(76, 175, 80, 0.15));
      color: #c8f7c8;
      border: 1px solid rgba(76, 175, 80, 0.5);
      border-radius: 4px;
      font-weight: 800;
      font-size: 10px;
      letter-spacing: 0.5px;
    }
    .standings-panel .standings-list {
      display: flex; flex-direction: column; gap: 4px;
      max-height: 300px; overflow-y: auto; padding-right: 4px;
    }
    .standing-row {
      display: flex; align-items: center; gap: 8px;
      padding: 5px 8px;
      background: rgba(255, 255, 255, 0.03);
      border-radius: 6px;
      font-size: 12px;
      border-left: 2px solid transparent;
    }
    .standing-row.k-eliminated { opacity: 0.6; border-left-color: rgba(201, 52, 52, 0.6); }
    .standing-row.k-qualified { border-left-color: rgba(76, 175, 80, 0.8); background: rgba(76, 175, 80, 0.08); }
    .standing-row.k-playing { opacity: 0.85; }
    .standing-row.k-me { background: rgba(255, 209, 102, 0.1); border-left-color: rgba(255, 209, 102, 0.8); font-weight: 700; }
    .st-badge {
      width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      font-size: 10px; font-weight: 800; color: #000; overflow: hidden;
    }
    .st-badge img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .st-name { flex: 1; color: var(--paper); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .st-label {
      font-variant-numeric: tabular-nums; font-weight: 800;
      color: var(--paper); font-size: 11px; letter-spacing: 0.3px;
    }
    .standing-row.k-eliminated .st-label { color: #ff8080; }
    .standing-row.k-qualified .st-label { color: #a5f3a5; }
    .standing-row.k-playing .st-label { color: var(--muted); }

    .side-panel {
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 0;
    }
    .panel-head {
      padding-bottom: 6px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .panel-head .label {
      font-weight: 700;
      font-size: 11px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: var(--gold);
    }
    .plays-scroll {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .plays-scroll::-webkit-scrollbar { width: 4px; }
    .plays-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px; }
    .empty { font-style: italic; color: var(--muted); font-size: 12px; text-align: center; padding: 12px 0; }
    .entry {
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.04);
      border-radius: 8px;
      padding: 5px 7px;
    }
    .entry-head {
      display: flex; align-items: center; gap: 4px; margin-bottom: 4px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .who { font-weight: 700; font-size: 10px; color: var(--paper); }
    .type {
      font-size: 9px;
      color: var(--accent);
      text-transform: uppercase;
      letter-spacing: 0.7px;
      margin-left: auto;
    }
    .rev { color: #ff8080; margin-left: 2px; }
    .mini-cards { display: flex; gap: 2px; flex-wrap: wrap; }

    .bracket-panel { flex-grow: 0; }
    .bracket { display: flex; flex-direction: column; gap: 4px; }
    .bracket-row {
      display: flex;
      justify-content: space-between;
      padding: 4px 6px;
      background: rgba(0,0,0,0.2);
      border-radius: 6px;
      font-size: 11px;
    }
    .bracket-label { color: var(--muted); }
    .bracket-val { font-weight: 800; color: var(--paper); font-family: 'Georgia', serif; }
    .bracket-val.alive { color: #7fd97f; }
    .bracket-val.ko { color: #ff8080; }

    .bracket-panel.compact { padding: 8px 10px; }
    .bracket-inline {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 11px;
      color: var(--paper);
      align-items: center;
    }
    .b-item { display: inline-flex; align-items: center; gap: 4px; }
    .b-dot {
      width: 8px; height: 8px; border-radius: 50%;
      display: inline-block;
    }
    .b-dot.alive { background: #7fd97f; }
    .b-dot.ko    { background: #ff8080; }

    .hands-panel { flex: 1; min-height: 0; }
    .hands-scroll {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .hands-scroll::-webkit-scrollbar { width: 5px; }
    .hands-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 2px; }

    .hand-row {
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.05);
      border-radius: 10px;
      padding: 6px 8px;
    }
    .hand-head {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-bottom: 5px;
    }
    .hand-head .dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
    .hand-head .who { font-weight: 700; font-size: 11px; color: var(--paper); flex: 1; }
    .hand-head .count {
      font-size: 10px;
      font-weight: 700;
      color: var(--muted);
      background: rgba(255,255,255,0.08);
      padding: 1px 6px;
      border-radius: 6px;
    }
    .hand-cards {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      min-height: 22px;
    }
    .qualified-tag {
      font-size: 10px;
      color: #7fd97f;
      font-style: italic;
      padding: 2px 4px;
    }

    /* BOTTOM */
    .bottom {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: center;
    }
    .you-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      background: rgba(10, 30, 22, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 16px;
      padding: 8px 14px;
      min-width: 720px;
    }

    .you-info { display: flex; align-items: center; gap: 10px; }
    .you-name { font-weight: 800; font-size: 14px; }
    .you-status {
      font-size: 11px; color: var(--muted);
      text-transform: uppercase; letter-spacing: 1px;
    }
    .token {
      display: inline-block;
      background: rgba(255,128,128,0.2);
      color: #ffb3b3;
      border-radius: 50%;
      width: 16px; height: 16px;
      font-size: 10px;
      line-height: 16px;
      text-align: center;
      font-weight: 800;
      margin-left: 4px;
    }
    .selection-info { font-size: 12px; flex: 1; text-align: center; }
    .selection-info .valid { color: var(--accent); font-weight: 700; }
    .selection-info .invalid { color: var(--red); }
    .selection-info .muted { color: var(--muted); font-style: italic; }
    .selection-info .weak {
      color: #ffb366;
      font-weight: 700;
    }
    .selection-info .weak-sub {
      color: var(--muted);
      font-weight: 500;
      font-size: 11px;
    }
    .selection-info .weak-sub strong {
      color: #ff8080;
    }
    .selection-info .valid-sub {
      color: var(--muted);
      font-weight: 500;
      font-size: 11px;
      margin-left: 4px;
    }
    .actions { display: flex; gap: 6px; }
    .btn {
      padding: 7px 12px;
      border-radius: 10px;
      border: none;
      font-weight: 700;
      font-size: 11px;
      letter-spacing: 0.5px;
      cursor: pointer;
    }
    .btn:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.1); }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn.clear { background: rgba(255,255,255,0.08); color: var(--paper); }
    .btn.pass { background: linear-gradient(135deg, #2b6cb5, #1d4a8f); color: #fff; }
    .btn.play { background: linear-gradient(135deg, #ffd166, #e6b347); color: var(--ink); }
    .btn.reversal {
      background: rgba(201,52,52,0.15);
      border: 1px solid rgba(201,52,52,0.4);
      color: #ff8080;
    }
    .btn.reversal.armed {
      background: rgba(201,52,52,0.4);
      color: #fff;
    }
    .btn.auto {
      background: rgba(93,155,255,0.15);
      border: 1px solid rgba(93,155,255,0.4);
      color: #8ecaff;
    }
    .btn.auto.on {
      background: linear-gradient(135deg, #5aa9ff, #3b7bd6);
      color: #fff;
      box-shadow: 0 0 14px rgba(93,155,255,0.45);
    }
    .selection-info .auto {
      color: #8ecaff;
      font-weight: 700;
      letter-spacing: 1px;
    }

    .you-bar.spectator {
      border-color: rgba(93,155,255,0.35);
      background: rgba(93,155,255,0.08);
      padding: 10px 18px;
      gap: 14px;
    }
    .spectator-info { flex: 1; }
    .spectator-title {
      font-weight: 800; font-size: 14px; color: var(--paper);
    }
    .spectator-sub {
      font-size: 11px; color: var(--muted); margin-top: 2px;
      letter-spacing: 0.5px;
    }
    .btn.link {
      background: transparent;
      color: var(--accent);
      font-size: 12px;
      text-decoration: underline;
      padding: 0;
      cursor: pointer;
    }
    .elim-msg { color: var(--paper); font-size: 13px; }
    .elim-msg strong { color: var(--accent); }

    .hand {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      justify-content: center;
      padding: 4px;
      max-width: 95vw;
    }
    .empty-hand { padding: 20px; color: var(--muted); font-style: italic; }
  `],
})
export class AscendSurvivalBoardComponent implements OnChanges {
  @Input({ required: true }) match!: PublicAscendMatch;
  @Input({ required: true }) state!: PublicAscendState;
  @Input() isAnimating = false;
  @Input() liveMessage: string | null = null;
  @Output() play = new EventEmitter<{ cardIds: string[]; useReversal: boolean }>();
  @Output() pass = new EventEmitter<void>();
  @Output() autoPlay = new EventEmitter<void>();
  @Output() nextRound = new EventEmitter<void>();
  @Output() newGame = new EventEmitter<void>();

  selected = new Set<string>();
  willUseReversal = false;
  autoMode = false;

  constructor(private combo: AscendComboService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['state']) {
      if (!this.isYourTurn) {
        this.selected.clear();
        this.willUseReversal = false;
      } else {
        const ids = new Set(this.state.you.hand.map(c => c.id));
        for (const sid of [...this.selected]) if (!ids.has(sid)) this.selected.delete(sid);
      }
      if (!this.canUseReversal) this.willUseReversal = false;

      // Auto-play when turned on and it's the human's turn and not animating.
      if (this.autoMode && this.isYourTurn && !this.isAnimating) {
        // Small delay so the UI can render briefly before the auto-play fires.
        setTimeout(() => {
          if (this.autoMode && this.isYourTurn && !this.isAnimating) {
            this.autoPlay.emit();
          }
        }, 500);
      }
    }
  }

  toggleAutoMode(): void {
    this.autoMode = !this.autoMode;
    if (this.autoMode && this.isYourTurn && !this.isAnimating) {
      setTimeout(() => this.autoPlay.emit(), 200);
    }
  }

  get spectatorMode(): boolean {
    return !!this.state.spectatorMode;
  }
  get humanEliminated(): boolean {
    return !!this.state.humanEliminated;
  }

  /** In spectator mode, show opponent hands if they're exposed. */
  opponentHand(seat: number): any[] | null {
    const opp = this.state.opponents.find(o => o.id === seat);
    return opp?.hand ?? null;
  }

  /** 16 opponent slots in the match's randomized display order. */
  get allOpponentSlots(): SlotView[] {
    const slots: SlotView[] = [];
    const N = this.match.playerNames.length;
    // Use the match's shuffled display order (skip index 0 = human).
    const order: number[] = (this.match.displayOrder && this.match.displayOrder.length === N)
      ? this.match.displayOrder.slice(1)
      : Array.from({ length: N - 1 }, (_, i) => i + 1);
    const finishers = this.state.finishers ?? [];
    for (const g of order) {
      const eliminated = this.match.eliminatedIds.includes(g);
      const placement = this.match.placements[g] || 0;
      const seat = this.match.seatToGlobal.indexOf(g);
      const opp = seat >= 0 ? this.state.opponents.find(o => o.id === seat) : undefined;
      // Qualification rank this round: finisher position + 1 (0 if not qualified).
      const finisherIdx = seat >= 0 ? finishers.indexOf(seat) : -1;
      const qualifiedRank = finisherIdx >= 0 ? finisherIdx + 1 : 0;
      slots.push({
        globalId: g,
        name: this.match.playerNames[g],
        theme: this.match.playerThemes[g],
        avatarUrl: this.match.playerAvatars[g],
        eliminated,
        placement,
        qualifiedRank,
        active: !!opp,
        seat: seat >= 0 ? seat : undefined,
        handSize: opp?.handSize,
        passed: opp?.passed,
        hasReversal: opp?.hasReversal,
        isTurn: !!opp && this.state.currentPlayer === seat && !this.state.roundOver && !this.isAnimating,
      });
    }
    return slots;
  }
  get topRowSlots(): SlotView[] { return this.allOpponentSlots.slice(0, 10); }
  get leftColSlots(): SlotView[] { return this.allOpponentSlots.slice(10, 16); }

  // --- Feature 2: turn counter + safety limit indicator ---
  readonly SAFETY_LIMIT = 5000;
  get turnCount(): number { return this.state.turnCount ?? 0; }
  get safetyPercent(): number { return Math.min(100, (this.turnCount / this.SAFETY_LIMIT) * 100); }
  get safetyLevel(): 'ok' | 'warn' | 'danger' {
    const p = this.safetyPercent;
    if (p >= 75) return 'danger';
    if (p >= 40) return 'warn';
    return 'ok';
  }

  // --- Feature 3: live standings panel ---
  get liveStandings(): Array<{ globalId: number; name: string; theme: any; avatarUrl?: string;
      kind: 'eliminated' | 'qualified' | 'playing'; label: string; sortKey: number; }> {
    const N = this.match.playerNames.length;
    const finishers = this.state.finishers ?? [];
    const rows: Array<{ globalId: number; name: string; theme: any; avatarUrl?: string;
      kind: 'eliminated' | 'qualified' | 'playing'; label: string; sortKey: number; }> = [];
    for (let g = 0; g < N; g++) {
      const placement = this.match.placements[g] || 0;
      const seat = this.match.seatToGlobal.indexOf(g);
      const finisherIdx = seat >= 0 ? finishers.indexOf(seat) : -1;
      let kind: 'eliminated' | 'qualified' | 'playing';
      let label: string;
      let sortKey: number;
      if (placement > 0) {
        // Final placement is set (eliminated or champion).
        kind = 'eliminated';
        label = '#' + placement;
        sortKey = placement;
      } else if (finisherIdx >= 0) {
        kind = 'qualified';
        label = '✓ Q' + (finisherIdx + 1);
        sortKey = 100 + finisherIdx;  // after eliminated rows
      } else {
        kind = 'playing';
        label = '—';
        sortKey = 200;
      }
      rows.push({
        globalId: g,
        name: g === 0 ? 'You' : this.match.playerNames[g],
        theme: this.match.playerThemes[g],
        avatarUrl: this.match.playerAvatars[g],
        kind, label, sortKey,
      });
    }
    rows.sort((a, b) => a.sortKey - b.sortKey);
    return rows;
  }

  get activeCount(): number {
    return this.match.playerNames.length - this.match.eliminatedIds.length;
  }
  get humanPlacement(): number {
    return this.match.placements[0] || 0;
  }
  get youEliminated(): boolean {
    return this.match.eliminatedIds.includes(0);
  }

  get sortedHand(): Card[] {
    return [...this.state.you.hand].sort((a, b) => a.value - b.value);
  }
  get isYourTurn(): boolean {
    return this.state.currentPlayer === 0 && !this.state.roundOver && !this.youEliminated;
  }
  get selectedCards(): Card[] { return this.state.you.hand.filter(c => this.selected.has(c.id)); }
  get selectedCombo() {
    const dir = this.state.currentCombo ? this.state.reversalActive : this.willUseReversal;
    return this.combo.identify(this.selectedCards, dir);
  }
  get selectedBeatsCurrent(): boolean {
    const c = this.selectedCombo;
    if (!c) return false;
    return this.combo.beats(c, this.state.currentCombo);
  }
  get canPlay(): boolean {
    return this.isYourTurn && this.selectedCombo !== null && this.selectedBeatsCurrent;
  }
  get canPass(): boolean {
    return this.isYourTurn && this.state.currentCombo !== null && !this.state.mustIncludeLowest;
  }
  get canUseReversal(): boolean {
    return this.isYourTurn && !this.state.currentCombo && this.state.you.hasReversal;
  }
  get currentComboAsPd() { return this.state.currentCombo as any; }
  get ownerName(): string | null {
    const seat = this.state.currentComboOwner;
    if (seat === null) return null;
    return this.nameForSeat(seat);
  }
  get displayMessage(): string { return this.liveMessage ?? this.state.message; }
  get youStatus(): string {
    if (this.state.roundOver) return 'Round over';
    if (this.state.you.hand.length === 0) return 'Qualified';
    if (this.isAnimating) return 'Watching…';
    if (this.isYourTurn && this.state.mustIncludeLowest) return 'You lead with 3♣';
    if (this.isYourTurn && !this.state.currentCombo) return 'Your lead';
    if (this.isYourTurn) return 'Your turn';
    return 'Waiting';
  }

  nameForSeat(seat: number): string {
    if (seat === 0) return this.state.you.name;
    return this.state.opponents.find(o => o.id === seat)?.name ?? '?';
  }
  themeForSeat(seat: number): string {
    const t = seat === 0 ? this.state.you.theme : this.state.opponents.find(o => o.id === seat)?.theme;
    if (!t) return '#999';
    return `linear-gradient(135deg, ${t.primary}, ${t.secondary})`;
  }

  get reversedHistory() { return [...this.state.playHistory].reverse(); }

  /** Opponents with hand data available (only populated in spectator mode). */
  get revealedOpponents() {
    return this.state.opponents.filter(o => o.hand !== undefined);
  }

  toggleCard(c: Card): void {
    if (!this.isYourTurn || this.isAnimating) return;
    if (this.selected.has(c.id)) this.selected.delete(c.id);
    else this.selected.add(c.id);
  }
  clearSelection(): void { this.selected.clear(); }
  toggleReversal(): void {
    if (!this.canUseReversal) return;
    this.willUseReversal = !this.willUseReversal;
  }
  submitPlay(): void {
    if (!this.canPlay) return;
    this.play.emit({ cardIds: [...this.selected], useReversal: this.willUseReversal });
    this.willUseReversal = false;
  }
  cardTrack(_: number, c: Card): string { return c.id; }
  comboLabel(t: AscendComboType): string { return ASCEND_COMBO_LABEL[t]; }
}
