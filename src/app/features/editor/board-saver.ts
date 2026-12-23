import { DestroyRef, Injectable, Injector, effect, inject, signal, untracked } from '@angular/core';

import { Board } from '../../core/models/board';
import { BoardRepository } from '../../core/services/board-repository';
import { Toaster } from '../../core/services/toaster';
import { BoardCanvas } from './board-canvas';
import { EditorStore } from './editor-store';

export type SaveStatus = 'saved' | 'saving' | 'failed';

/** Pause after the last change before the thumbnail is made and "Saved" shows. */
const QUIET_MS = 500;

export const SAVE_FAILED =
  "Your latest changes couldn't be saved. Your browser may be out of storage. Keep this tab open and try again.";

/**
 * Saves the open board after every change. The board itself is saved at once, so a refresh loses
 * nothing. Provided by EditorPage.
 */
@Injectable()
export class BoardSaver {
  private readonly store = inject(EditorStore);
  private readonly canvas = inject(BoardCanvas);
  private readonly repository = inject(BoardRepository);
  private readonly toaster = inject(Toaster);
  private readonly injector = inject(Injector);

  private readonly statusState = signal<SaveStatus>('saved');
  readonly status = this.statusState.asReadonly();

  private latest: Board | null = null;
  private written: Board | null = null;
  /** The board on the thumbnail. */
  private pictured: Board | null = null;
  /** Saves run one after another, so an older board never replaces a newer one. */
  private queue: Promise<void> = Promise.resolve();
  private quiet: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.quiet));
  }

  /** Call once the saved board is open. */
  start(): void {
    this.latest = this.written = this.store.board();
    effect(
      () => {
        this.store.board();
        untracked(() => this.noticeChange());
      },
      { injector: this.injector },
    );
    // Also right after opening, for boards without a thumbnail or with an outdated one.
    effect(
      () => {
        if (this.canvas.ready()) {
          this.settleSoon();
        }
      },
      { injector: this.injector },
    );
  }

  hasUnsaved(): boolean {
    return this.written !== this.store.board();
  }

  retry(): void {
    this.statusState.set('saving');
    this.enqueue();
    this.settleSoon();
  }

  /** Saves everything now. False when that fails. */
  async flush(): Promise<boolean> {
    this.noticeChange();
    clearTimeout(this.quiet);
    this.enqueue();
    await this.settle();
    return !this.hasUnsaved();
  }

  private noticeChange(): void {
    const board = this.store.board();
    if (board !== this.latest) {
      this.latest = board;
      this.statusState.set('saving');
      this.enqueue();
      this.settleSoon();
    }
  }

  private enqueue(): void {
    this.queue = this.queue.then(() => this.write());
  }

  /** Skips straight to the latest board when several changes are waiting. */
  private async write(): Promise<void> {
    const board = this.latest;
    if (!board || board === this.written) {
      return;
    }
    try {
      await this.repository.save({ ...board, updatedAt: new Date().toISOString() });
      this.written = board;
    } catch {
      // Handled in settle, once for all changes made in a row.
    }
  }

  private settleSoon(): void {
    clearTimeout(this.quiet);
    this.quiet = setTimeout(() => void this.settle(), QUIET_MS);
  }

  private async settle(): Promise<void> {
    const board = this.latest;
    await this.queue;
    if (board !== this.latest) {
      return;
    }
    if (board !== this.written) {
      if (this.statusState() !== 'failed') {
        this.statusState.set('failed');
        this.toaster.show(SAVE_FAILED, 'error');
      }
      return;
    }
    await this.saveThumbnail(board);
    if (board === this.latest) {
      this.statusState.set('saved');
    }
  }

  private async saveThumbnail(board: Board | null): Promise<void> {
    if (!board || board === this.pictured || !this.canvas.ready()) {
      return;
    }
    try {
      const thumbnail = await this.canvas.thumbnail();
      if (thumbnail) {
        await this.repository.saveThumbnail(board.id, thumbnail);
        this.pictured = board;
      }
    } catch {
      // The board is safe, and the next change or visit makes a new thumbnail.
    }
  }
}
