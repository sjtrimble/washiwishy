import { Injectable, computed, signal } from '@angular/core';

import { Background, Board, BoardItem, ImageItem, TapeItem } from '../../core/models/board';
import { newBoard } from '../../core/services/new-board';
import { newId } from '../../core/services/new-id';
import { CropShape, cropBetween } from './crop';
import {
  Cutter,
  canHaveBorder,
  isCut,
  restoreOriginals,
  withPaperBorder,
  withoutScraps,
} from './cut-pictures';
import { Gesture, History, record, redo, startHistory, undo } from './history';
import {
  Placement,
  copiesAt,
  copiesOf,
  duplicatesOf,
  keepCenterOnBoard,
  moveItems,
  placeItems,
} from './items';
import { CutProblem, cutWithLasso } from './lasso';
import { LayerMove, canReorder, reorder } from './layers';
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
  /** Every board change goes through here. Selection and view are kept outside it. */
  private readonly history = signal<History<Board>>(startHistory(newBoard('', 'landscape')));
  private readonly viewportState = signal<Size>({ width: 0, height: 0 });
  /** null means "fit the window", which stays fitted as the window changes. */
  private readonly customView = signal<View | null>(null);

  private readonly selectedIds = signal<readonly string[]>([]);
  private readonly tapeInHand = signal<string | null>(null);
  private readonly cutterInHand = signal<Cutter | null>(null);
  /** Stays as it is after a crop, for the next one. */
  private readonly shapeToCrop = signal<CropShape>('rectangle');
  /** The two parts of the latest cut, until something else is selected. */
  private readonly lastCut = signal<{ cutoutId: string; scrapId: string } | null>(null);
  /** What was copied, where the next paste starts from. */
  private copied: readonly BoardItem[] = [];
  private readonly placeholderState = signal<readonly Placeholder[]>([]);

  readonly board = computed(() => this.history().present);
  readonly canUndo = computed(() => this.history().past.length > 0);
  readonly canRedo = computed(() => this.history().future.length > 0);
  readonly viewport = this.viewportState.asReadonly();
  readonly view = computed(() => this.customView() ?? fitView(this.board(), this.viewport()));
  readonly zoomPercent = computed(() => Math.round(this.view().scale * 100));
  readonly visibleArea = computed(() => visibleBoard(this.view(), this.board(), this.viewport()));
  /** Ids of the selected items. Not part of the board. */
  readonly selection = this.selectedIds.asReadonly();
  /** Design id of the tape that the next drag lays down. null means none. Not part of the board. */
  readonly tape = this.tapeInHand.asReadonly();
  /** The one selected picture, or null. Only this can be cut. */
  readonly cuttable = computed<ImageItem | null>(() => {
    const [id, ...others] = this.selection();
    const item = this.board().items.find((candidate) => candidate.id === id);
    return item?.kind === 'image' && others.length === 0 ? item : null;
  });
  /** The tool in use for cutting. null means none. */
  readonly cutter = computed(() => (this.cuttable() ? this.cutterInHand() : null));
  readonly cropShape = this.shapeToCrop.asReadonly();
  /** The picture being cut. null means no cutting tool is in use. */
  readonly cutTarget = computed(() => (this.cutter() ? this.cuttable() : null));
  /** The scrap that can be deleted or cut further, right after a cut. */
  readonly freshScrapId = computed(() => {
    const scrapId = this.lastCut()?.scrapId;
    const exists = this.board().items.some(({ id }) => id === scrapId);
    return scrapId !== undefined && exists && this.cutTarget() === null ? scrapId : null;
  });
  readonly scrapCount = computed(
    () => this.board().items.filter((item) => item.kind === 'image' && item.isScrap).length,
  );
  private readonly selectedItems = computed(() =>
    this.board().items.filter(({ id }) => this.selection().includes(id)),
  );
  /** Whether anything selected was cut or cropped. */
  readonly canRestore = computed(() => this.selectedItems().some(isCut));
  /** Whether all selected cutouts have a paper border. null means there are no cutouts. */
  readonly paperBorder = computed(() => {
    const cutouts = this.selectedItems().filter(canHaveBorder);
    return cutouts.length > 0 ? cutouts.every((cutout) => cutout.paperBorder) : null;
  });
  readonly placeholders = this.placeholderState.asReadonly();

  /** Replaces the empty board that the editor starts with. */
  open(board: Board): void {
    this.history.set(startHistory(board));
  }

  /** Pass the same gesture for every color of one visit to the color picker. */
  setBackground(background: Background, gesture?: Gesture): void {
    const board = this.board();
    if (!sameBackground(board.background, background)) {
      this.history.update((history) => record(history, { ...board, background }, gesture));
    }
  }

  undo(): void {
    this.travel(undo);
  }

  redo(): void {
    this.travel(redo);
  }

  /** Puts the cutting tool away too, because it belongs to the picture that was selected. */
  select(ids: readonly string[]): void {
    this.selectedIds.set(ids);
    this.cutterInHand.set(null);
    const cut = this.lastCut();
    if (cut && !ids.some((id) => id === cut.cutoutId || id === cut.scrapId)) {
      this.lastCut.set(null);
    }
  }

  selectAll(): void {
    this.pickTape(null);
    this.select(this.board().items.map(({ id }) => id));
  }

  /** Puts every tool away, so the pointer selects again. */
  putToolsAway(): void {
    this.pickCutter(null);
    this.pickTape(null);
  }

  /** Picks up a cutting tool, or puts it away with null. Needs exactly one selected picture. */
  pickCutter(cutter: Cutter | null): void {
    this.cutterInHand.set(this.cuttable() ? cutter : null);
  }

  /** Splits the picture, selects the cutout and puts the lasso away. Says why if it cannot. */
  cutAlong(line: readonly Point[]): CutProblem | null {
    const target = this.cutTarget();
    if (!target) {
      return null;
    }
    const cut = cutWithLasso(target, line, this.view().scale, newId());
    if (cut.problem) {
      return cut.problem;
    }
    const { cutout, scrap } = cut;
    this.changeItems((items) =>
      items.flatMap((item) => (item === target ? [scrap, cutout] : [item])),
    );
    this.select([cutout.id]);
    this.lastCut.set({ cutoutId: cutout.id, scrapId: scrap.id });
    return null;
  }

  pickCropShape(shape: CropShape): void {
    this.shapeToCrop.set(shape);
  }

  /** Trims the picture to the picked shape and puts the tool away. Says why if it cannot. */
  cropBetween(from: Point, to: Point): CutProblem | null {
    const target = this.cutTarget();
    if (!target) {
      return null;
    }
    const { cropped, problem } = cropBetween(target, from, to, this.cropShape(), this.view().scale);
    if (problem) {
      return problem;
    }
    this.changeItems((items, board) =>
      items.map((item) => (item === target ? keepCenterOnBoard(cropped, board) : item)),
    );
    this.select([target.id]);
    return null;
  }

  /** Makes the selected cut pictures whole again, where they are. */
  restoreSelected(): void {
    this.changeItems((items, board) => restoreOriginals(items, this.selection(), board));
  }

  /** Gives every selected cutout a paper border, or takes it away when all have one. */
  togglePaperBorder(): void {
    const on = !this.paperBorder();
    this.changeItems((items) => withPaperBorder(items, this.selection(), on));
  }

  clearScraps(): void {
    this.changeItems(withoutScraps);
    const ids = new Set(this.board().items.map(({ id }) => id));
    this.select(this.selection().filter((id) => ids.has(id)));
  }

  deleteFreshScrap(): void {
    const scrapId = this.freshScrapId();
    if (scrapId !== null) {
      this.changeItems((items) => items.filter(({ id }) => id !== scrapId));
      this.select(this.selection().filter((id) => id !== scrapId));
    }
  }

  cutFreshScrap(): void {
    const scrapId = this.freshScrapId();
    if (scrapId !== null) {
      this.select([scrapId]);
      this.pickCutter('lasso');
    }
  }

  /** Clears the selection too, so keys cannot change items while tape is being laid. */
  pickTape(tapeId: string | null): void {
    this.tapeInHand.set(tapeId);
    if (tapeId !== null) {
      this.select([]);
    }
  }

  /** Lays the strip on top, selects it and puts the tape away. */
  addTape(strip: TapeItem): void {
    this.pickTape(null);
    this.addItems([strip]);
  }

  showPlaceholders(placeholders: readonly Placeholder[]): void {
    this.placeholderState.update((current) => [...current, ...placeholders]);
  }

  /** Puts the finished pictures on top, as one board change. */
  replacePlaceholders(placeholders: readonly Placeholder[], items: readonly BoardItem[]): void {
    this.placeholderState.update((current) =>
      current.filter((placeholder) => !placeholders.includes(placeholder)),
    );
    this.addItems(items);
  }

  /** Pass the same gesture for every move while a key is held. */
  moveSelected(dx: number, dy: number, gesture?: Gesture): void {
    this.moveItems(this.selection(), dx, dy, gesture);
  }

  moveItems(ids: readonly string[], dx: number, dy: number, gesture?: Gesture): void {
    if (ids.length > 0) {
      this.changeItems((items, board) => moveItems(items, ids, dx, dy, board), gesture);
    }
  }

  placeItems(placements: readonly Placement[]): void {
    this.changeItems((items, board) => placeItems(items, placements, board));
  }

  /** Pass the same gesture for every step while a key is held. */
  layerSelected(move: LayerMove, gesture?: Gesture): void {
    this.changeItems((items) => reorder(items, this.selection(), move), gesture);
  }

  /** False when the selection is already as far as this move can take it. */
  canLayerSelected(move: LayerMove): boolean {
    return canReorder(this.board().items, this.selection(), move);
  }

  duplicateSelected(): void {
    const board = this.board();
    this.addItems(duplicatesOf(board.items, this.selection(), board));
  }

  /** Leaves the originals where they are and puts moved copies on top. */
  copyItemsTo(ids: readonly string[], dx: number, dy: number): void {
    const board = this.board();
    const copies = copiesOf(board.items, ids);
    this.addItems(
      moveItems(
        copies,
        copies.map(({ id }) => id),
        dx,
        dy,
        board,
      ),
    );
  }

  copySelected(): void {
    this.copied = this.selectedItems();
  }

  /**
   * Centered on the point. Without one, in the same place if that is free, such as after a cut,
   * and otherwise a step further each time.
   */
  pasteCopied(point?: Point): void {
    const [first] = this.copied;
    if (!first) {
      return;
    }
    const board = this.board();
    const ids = this.copied.map(({ id }) => id);
    const taken = board.items.some(({ x, y }) => x === first.x && y === first.y);
    const inPlace = () =>
      taken ? duplicatesOf(this.copied, ids, board) : copiesOf(this.copied, ids);
    const pasted = point ? copiesAt(this.copied, point, board.items, board) : inPlace();
    this.addItems(pasted);
    this.copied = pasted;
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

  zoomToFullSize(): void {
    this.zoomBy(1 / this.view().scale);
  }

  fit(): void {
    this.customView.set(null);
  }

  panBy(dx: number, dy: number): void {
    this.customView.set(panView(this.view(), dx, dy, this.board(), this.viewport()));
  }

  /** Selects what was added, unless tape is in hand. See pickTape. */
  private addItems(added: readonly BoardItem[]): void {
    if (added.length > 0) {
      this.changeItems((items) => [...items, ...added]);
      if (this.tape() === null) {
        this.select(added.map((item) => item.id));
      }
    }
  }

  /** Changes that leave every item as it was are not a step. */
  private changeItems(
    change: (items: readonly BoardItem[], board: Board) => BoardItem[],
    gesture?: Gesture,
  ): void {
    const board = this.board();
    const items = change(board.items, board);
    const changed =
      items.length !== board.items.length || items.some((item, i) => item !== board.items[i]);
    if (changed) {
      this.history.update((history) => record(history, { ...board, items }, gesture));
    }
  }

  private travel(step: (history: History<Board>) => History<Board>): void {
    this.history.update(step);
    // Items that are gone cannot stay selected.
    const ids = new Set(this.board().items.map((item) => item.id));
    this.selectedIds.update((selected) => selected.filter((id) => ids.has(id)));
  }

  /** Keeps a position in the viewport still, or the middle without one. */
  zoomBy(factor: number, around?: Point): void {
    this.customView.set(zoomView(this.view(), factor, this.board(), this.viewport(), around));
  }
}

function sameBackground(a: Background, b: Background): boolean {
  return a.kind === 'color'
    ? b.kind === 'color' && a.value === b.value
    : b.kind === 'pattern' && a.patternId === b.patternId;
}
