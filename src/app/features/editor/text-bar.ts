import { Component, computed, inject } from '@angular/core';

import { TextItem } from '../../core/models/board';
import { EditorStore } from './editor-store';
import { PLAIN_FONTS, TEXT_COLORS, fontFamily } from './text-styles';

/** Font and color choices for the selected words, or those being edited. */
@Component({
  selector: 'app-text-bar',
  templateUrl: './text-bar.html',
  // Keeps the cursor in the words while a choice is clicked.
  host: { '(mousedown)': '$event.preventDefault()' },
})
export class TextBar {
  protected readonly store = inject(EditorStore);
  protected readonly fonts = PLAIN_FONTS.map((font) => ({ ...font, family: fontFamily(font) }));
  protected readonly colors = TEXT_COLORS;

  protected readonly font = computed(() => this.shared('font'));
  protected readonly color = computed(() => this.shared('color'));

  /** What all the words have in common, or null when they differ. */
  private shared(key: 'font' | 'color'): string | null {
    const [first, ...others] = this.store.activeTexts().map((item: TextItem) => item[key]);
    return others.every((value) => value === first) ? (first ?? null) : null;
  }
}
