import { DestroyRef, Injectable, Injector, effect, inject, signal, untracked } from '@angular/core';
import Konva from 'konva';

import { ImageItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { Toaster } from '../../core/services/toaster';
import { BACKGROUND_PATTERNS, findPattern, patternUrl, tileResolution } from './backgrounds';
import { EditorStore } from './editor-store';
import { idsTouching, rectBetween } from './items';
import { Point, toBoardPoint } from './viewport';

const PLACEHOLDER_SIDE = 200;
/** Shown on any background until a picture is ready. */
const LOADING_FILL = 'rgb(128 128 128 / 30%)';
/** Smallest side when resizing, in screen pixels, so the handles stay apart. */
const MIN_RESIZE = 16;
/** Pointer travel before a press becomes a drag, in screen pixels. */
const DRAG_DISTANCE = 3;

/**
 * The only file that may import Konva (enforced by ESLint). It draws what EditorStore says and
 * never holds board state of its own. While something is dragged, resized or rotated, Konva moves
 * it on screen, and the result goes to the store once, at the end.
 * Provided by EditorPage, so it is destroyed with the page.
 */
@Injectable()
export class BoardCanvas {
  private readonly store = inject(EditorStore);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly library = inject(AssetLibrary);
  private readonly toaster = inject(Toaster);

  private readonly tileImages = signal<ReadonlyMap<string, HTMLImageElement>>(new Map());
  private readonly tiles = new Map<string, HTMLCanvasElement>();

  /** Screen copies of the pictures on the board, by asset id. */
  private readonly pictures = signal<ReadonlyMap<string, ImageBitmap>>(new Map());
  /** Assets that are loaded or loading. */
  private readonly wantedPictures = new Set<string>();

  /** Where the right-click menu is open, in window pixels. null means closed. */
  readonly menuAt = signal<Point | null>(null);

  /** Holds the items, and hides whatever hangs over the board edge. */
  private readonly itemGroup = new Konva.Group();
  private readonly itemNodes = new Map<string, Konva.Image>();
  private readonly placeholderGroup = new Konva.Group({ listening: false });
  private readonly marquee = new Konva.Rect({
    visible: false,
    listening: false,
    strokeWidth: 1,
    strokeScaleEnabled: false,
  });
  private readonly transformer = new Konva.Transformer({
    enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    keepRatio: true,
    flipEnabled: false,
    rotationSnaps: [0, 45, 90, 135, 180, 225, 270, 315],
    rotationSnapTolerance: 3,
    boundBoxFunc: (from, to) => {
      const tooSmall = Math.min(to.width, to.height) < MIN_RESIZE;
      return tooSmall && to.width < from.width ? from : to;
    },
  });

  /** Call once, with an empty element. Everything is removed when the page is left. */
  mount(container: HTMLDivElement): void {
    const color = (token: string) =>
      getComputedStyle(container).getPropertyValue(token).trim() || 'black';
    const stage = new Konva.Stage({ container });
    const backgroundLayer = new Konva.Layer({ listening: false });
    const background = new Konva.Rect({
      shadowColor: color('--color-ink'),
      shadowOpacity: 0.25,
      shadowBlur: 24,
      shadowOffsetY: 6,
    });
    const itemLayer = new Konva.Layer();
    const accent = color('--color-accent');
    this.transformer.setAttrs({
      borderStroke: accent,
      anchorStroke: accent,
      anchorFill: color('--color-surface'),
      anchorSize: 12,
      anchorCornerRadius: 6,
    });
    this.marquee.setAttrs({ stroke: accent, fill: color('--color-marquee') });
    backgroundLayer.add(background);
    itemLayer.add(this.itemGroup, this.placeholderGroup, this.transformer, this.marquee);
    stage.add(backgroundLayer, itemLayer);
    this.loadTileImages();
    const stopListening = this.listen(stage, container);

    const draw = [
      () => {
        const { scale, x, y } = this.store.view();
        stage.size(this.store.viewport());
        stage.scale({ x: scale, y: scale });
        stage.position({ x, y });
      },
      () => this.drawBackground(background),
      () => this.drawItems(),
      () => this.loadPictures(),
      () => this.drawPlaceholders(color('--color-surface'), color('--color-line-strong')),
    ];
    const effects = draw.map((run) => effect(run, { injector: this.injector }));

    this.destroyRef.onDestroy(() => {
      effects.forEach((ref) => ref.destroy());
      stopListening();
      stage.destroy();
      this.tiles.clear();
      this.itemNodes.clear();
      this.wantedPictures.clear();
      this.pictures().forEach((picture) => picture.close());
    });
  }

  /** True while an item is being dragged, resized or rotated. */
  isItemInHand(): boolean {
    return (
      this.transformer.isTransforming() ||
      [...this.itemNodes.values()].some((node) => node.isDragging())
    );
  }

  /** Turns pointer actions into store changes. Returns a function that stops listening. */
  private listen(stage: Konva.Stage, container: HTMLDivElement): () => void {
    let pressedWasSelected = false;
    let dragged: readonly string[] = [];
    let marquee: AbortController | null = null;

    // Select on press, so the same press can go on to drag the item.
    this.itemGroup.on<'pointerdown'>('pointerdown', ({ evt, target }) => {
      if (evt.button !== 0) {
        return;
      }
      const selection = this.store.selection();
      pressedWasSelected = selection.includes(target.id());
      if (!pressedWasSelected) {
        this.store.select(evt.shiftKey ? [...selection, target.id()] : [target.id()]);
        // Konva only drags a selection together if it knows about it before the drag starts.
        this.drawItems();
      }
    });
    // Konva skips this after a drag, so pressing one of several selected items can drag them all.
    this.itemGroup.on<'pointerclick'>('pointerclick', ({ evt, target }) => {
      if (evt.button === 0 && pressedWasSelected) {
        const others = this.store.selection().filter((id) => id !== target.id());
        this.store.select(evt.shiftKey ? others : [target.id()]);
      }
    });

    this.itemGroup.on('dragstart', () => (dragged = this.store.selection()));
    // Konva reports each dragged item. The first one moves them all, which leaves no distance
    // for the others.
    this.itemGroup.on('dragend', ({ target }) => {
      const item = this.store.board().items.find(({ id }) => id === target.id());
      if (item && (target.x() !== item.x || target.y() !== item.y)) {
        this.store.moveItems(dragged, target.x() - item.x, target.y() - item.y);
        this.drawItems();
      }
    });
    this.transformer.on('transformend', () => {
      this.store.placeItems(
        this.transformer.nodes().map((node) => ({
          id: node.id(),
          x: node.x(),
          y: node.y(),
          // The ratio is locked, so one scale applies to both sides.
          width: node.width() * node.scaleX(),
          height: node.height() * node.scaleX(),
          rotation: node.rotation(),
        })),
      );
      this.drawItems();
    });

    this.itemGroup.on('mouseenter', () => (container.style.cursor = 'move'));
    this.itemGroup.on('mouseleave', () => (container.style.cursor = ''));

    stage.on<'pointerdown'>('pointerdown', ({ evt, target }) => {
      if (target !== stage || evt.button !== 0) {
        return;
      }
      if (!evt.shiftKey) {
        this.store.select([]);
      }
      // A finger dragging empty space scrolls the page instead.
      if (evt.pointerType !== 'touch') {
        marquee?.abort();
        marquee = this.startMarquee(evt, container);
      }
    });

    stage.on<'contextmenu'>('contextmenu', ({ evt, target }) => {
      // Ctrl+click on a Mac and a long press on a touch screen also started a press. Without this
      // it would go on to draw a marquee, drag the item or change the selection.
      marquee?.abort();
      pressedWasSelected = false;
      if (target === stage) {
        return;
      }
      evt.preventDefault();
      if (this.isItemInHand()) {
        return;
      }
      target.stopDrag();
      // Anything else that can be hit is a handle, which belongs to the current selection.
      if (this.itemNodes.has(target.id()) && !this.store.selection().includes(target.id())) {
        this.store.select([target.id()]);
      }
      this.menuAt.set({ x: evt.clientX, y: evt.clientY });
    });

    return () => marquee?.abort();
  }

  /** Selects what the rectangle touches, on top of what was already selected. */
  private startMarquee(down: PointerEvent, container: HTMLElement): AbortController {
    const pointAt = ({ clientX, clientY }: PointerEvent): Point => {
      const { left, top } = container.getBoundingClientRect();
      return toBoardPoint(this.store.view(), { x: clientX - left, y: clientY - top });
    };
    const start = pointAt(down);
    const before = this.store.selection();
    const gesture = new AbortController();
    const { signal } = gesture;

    const move = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) {
        const rect = rectBetween(start, pointAt(event));
        const board = this.store.board();
        this.marquee.setAttrs({ ...rect, visible: true });
        this.store.select([...new Set([...before, ...idsTouching(board.items, rect, board)])]);
      }
    };
    const end = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) {
        gesture.abort();
      }
    };
    // On the window, so the gesture goes on outside the board area.
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
    signal.addEventListener('abort', () => this.marquee.visible(false));
    return gesture;
  }

  private drawItems(): void {
    const { items, width, height } = this.store.board();
    const selection = this.store.selection();
    const pictures = this.pictures();
    this.itemGroup.clip({ x: 0, y: 0, width, height });

    const ids = new Set(items.map((item) => item.id));
    for (const [id, node] of this.itemNodes) {
      if (!ids.has(id)) {
        node.destroy();
        this.itemNodes.delete(id);
      }
    }
    for (const item of items) {
      // Tape arrives in PLAN.md Step 6.
      if (item.kind === 'image') {
        this.drawImage(item, pictures.get(item.assetId));
      }
    }

    const selected = selection.flatMap((id) => this.itemNodes.get(id) ?? []);
    const attached = this.transformer.nodes();
    if (
      selected.length !== attached.length ||
      selected.some((node, index) => node !== attached[index])
    ) {
      this.transformer.nodes(selected);
    }
  }

  private drawImage(item: ImageItem, image: ImageBitmap | undefined): void {
    let node = this.itemNodes.get(item.id);
    if (!node) {
      node = new Konva.Image({
        id: item.id,
        image: undefined,
        draggable: true,
        dragDistance: DRAG_DISTANCE,
      });
      this.itemNodes.set(item.id, node);
      this.itemGroup.add(node);
    }
    // Clears the fill once the picture is there. Turning fillEnabled off instead would also make
    // the item ignore the pointer.
    node.setAttrs({ image, fill: image ? undefined : LOADING_FILL });
    node.moveToTop();

    const inHand =
      node.isDragging() ||
      (this.transformer.isTransforming() && this.transformer.nodes().includes(node));
    if (!inHand) {
      const { x, y, width, height, rotation } = item;
      node.setAttrs({ image, x, y, width, height, rotation, scaleX: 1, scaleY: 1 });
    }
  }

  private drawPlaceholders(fill: string, stroke: string): void {
    this.placeholderGroup.destroyChildren();
    for (const { center } of this.store.placeholders()) {
      this.placeholderGroup.add(
        new Konva.Rect({
          x: center.x - PLACEHOLDER_SIDE / 2,
          y: center.y - PLACEHOLDER_SIDE / 2,
          width: PLACEHOLDER_SIDE,
          height: PLACEHOLDER_SIDE,
          cornerRadius: 12,
          fill,
          stroke,
          strokeWidth: 3,
          dash: [14, 10],
          opacity: 0.85,
        }),
      );
    }
  }

  /** Loads pictures the board uses, and frees the memory of those it no longer does. */
  private loadPictures(): void {
    const used = new Set(
      this.store.board().items.flatMap((item) => (item.kind === 'image' ? item.assetId : [])),
    );
    for (const id of used) {
      if (!this.wantedPictures.has(id)) {
        this.wantedPictures.add(id);
        void this.loadPicture(id);
      }
    }
    for (const id of this.wantedPictures) {
      if (!used.has(id)) {
        this.wantedPictures.delete(id);
      }
    }
    const loaded = untracked(this.pictures);
    const unused = [...loaded].filter(([id]) => !used.has(id));
    if (unused.length > 0) {
      this.pictures.set(new Map([...loaded].filter(([id]) => used.has(id))));
      unused.forEach(([, picture]) => picture.close());
    }
  }

  private async loadPicture(assetId: string): Promise<void> {
    try {
      const picture = await createImageBitmap(await this.library.screenCopy(assetId));
      // The item may have been deleted, or the page left, in the meantime. Deleting and undoing
      // quickly can also load a picture twice.
      if (this.wantedPictures.has(assetId) && !this.pictures().has(assetId)) {
        this.pictures.update((pictures) => new Map(pictures).set(assetId, picture));
      } else {
        picture.close();
      }
    } catch {
      if (this.wantedPictures.has(assetId)) {
        this.toaster.show("A picture on this board couldn't be loaded.", 'error');
      }
    }
  }

  private drawBackground(rect: Konva.Rect): void {
    const { width, height, background } = this.store.board();
    rect.size({ width, height });

    if (background.kind === 'color') {
      rect.setAttrs({ fill: background.value, fillPriority: 'color' });
      return;
    }

    const pattern = findPattern(background.patternId);
    const image = this.tileImages().get(background.patternId);
    rect.setAttrs({ fill: pattern?.baseColor ?? 'white', fillPriority: 'color' });
    if (!pattern || !image) {
      return;
    }
    const resolution = tileResolution(this.store.view().scale * window.devicePixelRatio);
    const tile = this.tile(pattern.id, image, pattern.tileSize * resolution);
    rect.setAttrs({
      // Konva types this as an image, but draws any canvas source.
      fillPatternImage: tile as CanvasImageSource as HTMLImageElement,
      fillPatternScale: { x: 1 / resolution, y: 1 / resolution },
      fillPriority: 'pattern',
    });
  }

  /** The tile drawn at a whole number of pixels, so no edge is blurred into a visible seam. */
  private tile(id: string, image: HTMLImageElement, pixels: number): HTMLCanvasElement {
    const key = `${id}@${pixels}`;
    let canvas = this.tiles.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = pixels;
      canvas.height = pixels;
      canvas.getContext('2d')?.drawImage(image, 0, 0, pixels, pixels);
      this.tiles.set(key, canvas);
    }
    return canvas;
  }

  /** Loads every tile up front, so switching backgrounds is instant. */
  private loadTileImages(): void {
    for (const pattern of BACKGROUND_PATTERNS) {
      const image = new Image();
      image.onload = () =>
        this.tileImages.update((images) => new Map(images).set(pattern.id, image));
      image.src = patternUrl(pattern);
    }
  }
}
