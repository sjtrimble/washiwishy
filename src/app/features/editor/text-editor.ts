import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  viewChild,
} from '@angular/core';

import { EditorStore } from './editor-store';
import { cornersOf } from './items';
import { lookOf, paddingOf } from './text-layout';
import { LINE_HEIGHT, TEXT_STYLES, findFont, fontFamily } from './text-styles';

/** Space around the typing box of a magazine cutout, in screen pixels. */
const TYPING_GAP = 16;
/** Height that the typing box needs above the letters, in screen pixels. */
const TYPING_ROOM = 96;

/** Clicks here belong to the words being edited. */
const KEEPS_EDITING = 'app-text-editor, app-text-bar';

/**
 * A text box for the words being edited. It lies exactly over them, or beside a magazine cutout,
 * whose letters are drawn on the board while they are typed.
 */
@Component({
  selector: 'app-text-editor',
  templateUrl: './text-editor.html',
})
export class TextEditor {
  protected readonly store = inject(EditorStore);
  protected readonly styles = TEXT_STYLES;
  protected readonly lineHeight = LINE_HEIGHT;
  protected readonly paddingOf = paddingOf;
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly look = computed(() => {
    const item = this.store.editedText();
    if (!item) {
      return null;
    }
    const { fontId, ink, paper } = lookOf(item);
    const font = findFont(fontId);
    return { family: fontFamily(font), weight: font.weight, ink, paper };
  });
  /**
   * Where the typing box of a magazine cutout goes, in screen pixels. Above the letters, because new
   * lines are added below. Only without room there it goes below them.
   */
  protected readonly typingAt = computed(() => {
    const item = this.store.editedText();
    if (!item) {
      return null;
    }
    const { scale, x, y } = this.store.view();
    const corners = cornersOf(item);
    const ys = corners.map((corner) => y + corner.y * scale);
    const above = Math.min(...ys) >= TYPING_ROOM;
    return {
      above,
      left: x + ((corners[0].x + corners[2].x) / 2) * scale,
      top: above ? Math.min(...ys) - TYPING_GAP : Math.max(...ys) + TYPING_GAP,
    };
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
    // Again when the style changes, because that can bring another text box.
    afterRenderEffect(() => {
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
