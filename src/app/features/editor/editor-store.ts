import { Injectable, computed, signal } from '@angular/core';

import { Background, Board, BoardItem } from '../../core/models/board';
import { Placement, duplicatesOf, moveItems, placeItems } from './items';
import { SAMPLE_BOARD } from './sample-board';
import {
  Point,
  Size,
  View,
  ZOOM_STEP,
  fitView,
  panView,
  resizeView,
  toBoardPoint,
  visibleBoard,
  zoomView,
} from './viewport';

/** Marks where a picture will land while its file loads. Not part of the board. */
export interface Placeholder {
  id: string;
  center: Point;
}

/** Owns the open board and how it is being viewed. Provided by EditorPage, one per visit. */
@Injectable()
export class EditorStore {
  private readonly boardState = signal<Board>(SAMPLE_BOARD);
  private readonly viewportState = signal<Size>({ width: 0, height: 0 });
  /** null means "fit the window", which stays fitted as the window changes. */
  private readonly customView = signal<View | null>(null);

  private readonly selectedIds = signal<readonly string[]>([]);
  private readonly placeholderState = signal<readonly Placeholder[]>([]);

  readonly board = this.boardState.asReadonly();
  readonly viewport = this.viewportState.asReadonly();
  readonly view = computed(() => this.customView() ?? fitView(this.board(), this.viewport()));
  readonly zoomPercent = computed(() => Math.round(this.view().scale * 100));
  readonly visibleArea = computed(() => visibleBoard(this.view(), this.board(), this.viewport()));
  /** Ids of the selected items. Not part of the board. */
  readonly selection = this.selectedIds.asReadonly();
  readonly placeholders = this.placeholderState.asReadonly();

  setBackground(background: Background): void {
    this.boardState.update((board) => ({ ...board, background }));
  }

  select(ids: readonly string[]): void {
    this.selectedIds.set(ids);
  }

  showPlaceholders(placeholders: readonly Placeholder[]): void {
    this.placeholderState.update((current) => [...current, ...placeholders]);
  }

  /** Puts the finished pictures on top and selects them, as one board change. */
  replacePlaceholders(placeholders: readonly Placeholder[], items: readonly BoardItem[]): void {
    this.placeholderState.update((current) =>
      current.filter((placeholder) => !placeholders.includes(placeholder)),
    );
    this.addItems(items);
  }

  moveSelected(dx: number, dy: number): void {
    this.moveItems(this.selection(), dx, dy);
  }

  moveItems(ids: readonly string[], dx: number, dy: number): void {
    if (ids.length > 0) {
      this.changeItems((items, board) => moveItems(items, ids, dx, dy, board));
    }
  }

  placeItems(placements: readonly Placement[]): void {
    this.changeItems((items, board) => placeItems(items, placements, board));
  }

  duplicateSelected(): void {
    const board = this.board();
    this.addItems(duplicatesOf(board.items, this.selection(), board));
  }

  removeSelected(): void {
    const ids = this.selection();
    if (ids.length > 0) {
      this.changeItems((items) => items.filter((item) => !ids.includes(item.id)));
      this.select([]);
    }
  }

  /** Middle of the part of the board that is on screen, in board units. */
  visibleCenter(): Point {
    const { x, y, width, height } = this.visibleArea();
    return toBoardPoint(this.view(), { x: x + width / 2, y: y + height / 2 });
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

  private addItems(added: readonly BoardItem[]): void {
    if (added.length > 0) {
      this.changeItems((items) => [...items, ...added]);
      this.select(added.map((item) => item.id));
    }
  }

  private changeItems(change: (items: readonly BoardItem[], board: Board) => BoardItem[]): void {
    this.boardState.update((board) => ({ ...board, items: change(board.items, board) }));
  }

  private zoomBy(factor: number): void {
    this.customView.set(zoomView(this.view(), factor, this.board(), this.viewport()));
  }
}
