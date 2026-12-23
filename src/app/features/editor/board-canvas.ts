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

import { BoardItem, ImageItem, MultiPolygon, TapeItem, TextItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { newId } from '../../core/services/new-id';
import { Toaster } from '../../core/services/toaster';
import { BACKGROUND_PATTERNS, findPattern, patternUrl, tileResolution } from './backgrounds';
import { CROP_MESSAGES, cropOutline } from './crop';
import { canHaveBorder } from './cut-pictures';
import { EditorStore } from './editor-store';
import { copiesOf, idsTouching, rectBetween, straightened } from './items';
import { CUT_MESSAGES } from './lasso';
import { regionBounds } from './regions';
import { TAPE_DESIGNS, TAPE_WIDTH, findTape } from './tape-designs';
import { stripBetween, tornOutline } from './tape-strips';
import { TextFonts } from './text-fonts';
import { paddingOf } from './text-layout';
import { paintText, withFittingHeight } from './text-painter';
import { Point, Size, toBoardPoint } from './viewport';

const PLACEHOLDER_SIDE = 200;
/** Shown on any background until a picture is ready. */
const LOADING_FILL = 'rgb(128 128 128 / 30%)';
/** Smallest side when resizing, in screen pixels, so the handles stay apart. */
const MIN_RESIZE = 16;
/** Pointer travel before a press becomes a drag, in screen pixels. */
const DRAG_DISTANCE = 3;
/** How visible everything but the picture being cut stays. */
const FADED = 0.2;
/** Line and gap of the outline around scraps, in screen pixels. */
const SCRAP_DASH = [5, 4];
/** Part of the finished board, so not one of the app's own colors. */
const PAPER = 'white';
/** Width of the white edge around cutouts, in board units. */
const PAPER_BORDER = 10;
/** Longer side of the pictures on the boards page, in pixels. */
const THUMBNAIL_SIDE = 640;
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
/** Handles for a single strip of tape, which only changes length. */
const TAPE_ENDS = ['middle-left', 'middle-right'];
/** The sides of words change where lines break. The corners scale everything. */
const TEXT_HANDLES = [...CORNERS, ...TAPE_ENDS];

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
  private readonly fonts = inject(TextFonts);

  private readonly tileImages = signal<ReadonlyMap<string, HTMLImageElement>>(new Map());
  private readonly tiles = new Map<string, HTMLCanvasElement>();

  /** Screen copies of the pictures on the board, by asset id. */
  private readonly pictures = signal<ReadonlyMap<string, ImageBitmap>>(new Map());
  /** Assets that are loaded or loading. */
  private readonly wantedPictures = new Set<string>();
  /** Assets that could not be loaded. */
  private readonly brokenPictures = signal<ReadonlySet<string>>(new Set());

  private readonly hasText = computed(() =>
    this.store.board().items.some(({ kind }) => kind === 'text'),
  );

  /** True once everything on the board can be drawn, except pictures that are broken. */
  readonly ready = computed(
    () =>
      this.tileImages().size === BACKGROUND_PATTERNS.length + TAPE_DESIGNS.length &&
      (!this.hasText() || this.fonts.ready()) &&
      this.store
        .board()
        .items.every(
          (item) =>
            item.kind !== 'image' ||
            this.pictures().has(item.assetId) ||
            this.brokenPictures().has(item.assetId),
        ),
  );

  /** Where the right-click menu is open, in window pixels. null means closed. */
  readonly menuAt = signal<Point | null>(null);

  private readonly background = new Konva.Rect();
  /** Holds the items, and hides whatever hangs over the board edge. */
  private readonly itemGroup = new Konva.Group();
  private readonly itemNodes = new Map<string, Konva.Shape>();
  /** The strip being laid. It joins the board when the pointer is released. */
  private readonly strip = signal<TapeItem | null>(null);
  /** Stand-ins for the originals while copies are dragged out. Not part of the board. */
  private readonly leftBehind = signal<ReadonlyMap<string, BoardItem>>(new Map());
  /** The marquee, strip or cutting line being drawn. */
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
  /** The line of the lasso or crop, with a light edge so it shows on any picture. */
  private readonly cutEdge: Konva.Line = new Konva.Line({ strokeWidth: 5 });
  private readonly cutLine: Konva.Line = new Konva.Line({ strokeWidth: 2 });
  private readonly cutOutline = new Konva.Group({ visible: false, listening: false });
  private scrapColor = 'black';
  private paperColor = 'white';
  /** Leaves out what only helps while editing: scrap outlines, and fading while cutting. */
  private exporting = false;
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
      const words = this.loneText();
      if (words && this.isSideHandle()) {
        // Room for about one letter.
        const item: TextItem = words.getAttr('item');
        const narrowest = (item.fontSize + 2 * paddingOf(item)) * this.store.view().scale;
        return to.width < narrowest && to.width < from.width ? from : to;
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
    this.background.setAttrs({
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
    this.paperColor = color('--color-surface');
    this.scrapColor = color('--color-line-strong');
    this.cutEdge.stroke(this.paperColor);
    this.cutLine.setAttrs({ stroke: accent, fill: color('--color-marquee') });
    for (const line of [this.cutEdge, this.cutLine]) {
      line.setAttrs({ closed: true, lineJoin: 'round', strokeScaleEnabled: false });
      this.cutOutline.add(line);
    }
    backgroundLayer.add(this.background);
    itemLayer.add(this.itemGroup, this.placeholderGroup, this.transformer, this.marquee);
    // On its own layer, so the pictures are not drawn again for every move of the pointer.
    const cutLayer = new Konva.Layer({ listening: false });
    cutLayer.add(this.cutOutline);
    stage.add(backgroundLayer, itemLayer, cutLayer);
    this.loadTileImages();
    const stopListening = this.listen(stage, container);

    const draw = [
      () => {
        const { scale, x, y } = this.store.view();
        stage.size(this.store.viewport());
        stage.scale({ x: scale, y: scale });
        stage.position({ x, y });
      },
      () => this.drawBackground(),
      () => {
        // With tape or a cutting tool in hand, every press on the board goes to the stage.
        const cutting = this.store.cutTarget() !== null;
        // Read so that changing the tool or shape also drops the line.
        this.store.cutter();
        this.store.cropShape();
        const free = this.store.tape() === null && !cutting;
        this.itemGroup.listening(free);
        this.transformer.listening(free);
        this.transformer.visible(!cutting);
        container.style.cursor = '';
        this.drawing?.abort();
      },
      () => this.drawItems(),
      () => this.loadPictures(),
      () => {
        if (this.hasText()) {
          void this.fonts.load();
        }
      },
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

  /** Drops the marquee, strip or cutting line being drawn. False when there is none. */
  cancelDrawing(): boolean {
    const active = this.drawing !== null && !this.drawing.signal.aborted;
    this.drawing?.abort();
    return active;
  }

  /** A small picture of the finished board. null when it cannot be made. */
  async thumbnail(): Promise<Blob | null> {
    const canvas = untracked(() => this.paintBoard(THUMBNAIL_SIDE));
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  }

  /** The board alone, whatever the zoom, selection or tool in use. */
  private paintBoard(longSide: number): HTMLCanvasElement {
    const board = this.store.board();
    const size = longSide / Math.max(board.width, board.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(board.width * size);
    canvas.height = Math.round(board.height * size);
    const redraw = () => {
      this.drawBackground();
      this.drawItems();
    };
    this.exporting = true;
    try {
      redraw();
      const scale = this.background.getAbsoluteScale().x;
      const area = {
        ...this.background.getAbsolutePosition(),
        width: board.width * scale,
        height: board.height * scale,
        pixelRatio: size / scale,
      };
      for (const node of [this.background, this.itemGroup]) {
        canvas.getContext('2d')?.drawImage(node.toCanvas(area), 0, 0, canvas.width, canvas.height);
      }
    } finally {
      this.exporting = false;
      redraw();
    }
    return canvas;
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

    this.itemGroup.on<'pointerdblclick'>('pointerdblclick', ({ evt, target }) => {
      if (evt.button === 0 && !evt.shiftKey) {
        this.store.editText(target.id());
      }
    });

    this.itemGroup.on('dragstart', () => (dragged = this.store.selection()));
    // Alt can be pressed or let go at any time during the drag.
    this.itemGroup.on<'dragmove'>('dragmove', ({ evt }) => {
      if (evt.altKey !== this.leftBehind().size > 0) {
        this.leftBehind.set(evt.altKey ? this.standInsFor(dragged) : new Map());
      }
    });
    // Konva reports each dragged item. The first one moves them all, which leaves no distance
    // for the others.
    this.itemGroup.on('dragend', ({ target }) => {
      const copying = this.leftBehind().size > 0;
      this.leftBehind.set(new Map());
      const item = this.store.board().items.find(({ id }) => id === target.id());
      if (item && (target.x() !== item.x || target.y() !== item.y)) {
        const [dx, dy] = [target.x() - item.x, target.y() - item.y];
        if (copying) {
          this.store.copyItemsTo(dragged, dx, dy);
        } else {
          this.store.moveItems(dragged, dx, dy);
        }
        // Also puts the originals back after a copy.
        this.drawItems();
      }
    });
    // Turns the stretch into length at once, so the pattern repeats instead of stretching.
    this.transformer.on('transform', () => {
      if (this.isLoneTape()) {
        const [node] = this.transformer.nodes();
        node.setAttrs({ width: node.width() * node.scaleX(), scaleX: 1, scaleY: 1 });
      }
      const words = this.loneText();
      if (words && this.isSideHandle()) {
        const item: TextItem = words.getAttr('item');
        const width = words.width() * words.scaleX();
        const { height } = withFittingHeight({ ...item, width });
        words.setAttrs({ width, height, scaleX: 1, scaleY: 1 });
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
          ...(node.name() === 'text' && {
            fontSize: node.getAttr('item').fontSize * node.scaleX(),
          }),
        })),
      );
      this.drawItems();
    });

    this.itemGroup.on('mouseenter', () => (container.style.cursor = 'move'));
    this.itemGroup.on('mouseleave', () => (container.style.cursor = ''));

    stage.on<'pointerdown'>('pointerdown', ({ evt, target: pressed }) => {
      if (pressed !== stage || evt.button !== 0) {
        return;
      }
      const target = this.store.cutTarget();
      if (target) {
        // Another finger or a resting palm must not restart the line.
        if (!this.drawing || this.drawing.signal.aborted) {
          this.drawing = this.startCut(target, evt, container);
        }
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

  private standInsFor(ids: readonly string[]): ReadonlyMap<string, BoardItem> {
    const { items } = this.store.board();
    return new Map(ids.flatMap((id) => copiesOf(items, [id]).map((copy) => [id, copy] as const)));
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

  /**
   * Cuts along the line, or crops to the shape, drawn until the pointer is released. A click
   * does nothing.
   */
  private startCut(target: ImageItem, down: PointerEvent, container: HTMLElement): AbortController {
    const cropping = this.store.cutter() === 'crop';
    const shape = this.store.cropShape();
    const start = this.pointAt(down, container);
    const line = [start];
    let travel = 0;
    const gesture = followPointer(
      down,
      (event) => {
        // Browsers combine quick moves into one event. All of them make a rounder line.
        const steps = event.getCoalescedEvents?.() ?? [];
        line.push(...(steps.length > 0 ? steps : [event]).map((e) => this.pointAt(e, container)));
        travel = Math.max(
          travel,
          Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY),
        );
        const outline = cropping ? cropOutline(target, start, line[line.length - 1], shape) : line;
        const points = outline.flatMap(({ x, y }) => [x, y]);
        this.cutEdge.points(points);
        this.cutLine.points(points);
        this.cutOutline.visible(true);
      },
      () => {
        if (travel < DRAG_DISTANCE) {
          return;
        }
        const problem = cropping
          ? this.store.cropBetween(start, line[line.length - 1])
          : this.store.cutAlong(line);
        if (problem) {
          this.toaster.show((cropping ? CROP_MESSAGES : CUT_MESSAGES)[problem]);
        }
      },
    );
    gesture.signal.addEventListener('abort', () => this.cutOutline.visible(false));
    return gesture;
  }

  private pointAt({ clientX, clientY }: PointerEvent, container: HTMLElement): Point {
    const { left, top } = container.getBoundingClientRect();
    return toBoardPoint(this.store.view(), { x: clientX - left, y: clientY - top });
  }

  private drawItems(): void {
    const { width, height } = this.store.board();
    const boardItems = this.itemsToDraw();
    const strip = this.strip();
    const leftBehind = this.leftBehind();
    const items = [
      ...boardItems.flatMap((item) => [leftBehind.get(item.id) ?? [], item].flat()),
      ...(strip ? [strip] : []),
    ];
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
      } else if (item.kind === 'text') {
        this.drawText(item);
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
      this.transformer.enabledAnchors(
        this.isLoneTape() ? TAPE_ENDS : this.loneText() ? TEXT_HANDLES : CORNERS,
      );
    }
  }

  /** True when a single strip of tape is selected. */
  private isLoneTape(): boolean {
    const nodes = this.transformer.nodes();
    return nodes.length === 1 && nodes[0].name() === 'tape';
  }

  /** The node of the selected words, when nothing else is selected. */
  private loneText(): Konva.Node | null {
    const [node, ...others] = this.transformer.nodes();
    return node?.name() === 'text' && others.length === 0 ? node : null;
  }

  private isSideHandle(): boolean {
    return TAPE_ENDS.includes(this.transformer.getActiveAnchor() ?? '');
  }

  private drawImage(item: ImageItem, image: ImageBitmap | undefined): void {
    const node = this.nodeFor(item, () => new Konva.Image({ image: undefined }));
    const { region, isScrap } = item;
    const bordered = canHaveBorder(item) && item.paperBorder;
    // Clears the fill once the picture is there. Turning fillEnabled off instead would also make
    // the item ignore the pointer.
    node.setAttrs({ image, fill: image ? undefined : LOADING_FILL, opacity: this.opacityOf(item) });
    const reshaped = node.getAttr('region') !== (region ?? undefined);
    node.setAttrs({
      region: region ?? undefined,
      fillRule: 'evenodd',
      // Without these Konva draws the whole picture, which is quicker.
      sceneFunc: region
        ? (context: Konva.Context, shape: Konva.Shape) =>
            this.paintRegion(context, shape, region, image, { isScrap, bordered })
        : undefined,
      // Only the visible part can be pressed. The rest lets the pointer through.
      hitFunc: region
        ? (context: Konva.Context, shape: Konva.Shape) => {
            traceRegion(context, region, shape.size());
            context.fillStrokeShape(shape);
            if (bordered) {
              context.setAttr('strokeStyle', shape.colorKey);
              strokeBorder(context, shape);
            }
          }
        : undefined,
      // Konva casts it from the first thing painted, which is the paper.
      shadowEnabled: bordered,
      shadowColor: this.shadowColor,
      shadowOpacity: 0.3,
      shadowBlur: 6,
      shadowOffsetY: 2,
      // Puts the handles around the visible part.
      selfRectFunc: region
        ? (shape: Konva.Shape) => {
            const { x, y, width, height } = regionBounds(region);
            return {
              x: x * shape.width(),
              y: y * shape.height(),
              width: width * shape.width(),
              height: height * shape.height(),
            };
          }
        : undefined,
    });
    this.placeNode(node, item);
    if (reshaped && this.transformer.nodes().includes(node)) {
      this.transformer.forceUpdate();
    }
  }

  private paintRegion(
    context: Konva.Context,
    shape: Konva.Shape,
    region: MultiPolygon,
    image: ImageBitmap | undefined,
    { isScrap, bordered }: { isScrap: boolean; bordered: boolean },
  ): void {
    const { width, height } = shape.size();
    if (bordered) {
      this.paintPaper(context, shape, region);
    }
    context.save();
    traceRegion(context, region, { width, height });
    context.clip('evenodd');
    if (image) {
      context.drawImage(image, 0, 0, width, height);
    } else {
      context.setAttr('fillStyle', LOADING_FILL);
      context.fillRect(0, 0, width, height);
    }
    context.restore();
    if (!isScrap || this.exporting) {
      return;
    }
    // A light line under dark dashes, so it shows on any picture.
    const pixel = 1 / shape.getAbsoluteScale().x;
    traceRegion(context, region, { width, height });
    context.setAttr('lineWidth', pixel);
    context.setAttr('strokeStyle', this.paperColor);
    context.stroke();
    context.setLineDash(SCRAP_DASH.map((length) => length * pixel));
    context.setAttr('strokeStyle', this.scrapColor);
    context.stroke();
  }

  /** White paper under the picture that sticks out all around it, with a soft shadow. */
  private paintPaper(context: Konva.Context, shape: Konva.Shape, region: MultiPolygon): void {
    traceRegion(context, region, shape.size());
    context.setAttr('strokeStyle', PAPER);
    strokeBorder(context, shape);
    // Only the paper casts a shadow, not the picture on it.
    context.setAttr('shadowColor', 'transparent');
    // Shows through see-through parts of the picture.
    context.setAttr('fillStyle', PAPER);
    context.fill('evenodd');
  }

  /** Everything but the picture being cut fades. */
  private opacityOf({ id }: BoardItem): number {
    const target = this.store.cutTarget();
    return target && target.id !== id && !this.exporting ? FADED : 1;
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
      opacity: (design?.opacity ?? 1) * this.opacityOf(item),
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

  /** Magazine cutouts show each letter while it is typed. Other words are in the text box then. */
  private itemsToDraw(): readonly BoardItem[] {
    const { items } = this.store.board();
    const edited = this.store.editedText();
    if (edited?.style !== 'magazine' || this.exporting) {
      return items;
    }
    return items.some(({ id }) => id === edited.id)
      ? items.map((item) => (item.id === edited.id ? edited : item))
      : [...items, edited];
  }

  private drawText(item: TextItem): void {
    const node = this.nodeFor(
      item,
      () =>
        new Konva.Shape({
          name: 'text',
          // Reads the width from the shape, which changes while a side is dragged.
          sceneFunc: ({ _context }, shape) =>
            paintText(_context, { ...shape.getAttr('item'), ...shape.size() }),
          // The whole box, because thin letters are hard to press.
          hitFunc: (context, shape) => {
            context.beginPath();
            context.rect(0, 0, shape.width(), shape.height());
            context.closePath();
            context.fillStrokeShape(shape);
          },
          // Never painted, but without a fill the item would ignore the pointer.
          fill: 'black',
        }),
    );
    const inTextBox =
      this.store.editedText()?.id === item.id && item.style !== 'magazine' && !this.exporting;
    node.setAttrs({
      item,
      opacity: this.opacityOf(item),
      visible: this.fonts.ready() && !inTextBox,
      shadowEnabled: item.style !== 'plain',
      shadowColor: this.shadowColor,
      shadowOpacity: 0.3,
      shadowBlur: 6,
      shadowOffsetY: 2,
    });
    this.placeNode(node, item);
  }

  /** The node that shows an item, made on first use. */
  private nodeFor(item: BoardItem, create: () => Konva.Shape): Konva.Shape {
    let node = this.itemNodes.get(item.id);
    if (!node) {
      node = create();
      node.setAttrs({
        id: item.id,
        draggable: true,
        dragDistance: DRAG_DISTANCE,
        dragBoundFunc: (to: Point, event: MouseEvent | TouchEvent) =>
          event.shiftKey ? this.straightMove(item.id, to) : to,
      });
      this.itemNodes.set(item.id, node);
      this.itemGroup.add(node);
    }
    return node;
  }

  /** Both positions are in screen pixels, as Konva wants them. */
  private straightMove(id: string, to: Point): Point {
    const item = this.store.board().items.find((candidate) => candidate.id === id);
    return item ? straightened(this.itemGroup.getAbsoluteTransform().point(item), to) : to;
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
        this.brokenPictures.update((broken) => new Set(broken).add(assetId));
        this.toaster.show("A picture on this board couldn't be loaded.", 'error');
      }
    }
  }

  private drawBackground(): void {
    const rect = this.background;
    const { width, height, background } = this.store.board();
    rect.size({ width, height });
    rect.opacity(this.store.cutTarget() && !this.exporting ? FADED : 1);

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

/** Makes a region the current path, scaled from 0-1 to the size of the picture. */
function traceRegion(context: Konva.Context, region: MultiPolygon, { width, height }: Size): void {
  context.beginPath();
  for (const ring of region.flat()) {
    ring.forEach(([x, y], i) =>
      i === 0 ? context.moveTo(x * width, y * height) : context.lineTo(x * width, y * height),
    );
    context.closePath();
  }
}

/** Strokes the current path so that half of the line, the border, lies outside it. */
function strokeBorder(context: Konva.Context, shape: Konva.Shape): void {
  // Undoes the stretch while the picture is being resized, so the border keeps its width.
  context.setAttr('lineWidth', (2 * PAPER_BORDER) / shape.scaleX());
  context.setAttr('lineJoin', 'round');
  context.stroke();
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
