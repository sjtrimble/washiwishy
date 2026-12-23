import { Component, inject } from '@angular/core';

import { Toaster } from '../../core/services/toaster';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Cutter, WORDS_MESSAGE } from './cut-pictures';
import { EditorStore } from './editor-store';

/** Turns the lasso and the crop tool on and off. Both need one selected picture. */
@Component({
  selector: 'app-cut-tools',
  imports: [IconButton],
  templateUrl: './cut-tools.html',
})
export class CutTools {
  protected readonly store = inject(EditorStore);
  private readonly toaster = inject(Toaster);

  protected toggle(cutter: Cutter): void {
    if (!this.store.cuttable()) {
      this.toaster.show(WORDS_MESSAGE);
      return;
    }
    this.store.pickCutter(this.store.cutter() === cutter ? null : cutter);
  }
}
