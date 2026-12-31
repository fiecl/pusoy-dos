import {
  Component, EventEmitter, Output, OnInit, inject, signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CpuProfile, ProfileService } from '../../services/profile.service';
import { AuthService } from '../../services/auth.service';
import { AvatarComponent } from '../avatar/avatar.component';
import { ImageCropperDialogComponent } from '../image-cropper-dialog/image-cropper-dialog.component';
import { PlayerTheme } from '../../models/game.models';

interface SlotView {
  key: 'player' | number;    // 'player' for the signed-in user, 1..16 for CPUs
  title: string;
  defaultName: string;
  theme: PlayerTheme;
  name: string | null;
  avatarUrl: string | null;
  nameDraft: string;
  pendingCropped: Blob | null;
  pendingPreview: string | null;
  saving: boolean;
  error: string | null;
  canRename: boolean;
}

/** 16 CPU defaults — same roster as the Ascend Survival match. */
const CPU_DEFAULTS: { name: string; theme: PlayerTheme }[] = [
  { name: 'Ichika', theme: { primary: '#5aa9ff', secondary: '#3b7bd6', accent: '#8ecaff', initial: 'I' } },
  { name: 'Saki',   theme: { primary: '#ff9a7a', secondary: '#f26f5e', accent: '#ffc19b', initial: 'S' } },
  { name: 'Honami', theme: { primary: '#ff80a8', secondary: '#d14a7c', accent: '#ffb3cf', initial: 'H' } },
  { name: 'Shiho',  theme: { primary: '#9b7bff', secondary: '#6c4dd6', accent: '#c0a8ff', initial: 'S' } },
  { name: 'Minori', theme: { primary: '#7fd97f', secondary: '#4ea84e', accent: '#a7eea7', initial: 'M' } },
  { name: 'Haruka', theme: { primary: '#5edcc4', secondary: '#2fa389', accent: '#9bedd9', initial: 'H' } },
  { name: 'Airi',   theme: { primary: '#ffb366', secondary: '#d68222', accent: '#ffd49b', initial: 'A' } },
  { name: 'Shizuku',theme: { primary: '#bdd8ff', secondary: '#7fa6e0', accent: '#e4efff', initial: 'S' } },
  { name: 'Kohane', theme: { primary: '#ffb3c6', secondary: '#d67a8f', accent: '#ffd6e2', initial: 'K' } },
  { name: 'An',     theme: { primary: '#ff6b7a', secondary: '#c43a4a', accent: '#ff9ea9', initial: 'A' } },
  { name: 'Akito',  theme: { primary: '#f5c54a', secondary: '#b89216', accent: '#ffe085', initial: 'A' } },
  { name: 'Toya',   theme: { primary: '#6472e0', secondary: '#3a4bb5', accent: '#9aa3ef', initial: 'T' } },
  { name: 'Tsukasa',theme: { primary: '#ff8ab3', secondary: '#c75784', accent: '#ffb3cf', initial: 'T' } },
  { name: 'Emu',    theme: { primary: '#ffd16b', secondary: '#c79d2c', accent: '#ffe6a0', initial: 'E' } },
  { name: 'Nene',   theme: { primary: '#a8e6a8', secondary: '#70b270', accent: '#d2f3d2', initial: 'N' } },
  { name: 'Rui',    theme: { primary: '#9c7fff', secondary: '#6845d6', accent: '#c7b3ff', initial: 'R' } },
];

@Component({
  selector: 'app-cpu-customize',
  standalone: true,
  imports: [CommonModule, FormsModule, AvatarComponent, ImageCropperDialogComponent],
  template: `
    <div class="backdrop" (click)="onBackdropClick($event)">
      <div class="panel">
        <header>
          <div class="title">Customize players</div>
          <button class="close" (click)="close.emit()" aria-label="Close">×</button>
        </header>
        <p class="sub">
          Change the names and avatars for the whole table. Slots 1–3 are used in Pusoy Dos and Classic Ascend; slots 1–16 are used in 17-player Ascend Survival.
        </p>

        <!-- PLAYER SLOT: featured at the top -->
        <div class="player-section" *ngIf="playerSlot()">
          <div class="player-card">
            <app-avatar
              [theme]="playerSlot()!.theme"
              [avatarUrl]="playerSlot()!.pendingPreview ?? playerSlot()!.avatarUrl"
              size="lg"
            />
            <div class="player-info">
              <div class="player-label">You</div>
              <div class="player-name">{{ playerSlot()!.nameDraft || playerSlot()!.defaultName }}</div>
              <div class="player-sub">your username</div>
            </div>
            <div class="player-controls">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                (change)="onFileChange($event, 'player')"
                id="file-player"
                hidden
              />
              <label for="file-player" class="file-btn">
                <span *ngIf="!playerSlot()!.pendingCropped">Choose avatar</span>
                <span *ngIf="playerSlot()!.pendingCropped">New avatar ready</span>
              </label>
              <button class="remove-btn"
                *ngIf="playerSlot()!.avatarUrl || playerSlot()!.pendingCropped"
                (click)="clearAvatar('player')">Remove</button>
              <button class="save-btn"
                [disabled]="playerSlot()!.saving || !isDirty(playerSlot()!)"
                (click)="save('player')">
                <span *ngIf="!playerSlot()!.saving">Save</span>
                <span *ngIf="playerSlot()!.saving">Saving…</span>
              </button>
            </div>
          </div>
          <div class="player-error" *ngIf="playerSlot()!.error">{{ playerSlot()!.error }}</div>
        </div>

        <!-- CPU SECTION -->
        <div class="cpu-section">
          <div class="section-head">
            <span class="section-title">CPU opponents</span>
            <span class="section-count">16 slots</span>
          </div>
          <div class="cpu-grid">
            <div *ngFor="let s of cpuSlots(); trackBy: trackSlot"
              class="cpu-card"
              [class.dirty]="isDirty(s)"
              [class.saving]="s.saving"
            >
              <div class="cpu-head">
                <app-avatar
                  [theme]="s.theme"
                  [avatarUrl]="s.pendingPreview ?? s.avatarUrl"
                  size="md"
                />
                <div class="cpu-slot-tag">#{{ s.key }}</div>
              </div>
              <input
                type="text"
                class="cpu-name-input"
                [(ngModel)]="s.nameDraft"
                maxlength="20"
                [placeholder]="s.defaultName"
              />
              <div class="cpu-actions">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  (change)="onFileChange($event, s.key)"
                  [id]="'file-' + s.key"
                  hidden
                />
                <label [attr.for]="'file-' + s.key" class="cpu-file-btn" title="Upload avatar">
                  📷
                </label>
                <button class="cpu-remove-btn"
                  *ngIf="s.avatarUrl || s.pendingCropped"
                  (click)="clearAvatar(s.key)"
                  title="Remove avatar">
                  ×
                </button>
                <button class="cpu-save-btn"
                  [disabled]="s.saving || !isDirty(s)"
                  (click)="save(s.key)"
                  [title]="isDirty(s) ? 'Save changes' : 'No changes'">
                  <span *ngIf="!s.saving">✓</span>
                  <span *ngIf="s.saving">…</span>
                </button>
              </div>
              <div class="cpu-error" *ngIf="s.error">{{ s.error }}</div>
            </div>
          </div>
        </div>

        <div class="actions">
          <button class="btn primary" (click)="close.emit()">Done</button>
        </div>
      </div>
    </div>

    <app-image-cropper-dialog
      *ngIf="cropperFile()"
      [file]="cropperFile()"
      (save)="onCropSave($event)"
      (cancel)="onCropCancel()"
    />
  `,
  styles: [`
    .backdrop {
      position: fixed; inset: 0;
      background: rgba(0,0,0,0.7);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center;
      z-index: 70; padding: 16px;
    }
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.95) 0%, rgba(8, 43, 30, 0.95) 100%);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 20px;
      padding: 22px 26px;
      max-width: 1180px;
      width: 100%;
      max-height: 94vh;
      overflow-y: auto;
      box-shadow: 0 24px 70px rgba(0,0,0,0.6);
    }
    header { display: flex; justify-content: space-between; align-items: center; }
    .title { font-family: 'Georgia', serif; font-size: 24px; color: var(--gold); letter-spacing: 2px; }
    .close {
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      border: none;
      width: 32px; height: 32px;
      border-radius: 50%;
      font-size: 20px;
      cursor: pointer;
    }
    .sub { color: var(--muted); font-size: 12px; margin: 4px 0 18px 0; line-height: 1.5; }

    /* ---- Player section ---- */
    .player-section { margin-bottom: 20px; }
    .player-card {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 18px;
      padding: 14px 20px;
      background: rgba(255,209,102,0.08);
      border: 1px solid rgba(255,209,102,0.35);
      border-radius: 14px;
    }
    .player-label {
      font-size: 10px;
      letter-spacing: 2px;
      color: var(--gold);
      text-transform: uppercase;
      font-weight: 700;
    }
    .player-name {
      font-weight: 800;
      font-size: 20px;
      color: var(--paper);
      font-family: 'Georgia', serif;
    }
    .player-sub {
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
    }
    .player-controls {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .player-error {
      margin-top: 6px;
      font-size: 11px;
      color: #ff8080;
      background: rgba(201,52,52,0.15);
      padding: 4px 10px;
      border-radius: 6px;
    }
    .file-btn {
      padding: 7px 12px;
      background: rgba(255,255,255,0.08);
      border: 1px dashed rgba(255,255,255,0.18);
      color: var(--paper);
      border-radius: 10px;
      font-size: 12px;
      cursor: pointer;
    }
    .file-btn:hover { background: rgba(255,255,255,0.14); }
    .remove-btn {
      background: rgba(201,52,52,0.15);
      color: #ff8080;
      border: 1px solid rgba(201,52,52,0.25);
      padding: 7px 10px;
      border-radius: 10px;
      font-size: 11px;
      cursor: pointer;
    }
    .save-btn {
      padding: 7px 18px;
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
      border: none;
      border-radius: 10px;
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      cursor: pointer;
    }
    .save-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* ---- CPU section ---- */
    .cpu-section { margin-bottom: 18px; }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }
    .section-title {
      font-size: 11px;
      letter-spacing: 2.5px;
      color: var(--gold);
      font-weight: 700;
      text-transform: uppercase;
    }
    .section-count {
      font-size: 11px;
      color: var(--muted);
    }

    .cpu-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .cpu-card {
      background: rgba(0,0,0,0.25);
      border: 1px solid rgba(255,255,255,0.06);
      border-radius: 12px;
      padding: 10px 10px 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: border-color 0.2s;
    }
    .cpu-card.dirty { border-color: rgba(255,209,102,0.4); background: rgba(255,209,102,0.05); }
    .cpu-card.saving { opacity: 0.7; }

    .cpu-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .cpu-slot-tag {
      font-family: 'Georgia', serif;
      font-size: 11px;
      color: var(--muted);
      background: rgba(0,0,0,0.3);
      padding: 2px 7px;
      border-radius: 6px;
    }

    .cpu-name-input {
      background: rgba(0,0,0,0.3);
      border: 1px solid rgba(255,255,255,0.1);
      color: var(--paper);
      padding: 6px 8px;
      border-radius: 8px;
      font-size: 12px;
      font-family: inherit;
      width: 100%;
    }
    .cpu-name-input:focus {
      outline: none;
      border-color: var(--accent);
    }

    .cpu-actions {
      display: flex;
      gap: 4px;
      justify-content: flex-end;
    }
    .cpu-file-btn, .cpu-remove-btn, .cpu-save-btn {
      padding: 4px 8px;
      border-radius: 6px;
      border: none;
      font-size: 13px;
      cursor: pointer;
      min-width: 28px;
      text-align: center;
      line-height: 1;
    }
    .cpu-file-btn {
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      border: 1px dashed rgba(255,255,255,0.15);
    }
    .cpu-file-btn:hover { background: rgba(255,255,255,0.15); }
    .cpu-remove-btn {
      background: rgba(201,52,52,0.15);
      color: #ff8080;
      border: 1px solid rgba(201,52,52,0.25);
      font-size: 14px;
      font-weight: 700;
    }
    .cpu-save-btn {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
      font-weight: 700;
      font-size: 12px;
    }
    .cpu-save-btn:disabled {
      background: rgba(255,255,255,0.08);
      color: var(--muted);
      cursor: not-allowed;
    }
    .cpu-error {
      font-size: 10px;
      color: #ff8080;
      background: rgba(201,52,52,0.15);
      padding: 3px 6px;
      border-radius: 4px;
    }

    .actions {
      display: flex;
      justify-content: center;
      margin-top: 18px;
    }
    .btn {
      padding: 10px 28px;
      border: none;
      border-radius: 10px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      font-size: 13px;
      cursor: pointer;
    }
    .btn.primary {
      background: rgba(255,255,255,0.1);
      color: var(--paper);
    }
    .btn.primary:hover { background: rgba(255,255,255,0.18); }

    @media (max-width: 920px) {
      .cpu-grid { grid-template-columns: repeat(3, 1fr); }
    }
    @media (max-width: 660px) {
      .cpu-grid { grid-template-columns: repeat(2, 1fr); }
      .player-card { grid-template-columns: auto 1fr; }
      .player-controls { grid-column: 1 / span 2; justify-content: flex-start; }
    }
    @media (max-width: 420px) {
      .cpu-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class CpuCustomizeComponent implements OnInit {
  @Output() close = new EventEmitter<void>();

  private svc = inject(ProfileService);
  private auth = inject(AuthService);

  readonly playerTheme: PlayerTheme = {
    primary: '#ffd166', secondary: '#d4a017', accent: '#ffe39f', initial: 'U',
  };

  slots = signal<SlotView[]>([]);
  cropperFile = signal<File | null>(null);
  private cropperTargetKey: 'player' | number | null = null;

  ngOnInit(): void {
    const user = this.auth.user();
    const playerSlot: SlotView = {
      key: 'player',
      title: 'You',
      defaultName: user?.username ?? 'You',
      theme: { ...this.playerTheme, initial: (user?.username ?? 'U').charAt(0).toUpperCase() },
      name: user?.username ?? null,
      avatarUrl: user?.avatarUrl ?? null,
      nameDraft: user?.username ?? '',
      pendingCropped: null, pendingPreview: null,
      saving: false, error: null, canRename: false,
    };

    this.svc.getCpus().subscribe({
      next: r => {
        const cpuSlots = r.cpus.map(c => this.cpuToView(c));
        this.slots.set([playerSlot, ...cpuSlots]);
      },
      error: () => {
        const defaults = CPU_DEFAULTS.map((_, i) =>
          this.cpuToView({ slot: i + 1, name: null, avatarUrl: null })
        );
        this.slots.set([playerSlot, ...defaults]);
      },
    });
  }

  private cpuToView(c: CpuProfile): SlotView {
    const idx = c.slot - 1;
    const def = CPU_DEFAULTS[idx] ?? { name: `CPU ${c.slot}`, theme: this.playerTheme };
    return {
      key: c.slot,
      title: `CPU ${c.slot}`,
      defaultName: def.name,
      theme: def.theme,
      name: c.name,
      avatarUrl: c.avatarUrl,
      nameDraft: c.name ?? def.name,
      pendingCropped: null,
      pendingPreview: null,
      saving: false,
      error: null,
      canRename: true,
    };
  }

  playerSlot(): SlotView | undefined {
    return this.slots().find(s => s.key === 'player');
  }

  cpuSlots(): SlotView[] {
    return this.slots().filter(s => s.key !== 'player');
  }

  onFileChange(ev: Event, key: 'player' | number): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      this.updateByKey(key, { error: 'Image too large (max 10MB).' });
      return;
    }
    this.updateByKey(key, { error: null });
    this.cropperTargetKey = key;
    this.cropperFile.set(file);
  }

  onCropSave(blob: Blob): void {
    if (this.cropperTargetKey === null) return;
    const previewUrl = URL.createObjectURL(blob);
    this.updateByKey(this.cropperTargetKey, {
      pendingCropped: blob,
      pendingPreview: previewUrl,
    });
    this.cropperFile.set(null);
    this.cropperTargetKey = null;
  }
  onCropCancel(): void {
    this.cropperFile.set(null);
    this.cropperTargetKey = null;
  }

  clearAvatar(key: 'player' | number): void {
    const s = this.slots().find(x => x.key === key);
    if (!s) return;
    if (s.pendingPreview) URL.revokeObjectURL(s.pendingPreview);
    this.updateByKey(key, {
      pendingCropped: null,
      pendingPreview: null,
      ...(s.avatarUrl ? { avatarUrl: null } : {}),
    });
  }

  isDirty(s: SlotView): boolean {
    if (s.canRename && (s.nameDraft || '') !== (s.name ?? s.defaultName)) return true;
    if (s.pendingCropped) return true;
    if (s.avatarUrl === null && !s.pendingCropped && s.name !== null) return true;
    if (!s.canRename && s.avatarUrl === null && !s.pendingCropped) {
      // Player: dirty if there was an avatar initially that's now cleared
      // (approximate — the backend treats this as a no-op if nothing changed)
      return !!s.name || s.key === 'player';
    }
    return false;
  }

  save(key: 'player' | number): void {
    const s = this.slots().find(x => x.key === key);
    if (!s) return;
    this.updateByKey(key, { saving: true, error: null });

    if (s.key === 'player') {
      this.svc.updatePlayerAvatar({
        avatar: s.pendingCropped ?? undefined,
        removeAvatar: !s.pendingCropped && s.avatarUrl === null,
      }).subscribe({
        next: r => {
          this.auth.updateUser(r.user);
          this.updateByKey(key, {
            avatarUrl: r.user.avatarUrl,
            pendingCropped: null,
            pendingPreview: null,
            saving: false,
          });
        },
        error: e => this.updateByKey(key, {
          saving: false,
          error: e?.error?.error || 'Save failed.',
        }),
      });
      return;
    }

    // CPU
    const payload: { name?: string; avatar?: Blob | null; removeAvatar?: boolean } = {};
    const nameChanged = (s.nameDraft || '') !== (s.name ?? s.defaultName);
    if (nameChanged) payload.name = s.nameDraft || '';
    if (s.pendingCropped) payload.avatar = s.pendingCropped;
    else if (!s.avatarUrl && s.name !== null) payload.removeAvatar = true;

    this.svc.updateCpu(s.key as number, payload).subscribe({
      next: r => this.updateByKey(key, {
        name: r.cpu.name,
        nameDraft: r.cpu.name ?? s.defaultName,
        avatarUrl: r.cpu.avatarUrl,
        pendingCropped: null,
        pendingPreview: null,
        saving: false,
      }),
      error: e => this.updateByKey(key, {
        saving: false,
        error: e?.error?.error || 'Save failed.',
      }),
    });
  }

  private updateByKey(key: 'player' | number, patch: Partial<SlotView>): void {
    this.slots.update(list => list.map(s => s.key === key ? { ...s, ...patch } : s));
  }

  trackSlot(_: number, s: SlotView): string | number { return s.key; }

  onBackdropClick(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.close.emit();
  }
}
