import { Component, computed, inject } from '@angular/core';

import { Panel } from '../../shared/ui/panel/panel';
import { patternUrl } from '../../core/services/pattern-url';
import { BACKGROUND_COLORS, BACKGROUND_PATTERNS } from './backgrounds';
import { EditorStore } from './editor-store';
import { Gesture } from './history';

@Component({
  selector: 'app-background-picker',
  imports: [Panel],
  templateUrl: './background-picker.html',
})
export class BackgroundPicker {
  protected readonly store = inject(EditorStore);
  protected readonly colors = BACKGROUND_COLORS;
  protected readonly defaultCustom = '#f2b8a0';
  protected readonly patterns = BACKGROUND_PATTERNS.map((pattern) => ({
    id: pattern.id,
    name: pattern.name,
    image: `url("${patternUrl(pattern)}")`,
    previewSize: pattern.tileSize / 2,
  }));

  protected readonly selectedColor = computed(() => {
    const { background } = this.store.board();
    return background.kind === 'color' ? background.value : null;
  });
  protected readonly selectedPattern = computed(() => {
    const { background } = this.store.board();
    return background.kind === 'pattern' ? background.patternId : null;
  });
  protected readonly customSelected = computed(() => {
    const selected = this.selectedColor();
    return selected !== null && !BACKGROUND_COLORS.some((color) => color.value === selected);
  });

  /** The color picker reports every color on the way. One visit to it is one undo step. */
  private visit: Gesture = Symbol();

  protected pickCustom(value: string): void {
    this.store.setBackground({ kind: 'color', value }, this.visit);
  }

  protected endVisit(): void {
    this.visit = Symbol();
  }

  protected pickColor(value: string): void {
    this.store.setBackground({ kind: 'color', value });
  }
}
