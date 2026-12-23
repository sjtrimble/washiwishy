import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  viewChild,
} from '@angular/core';

import { EditorStore } from './editor-store';
import { paddingOf } from './text-layout';
import { LINE_HEIGHT, MAX_TEXT_LENGTH, findFont, fontFamily } from './text-styles';

/** Clicks here belong to the words being edited. */
const KEEPS_EDITING = 'app-text-editor, app-text-bar';

/** A text box lying exactly where the words are on the board. Shown while they are edited. */
@Component({
  selector: 'app-text-editor',
  templateUrl: './text-editor.html',
})
export class TextEditor {
  protected readonly store = inject(EditorStore);
  protected readonly maxLength = MAX_TEXT_LENGTH;
  protected readonly lineHeight = LINE_HEIGHT;
  protected readonly paddingOf = paddingOf;
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly font = computed(() => {
    const font = findFont(this.store.editedText()?.font ?? '');
    return { family: fontFamily(font), weight: font.weight };
  });
  /** The box is laid out in board units, so lines break as they do on the board. */
  protected readonly transform = computed(() => {
    const item = this.store.editedText();
    const { scale, x, y } = this.store.view();
    return item
      ? `translate(${x + item.x * scale}px, ${y + item.y * scale}px) rotate(${item.rotation}deg) scale(${scale})`
      : '';
  });

  constructor() {
    afterNextRender(() => {
      const field = this.field().nativeElement;
      field.focus({ preventScroll: true });
      field.setSelectionRange(field.value.length, field.value.length);
    });
    // Before the board sees the press, which then selects as usual.
    const finish = ({ target }: Event) => this.finishUnlessOurs(target);
    window.addEventListener('pointerdown', finish, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('pointerdown', finish, { capture: true }),
    );
  }

  /** Tab moves on. Switching to another window keeps the words open. */
  protected leave({ relatedTarget }: FocusEvent): void {
    if (relatedTarget) {
      this.finishUnlessOurs(relatedTarget);
    }
  }

  private finishUnlessOurs(target: EventTarget | null): void {
    if (!(target instanceof Element && target.closest(KEEPS_EDITING))) {
      this.store.finishText();
    }
  }
}
