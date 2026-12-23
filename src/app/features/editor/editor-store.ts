import { Injectable, computed, signal } from '@angular/core';

import { Background, Board } from '../../core/models/board';
import { SAMPLE_BOARD } from './sample-board';
import { Size, View, ZOOM_STEP, fitView, panView, resizeView, zoomView } from './viewport';

/** Owns the open board and how it is being viewed. Provided by EditorPage, one per visit. */
@Injectable()
export class EditorStore {
  private readonly boardState = signal<Board>(SAMPLE_BOARD);
  private readonly viewportState = signal<Size>({ width: 0, height: 0 });
  /** null means "fit the window", which stays fitted as the window changes. */
  private readonly customView = signal<View | null>(null);

  readonly board = this.boardState.asReadonly();
  readonly viewport = this.viewportState.asReadonly();
  readonly view = computed(() => this.customView() ?? fitView(this.board(), this.viewport()));
  readonly zoomPercent = computed(() => Math.round(this.view().scale * 100));

  setBackground(background: Background): void {
    this.boardState.update((board) => ({ ...board, background }));
  }

  setViewport(size: Size): void {
    const from = this.viewport();
    this.viewportState.set(size);
    this.customView.update((view) => view && resizeView(view, from, size, this.board()));
  }

  zoomIn(): void {
    this.zoomBy(ZOOM_STEP);
  }

  zoomOut(): void {
    this.zoomBy(1 / ZOOM_STEP);
  }

  fit(): void {
    this.customView.set(null);
  }

  panBy(dx: number, dy: number): void {
    this.customView.set(panView(this.view(), dx, dy, this.board(), this.viewport()));
  }

  private zoomBy(factor: number): void {
    this.customView.set(zoomView(this.view(), factor, this.board(), this.viewport()));
  }
}
