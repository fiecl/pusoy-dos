import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImageCropperModule, ImageCroppedEvent, ImageTransform } from 'ngx-image-cropper';

/**
 * Circular image cropper dialog. Takes a File, lets the user zoom/rotate/pan,
 * emits a 256x256 PNG Blob when saved.
 */
@Component({
  selector: 'app-image-cropper-dialog',
  standalone: true,
  imports: [CommonModule, ImageCropperModule],
  template: `
    <div class="backdrop">
      <div class="panel">
        <div class="head">
          <div class="title">Crop image</div>
          <button class="close" (click)="cancel.emit()" aria-label="Close">×</button>
        </div>

        <div class="cropper-wrap" *ngIf="file">
          <image-cropper
            [imageFile]="file"
            [maintainAspectRatio]="true"
            [aspectRatio]="1"
            [roundCropper]="true"
            [resizeToWidth]="256"
            [resizeToHeight]="256"
            [transform]="transform()"
            [canvasRotation]="rotation()"
            format="png"
            output="blob"
            (imageCropped)="onCropped($event)"
            (loadImageFailed)="onLoadFailed()"
          ></image-cropper>
        </div>

        <div class="controls">
          <button class="btn secondary" (click)="zoomOut()" title="Zoom out">−</button>
          <button class="btn secondary" (click)="zoomIn()" title="Zoom in">+</button>
          <button class="btn secondary" (click)="rotateLeft()" title="Rotate left">↺</button>
          <button class="btn secondary" (click)="rotateRight()" title="Rotate right">↻</button>
          <button class="btn secondary" (click)="flipH()" title="Flip horizontally">⇆</button>
          <button class="btn secondary" (click)="reset()" title="Reset">Reset</button>
        </div>

        <div class="hint">
          Drag the frame to move. Pinch/scroll on the image to zoom. The output is a 256×256 PNG.
        </div>

        <div *ngIf="error()" class="error">{{ error() }}</div>

        <div class="actions">
          <button class="btn ghost" (click)="cancel.emit()">Cancel</button>
          <button class="btn primary" [disabled]="!lastBlob" (click)="emitSave()">
            Save
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .backdrop {
      position: fixed; inset: 0;
      background: rgba(0,0,0,0.75);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      display: flex; align-items: center; justify-content: center;
      z-index: 90; padding: 16px;
    }
    .panel {
      background: linear-gradient(135deg, rgba(14, 83, 57, 0.97) 0%, rgba(8, 43, 30, 0.97) 100%);
      border: 1px solid rgba(255, 209, 102, 0.3);
      border-radius: 20px;
      padding: 20px 24px;
      max-width: 540px;
      width: 100%;
      box-shadow: 0 28px 70px rgba(0,0,0,0.7);
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
    }
    .title {
      font-family: 'Georgia', serif;
      font-size: 20px;
      color: var(--gold);
      letter-spacing: 2px;
    }
    .close {
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      border: none;
      width: 28px; height: 28px;
      border-radius: 50%;
      font-size: 18px;
      cursor: pointer;
      line-height: 1;
    }

    .cropper-wrap {
      background: rgba(0,0,0,0.4);
      border-radius: 12px;
      padding: 8px;
      max-height: 55vh;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .cropper-wrap ::ng-deep image-cropper {
      max-height: 55vh;
    }
    .cropper-wrap ::ng-deep image-cropper img {
      max-height: 55vh;
    }
    .cropper-wrap ::ng-deep .ngx-ic-source-image {
      max-height: 55vh !important;
    }

    .controls {
      display: flex;
      gap: 6px;
      justify-content: center;
      margin: 14px 0 10px 0;
      flex-wrap: wrap;
    }

    .btn {
      padding: 7px 14px;
      border-radius: 10px;
      border: none;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 1px;
      cursor: pointer;
      transition: transform 0.1s;
    }
    .btn:not(:disabled):hover { transform: translateY(-1px); }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn.secondary {
      background: rgba(255,255,255,0.08);
      color: var(--paper);
      border: 1px solid rgba(255,255,255,0.12);
      min-width: 38px;
    }
    .btn.secondary:hover { background: rgba(255,255,255,0.14); }
    .btn.ghost {
      background: transparent;
      color: var(--muted);
      padding: 10px 20px;
    }
    .btn.ghost:hover { color: var(--paper); }
    .btn.primary {
      background: linear-gradient(135deg, var(--accent), var(--gold-deep));
      color: var(--ink);
      padding: 10px 28px;
      font-size: 14px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
    .btn.primary:hover:not(:disabled) {
      box-shadow: 0 8px 18px rgba(255, 209, 102, 0.4);
    }

    .hint {
      font-size: 11px;
      color: var(--muted);
      font-style: italic;
      text-align: center;
      margin-bottom: 12px;
    }
    .error {
      background: rgba(201, 52, 52, 0.15);
      border: 1px solid rgba(201, 52, 52, 0.4);
      color: #ff8080;
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 12px;
      margin-bottom: 10px;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 8px;
    }
  `],
})
export class ImageCropperDialogComponent {
  @Input() file: File | null = null;
  @Output() save = new EventEmitter<Blob>();
  @Output() cancel = new EventEmitter<void>();

  lastBlob: Blob | null = null;
  transform = signal<ImageTransform>({ scale: 1, flipH: false, flipV: false });
  rotation = signal(0);
  error = signal<string | null>(null);

  onCropped(ev: ImageCroppedEvent): void {
    if (ev.blob) this.lastBlob = ev.blob;
  }

  onLoadFailed(): void {
    this.error.set('Could not load the image. Please try a different file.');
  }

  zoomIn(): void {
    this.transform.update(t => ({ ...t, scale: Math.min((t.scale ?? 1) + 0.1, 3) }));
  }
  zoomOut(): void {
    this.transform.update(t => ({ ...t, scale: Math.max((t.scale ?? 1) - 0.1, 0.3) }));
  }
  rotateLeft(): void { this.rotation.update(r => (r - 90 + 360) % 360); }
  rotateRight(): void { this.rotation.update(r => (r + 90) % 360); }
  flipH(): void {
    this.transform.update(t => ({ ...t, flipH: !t.flipH }));
  }
  reset(): void {
    this.transform.set({ scale: 1, flipH: false, flipV: false });
    this.rotation.set(0);
  }

  emitSave(): void {
    if (!this.lastBlob) return;
    this.save.emit(this.lastBlob);
  }
}
