import {
  DestroyRef,
  Injectable,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import Konva from 'konva';

import { BoardItem, ImageItem, TapeItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { Toaster } from '../../core/services/toaster';
import { BACKGROUND_PATTERNS, findPattern, patternUrl, tileResolution } from './backgrounds';
import { EditorStore } from './editor-store';
import { idsTouching, newId, rectBetween } from './items';
import { TAPE_DESIGNS, TAPE_WIDTH, findTape } from './tape-designs';
import { stripBetween, tornOutline } from './tape-strips';
import { Point, toBoardPoint } from './viewport';

const PLACEHOLDER_SIDE = 200;
/** Shown on any background until a picture is ready. */
const LOADING_FILL = 'rgb(128 128 128 / 30%)';
/** Smallest side when resizing, in screen pixels, so the handles stay apart. */
const MIN_RESIZE = 16;
/** Pointer travel before a press becomes a drag, in screen pixels. */
const DRAG_DISTANCE = 3;
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
/** Handles for a single strip of tape, which only changes length. */
const TAPE_ENDS = ['middle-left', 'middle-right'];

/** Keeps tape and background images apart, whatever their ids are. */
const tapeKey = (tapeId: string) => `tape:${tapeId}`;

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
  private readonly itemNodes = new Map<string, Konva.Shape>();
  /** The strip being laid. It joins the board when the pointer is released. */
  private readonly strip = signal<TapeItem | null>(null);
  /** The marquee or strip being drawn. */
  private drawing: AbortController | null = null;
  private shadowColor = 'black';
  /** Steps in powers of two, so patterns are not redrawn for every small zoom change. */
  private readonly resolution = computed(() =>
    tileResolution(this.store.view().scale * window.devicePixelRatio),
  );
  private readonly placeholderGroup = new Konva.Group({ listening: false });
  private readonly marquee = new Konva.Rect({
    visible: false,
    listening: false,
    strokeWidth: 1,
    strokeScaleEnabled: false,
  });
  private readonly transformer = new Konva.Transformer({
    enabledAnchors: CORNERS,
    keepRatio: true,
    flipEnabled: false,
    rotationSnaps: [0, 45, 90, 135, 180, 225, 270, 315],
    rotationSnapTolerance: 3,
    boundBoxFunc: (from, to) => {
      if (this.transformer.getActiveAnchor() === 'rotater') {
        return to;
      }
      const tooSmall = this.isLoneTape()
        ? to.width < to.height
        : Math.min(to.width, to.height) < MIN_RESIZE;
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
    this.shadowColor = color('--color-ink');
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
      () => {
        // With tape in hand, every press on the board goes to the stage and starts a strip.
        const free = this.store.tape() === null;
        this.itemGroup.listening(free);
        this.transformer.listening(free);
        this.drawing?.abort();
      },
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
    // Turns the stretch into length at once, so the pattern repeats instead of stretching.
    this.transformer.on('transform', () => {
      if (this.isLoneTape()) {
        const [node] = this.transformer.nodes();
        node.setAttrs({ width: node.width() * node.scaleX(), scaleX: 1, scaleY: 1 });
      }
    });
    this.transformer.on('transformend', () => {
      this.store.placeItems(
        this.transformer.nodes().map((node) => ({
          id: node.id(),
          x: node.x(),
          y: node.y(),
          // The ratio is locked, so one scale applies to both sides. For a single strip it is 1.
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
      const tapeId = this.store.tape();
      if (tapeId !== null) {
        this.drawing?.abort();
        this.drawing = this.startStrip(tapeId, evt, container);
        return;
      }
      if (!evt.shiftKey) {
        this.store.select([]);
      }
      // A finger dragging empty space scrolls the page instead.
      if (evt.pointerType !== 'touch') {
        this.drawing?.abort();
        this.drawing = this.startMarquee(evt, container);
      }
    });

    stage.on<'contextmenu'>('contextmenu', ({ evt, target }) => {
      // Ctrl+click on a Mac and a long press on a touch screen also started a press. Without this
      // it would go on to draw a marquee, drag the item or change the selection.
      this.drawing?.abort();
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

    return () => this.drawing?.abort();
  }

  /** Selects what the rectangle touches, on top of what was already selected. */
  private startMarquee(down: PointerEvent, container: HTMLElement): AbortController {
    const start = this.pointAt(down, container);
    const before = this.store.selection();
    const gesture = followPointer(down, (event) => {
      const rect = rectBetween(start, this.pointAt(event, container));
      const board = this.store.board();
      this.marquee.setAttrs({ ...rect, visible: true });
      this.store.select([...new Set([...before, ...idsTouching(board.items, rect, board)])]);
    });
    gesture.signal.addEventListener('abort', () => this.marquee.visible(false));
    return gesture;
  }

  /** Lays tape from where the pointer went down to where it is released. A click lays nothing. */
  private startStrip(tapeId: string, down: PointerEvent, container: HTMLElement): AbortController {
    const start = this.pointAt(down, container);
    const id = newId();
    const gesture = followPointer(
      down,
      (event) => {
        const travel = Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY);
        if (this.strip() || travel >= DRAG_DISTANCE) {
          const end = this.pointAt(event, container);
          this.strip.set(stripBetween(id, tapeId, start, end, this.store.board()));
        }
      },
      () => {
        const strip = this.strip();
        if (strip) {
          this.store.addTape(strip);
        }
      },
    );
    gesture.signal.addEventListener('abort', () => this.strip.set(null));
    return gesture;
  }

  private pointAt({ clientX, clientY }: PointerEvent, container: HTMLElement): Point {
    const { left, top } = container.getBoundingClientRect();
    return toBoardPoint(this.store.view(), { x: clientX - left, y: clientY - top });
  }

  private drawItems(): void {
    const { items: boardItems, width, height } = this.store.board();
    const strip = this.strip();
    const items = strip ? [...boardItems, strip] : boardItems;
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
      if (item.kind === 'image') {
        this.drawImage(item, pictures.get(item.assetId));
      } else {
        this.drawTape(item);
      }
    }

    const selected = selection.flatMap((id) => this.itemNodes.get(id) ?? []);
    const attached = this.transformer.nodes();
    if (
      selected.length !== attached.length ||
      selected.some((node, index) => node !== attached[index])
    ) {
      this.transformer.nodes(selected);
      this.transformer.enabledAnchors(this.isLoneTape() ? TAPE_ENDS : CORNERS);
    }
  }

  /** True when a single strip of tape is selected. */
  private isLoneTape(): boolean {
    const nodes = this.transformer.nodes();
    return nodes.length === 1 && nodes[0].name() === 'tape';
  }

  private drawImage(item: ImageItem, image: ImageBitmap | undefined): void {
    const node = this.nodeFor(item, () => new Konva.Image({ image: undefined }));
    // Clears the fill once the picture is there. Turning fillEnabled off instead would also make
    // the item ignore the pointer.
    node.setAttrs({ image, fill: image ? undefined : LOADING_FILL });
    this.placeNode(node, item);
  }

  private drawTape(item: TapeItem): void {
    const node = this.nodeFor(
      item,
      () =>
        new Konva.Shape({
          name: 'tape',
          shadowColor: this.shadowColor,
          shadowOpacity: 0.3,
          shadowBlur: 6,
          shadowOffsetY: 2,
          sceneFunc: (context, shape) => {
            context.beginPath();
            tornOutline(shape.size(), item.id).forEach(({ x, y }) => context.lineTo(x, y));
            context.closePath();
            context.fillStrokeShape(shape);
          },
        }),
    );
    this.placeNode(node, item);

    const design = findTape(item.tapeId);
    node.setAttrs({
      fill: design?.baseColor ?? LOADING_FILL,
      fillPriority: 'color',
      opacity: design?.opacity ?? 1,
    });
    const image = this.tileImages().get(tapeKey(item.tapeId));
    if (!design || !image) {
      return;
    }
    // Tape resized together with other items gets wider, and its pattern grows with it.
    const size = item.height / TAPE_WIDTH;
    const resolution = tileResolution(this.resolution() * size);
    const tile = this.tile(
      tapeKey(design.id),
      image,
      design.tileLength * resolution,
      TAPE_WIDTH * resolution,
    );
    node.setAttrs({
      // Konva types this as an image, but draws any canvas source.
      fillPatternImage: tile as CanvasImageSource as HTMLImageElement,
      fillPatternScale: { x: size / resolution, y: size / resolution },
      fillPriority: 'pattern',
    });
  }

  /** The node that shows an item, made on first use. */
  private nodeFor(item: BoardItem, create: () => Konva.Shape): Konva.Shape {
    let node = this.itemNodes.get(item.id);
    if (!node) {
      node = create();
      node.setAttrs({ id: item.id, draggable: true, dragDistance: DRAG_DISTANCE });
      this.itemNodes.set(item.id, node);
      this.itemGroup.add(node);
    }
    return node;
  }

  /** Puts the node in front of those already drawn, and where the board says it is. */
  private placeNode(node: Konva.Shape, item: BoardItem): void {
    node.moveToTop();
    const inHand =
      node.isDragging() ||
      (this.transformer.isTransforming() && this.transformer.nodes().includes(node));
    if (!inHand) {
      const { x, y, width, height, rotation } = item;
      node.setAttrs({ x, y, width, height, rotation, scaleX: 1, scaleY: 1 });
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
    const resolution = this.resolution();
    const tile = this.tile(
      pattern.id,
      image,
      pattern.tileSize * resolution,
      pattern.tileSize * resolution,
    );
    rect.setAttrs({
      // Konva types this as an image, but draws any canvas source.
      fillPatternImage: tile as CanvasImageSource as HTMLImageElement,
      fillPatternScale: { x: 1 / resolution, y: 1 / resolution },
      fillPriority: 'pattern',
    });
  }

  /** The tile drawn at a whole number of pixels, so no edge is blurred into a visible seam. */
  private tile(
    id: string,
    image: HTMLImageElement,
    width: number,
    height: number,
  ): HTMLCanvasElement {
    const key = `${id}@${width}`;
    let canvas = this.tiles.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
      this.tiles.set(key, canvas);
    }
    return canvas;
  }

  /** Loads every tile up front, so switching backgrounds and laying tape is instant. */
  private loadTileImages(): void {
    const load = (key: string, pattern: { svg: string }) => {
      const image = new Image();
      image.onload = () => this.tileImages.update((images) => new Map(images).set(key, image));
      image.src = patternUrl(pattern);
    };
    BACKGROUND_PATTERNS.forEach((pattern) => load(pattern.id, pattern));
    TAPE_DESIGNS.forEach((design) => load(tapeKey(design.id), design));
  }
}

/**
 * Calls `move` until the pointer that went down is released, and then `finish`. Aborting the
 * result stops early, without `finish`. It is aborted in every case.
 */
function followPointer(
  down: PointerEvent,
  move: (event: PointerEvent) => void,
  finish?: () => void,
): AbortController {
  const gesture = new AbortController();
  const { signal } = gesture;
  const forPointer = (run: (event: PointerEvent) => void) => (event: PointerEvent) => {
    if (event.pointerId === down.pointerId) {
      run(event);
    }
  };
  // On the window, so the gesture goes on outside the board area.
  window.addEventListener('pointermove', forPointer(move), { signal });
  window.addEventListener(
    'pointerup',
    forPointer(() => {
      finish?.();
      gesture.abort();
    }),
    { signal },
  );
  window.addEventListener(
    'pointercancel',
    forPointer(() => gesture.abort()),
    { signal },
  );
  return gesture;
}
