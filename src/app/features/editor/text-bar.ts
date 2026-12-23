import { Component, computed, inject } from '@angular/core';

import { TextItem, TextStyle } from '../../core/models/board';
import { Toaster } from '../../core/services/toaster';
import { Button } from '../../shared/ui/button/button';
import { EditorStore } from './editor-store';
import {
  NOTE_PAPERS,
  PLAIN_FONTS,
  STYLE_CHOICES,
  TEXT_BACKGROUNDS,
  TEXT_COLORS,
  TEXT_STYLES,
  fontFamily,
} from './text-styles';

export const TOO_LONG = `A magazine cutout fits up to ${TEXT_STYLES.magazine.maxLength} characters. Shorten the text first.`;

/** Style, font and color choices for the selected words, or those being edited. */
@Component({
  selector: 'app-text-bar',
  imports: [Button],
  templateUrl: './text-bar.html',
  // Keeps the cursor in the words while a choice is clicked.
  host: { '(mousedown)': '$event.preventDefault()' },
})
export class TextBar {
  protected readonly store = inject(EditorStore);
  private readonly toaster = inject(Toaster);
  protected readonly styles = STYLE_CHOICES;
  protected readonly papers = NOTE_PAPERS;
  protected readonly fonts = PLAIN_FONTS.map((font) => ({ ...font, family: fontFamily(font) }));
  protected readonly colors = TEXT_COLORS;
  protected readonly backgrounds = TEXT_BACKGROUNDS;

  protected readonly style = computed(() => this.shared('style'));
  protected readonly font = computed(() => this.shared('font'));
  protected readonly color = computed(() => this.shared('color'));

  protected readonly background = computed(() => this.shared('backgroundColor'));

  protected pickStyle(style: TextStyle): void {
    if (!this.store.setTextStyle(style)) {
      this.toaster.show(TOO_LONG);
    }
  }

  /** What all the words have in common, or null when they differ. undefined means no background. */
  private shared(key: 'style' | 'font' | 'color' | 'backgroundColor'): string | null | undefined {
    const [first, ...others] = this.store.activeTexts().map((item: TextItem) => item[key]);
    return others.every((value) => value === first) ? first : null;
  }
}
