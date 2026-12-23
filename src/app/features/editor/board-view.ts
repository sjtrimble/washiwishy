import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { BoardCanvas } from './board-canvas';
import { EditorStore } from './editor-store';

const TEXT_ENTRY = 'input:not([type=color]), textarea, select, [contenteditable]';
const CONTROLS = `${TEXT_ENTRY}, input, button, a, dialog`;

/** The area the board is drawn in. Reports its size and handles space+drag panning. */
@Component({
  selector: 'app-board-view',
  templateUrl: './board-view.html',
  host: {
    '[class.can-pan]': 'spaceHeld()',
    '[class.panning]': 'panning()',
    '(pointerenter)': 'hovered = true',
    '(pointerleave)': 'hovered = false',
    '(pointerdown)': 'startPan($event)',
    '(pointermove)': 'pan($event)',
    '(pointerup)': 'endPan($event)',
    '(pointercancel)': 'endPan($event)',
    '(window:keydown.space)': 'pressSpace($event)',
    '(window:keyup)': 'releaseSpace($event)',
    '(window:blur)': 'spaceHeld.set(false)',
  },
})
export class BoardView {
  private readonly store = inject(EditorStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly surface = viewChild.required<ElementRef<HTMLDivElement>>('surface');

  protected readonly spaceHeld = signal(false);
  protected readonly panning = signal(false);
  protected hovered = false;
  private pointer: { id: number; x: number; y: number } | null = null;

  constructor() {
    const canvas = inject(BoardCanvas);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const measure = () =>
        this.store.setViewport({ width: this.host.clientWidth, height: this.host.clientHeight });
      measure();
      canvas.mount(this.surface().nativeElement);
      const observer = new ResizeObserver(measure);
      observer.observe(this.host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected pressSpace(event: Event): void {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(TEXT_ENTRY)) {
      return;
    }
    // Space also presses a focused button. Over the board it means pan, elsewhere it does not.
    if (!this.hovered && !this.spaceHeld() && target?.closest(CONTROLS)) {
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
