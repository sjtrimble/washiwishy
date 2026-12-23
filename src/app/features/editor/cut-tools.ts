import { Component, inject } from '@angular/core';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Cutter } from './cut-pictures';
import { EditorStore } from './editor-store';

/** Turns the lasso and the crop tool on and off. Both need one selected picture. */
@Component({
  selector: 'app-cut-tools',
  imports: [IconButton],
  templateUrl: './cut-tools.html',
})
export class CutTools {
  protected readonly store = inject(EditorStore);

  protected toggle(cutter: Cutter): void {
    this.store.pickCutter(this.store.cutter() === cutter ? null : cutter);
  }
}
