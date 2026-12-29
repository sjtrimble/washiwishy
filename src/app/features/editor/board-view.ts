import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

import { findTape } from '../../core/services/tape-designs';
import { AddPictures } from './add-pictures';
import { BoardCanvas } from './board-canvas';
import { EditorStore } from './editor-store';
import { isTextEntry } from './shortcuts';
import { tapeCursor } from './tape-cursor';
import { TextEditor } from './text-editor';
import { Point, toBoardPoint, wheelZoomFactor } from './viewport';

const CONTROLS = 'input, button, a, dialog';

/** Safari's own event for a trackpad pinch. Other browsers send a wheel event with Ctrl. */
interface PinchEvent extends Event {
  /** Compared to the start of the pinch. */
  scale: number;
  clientX: number;
  clientY: number;
}

/** The area the board is drawn in. Reports its size, and handles panning and zooming by hand. */
@Component({
  selector: 'app-board-view',
  imports: [AddPictures, TextEditor],
  templateUrl: './board-view.html',
  host: {
    '[class.can-pan]': 'spaceHeld()',
    '[class.laying-tape]': 'store.tape() !== null',
    '[class.cutting]': 'store.cutTarget() !== null',
    '[style.--tape-cursor]': 'tapeCursor()',
    '[class.panning]': 'panning()',
    '(pointerenter)': 'hoveredAt = $event',
    '(pointerleave)': 'hoveredAt = null',
    '(pointerdown)': 'startPan($event)',
    '(pointermove)': 'pan($event)',
    '(pointerup)': 'endPan($event)',
    '(pointercancel)': 'endPan($event)',
    '(wheel)': 'wheelZoom($event)',
    '(gesturestart)': 'startPinch($any($event))',
    '(gesturechange)': 'pinch($any($event))',
    '(window:keydown.space)': 'pressSpace($event)',
    '(window:keyup)': 'releaseSpace($event)',
    '(window:blur)': 'spaceHeld.set(false)',
  },
})
export class BoardView {
  /** Whether files are being dragged over the editor. */
  readonly filesOver = input(false);

  protected readonly store = inject(EditorStore);
  private readonly canvas = inject(BoardCanvas);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly surface = viewChild.required<ElementRef<HTMLDivElement>>('surface');

  protected readonly empty = computed(
    () =>
      this.store.board().items.length === 0 &&
      this.store.placeholders().length === 0 &&
      !this.store.editedText(),
  );
  /** A roll of the picked tape. Unset without one. */
  protected readonly tapeCursor = computed(() => {
    const design = findTape(this.store.tape() ?? '');
    return design ? tapeCursor(design.baseColor) : null;
  });
  protected readonly spaceHeld = signal(false);
  protected readonly panning = signal(false);
  /** Where the pointer is in the window, while it is over this view. */
  protected hoveredAt: Pick<PointerEvent, 'clientX' | 'clientY'> | null = null;
  private pinchScale = 1;
  private pointer: { id: number; x: number; y: number } | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const measure = () =>
        this.store.setViewport({ width: this.host.clientWidth, height: this.host.clientHeight });
      measure();
      this.canvas.mount(this.surface().nativeElement);
      const observer = new ResizeObserver(measure);
      observer.observe(this.host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** The board point under a position in the window, or null when that is not on the board. */
  boardPointAt(clientX: number, clientY: number): Point | null {
    const { x, y } = this.viewportPoint(clientX, clientY);
    const area = this.store.visibleArea();
    const onBoard =
      x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height;
    return onBoard ? toBoardPoint(this.store.view(), { x, y }) : null;
  }

  /** The board point under the pointer, or null when the pointer is not on the board. */
  hoveredPoint(): Point | null {
    return this.hoveredAt && this.boardPointAt(this.hoveredAt.clientX, this.hoveredAt.clientY);
  }

  /** Without Ctrl or Cmd, scrolling is left to the browser. */
  protected wheelZoom(event: WheelEvent): void {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      this.zoomAt(event, wheelZoomFactor(event));
    }
  }

  protected startPinch(event: PinchEvent): void {
    if (!isTouchScreen()) {
      event.preventDefault();
      this.pinchScale = event.scale;
    }
  }

  protected pinch(event: PinchEvent): void {
    if (!isTouchScreen()) {
      event.preventDefault();
      this.zoomAt(event, event.scale / this.pinchScale);
      this.pinchScale = event.scale;
    }
  }

  private zoomAt({ clientX, clientY }: { clientX: number; clientY: number }, factor: number): void {
    // Konva would lose track of where an item is held.
    if (!this.canvas.isItemInHand()) {
      this.store.zoomBy(factor, this.viewportPoint(clientX, clientY));
    }
  }

  private viewportPoint(clientX: number, clientY: number): Point {
    const { left, top } = this.host.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  }

  protected pressSpace(event: Event): void {
    if (isTextEntry(event.target)) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    // Space also presses a focused button. Over the board it means pan, elsewhere it does not.
    if (!this.hoveredAt && !this.spaceHeld() && target?.closest(CONTROLS)) {
      return;
    }
    event.preventDefault();
    this.spaceHeld.set(true);
  }

  protected releaseSpace(event: KeyboardEvent): void {
    if (event.code === 'Space' && this.spaceHeld()) {
      // Firefox presses a focused button on key up.
      event.preventDefault();
      this.spaceHeld.set(false);
    }
  }

  protected startPan(event: PointerEvent): void {
    if (!this.spaceHeld() || event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.host.setPointerCapture(event.pointerId);
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    this.panning.set(true);
  }

  protected pan(event: PointerEvent): void {
    this.hoveredAt = event;
    if (this.pointer?.id !== event.pointerId) {
      return;
    }
    this.store.panBy(event.clientX - this.pointer.x, event.clientY - this.pointer.y);
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected endPan(event: PointerEvent): void {
    if (this.pointer?.id === event.pointerId) {
      this.pointer = null;
      this.panning.set(false);
    }
  }
}

/** iPhones and iPads send the same pinch events for fingers, which still zoom the page. */
function isTouchScreen(): boolean {
  return navigator.maxTouchPoints > 0;
}
