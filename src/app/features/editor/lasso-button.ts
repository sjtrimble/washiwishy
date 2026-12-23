import { Component, inject } from '@angular/core';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { EditorStore } from './editor-store';

/** Turns the lasso on and off. Needs one selected picture. */
@Component({
  selector: 'app-lasso-button',
  imports: [IconButton],
  templateUrl: './lasso-button.html',
})
export class LassoButton {
  protected readonly store = inject(EditorStore);
}
