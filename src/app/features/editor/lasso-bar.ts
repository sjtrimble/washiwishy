import { Component, inject } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { EditorStore } from './editor-store';

/** Says how to use the lasso, and offers what to do next right after a cut. */
@Component({
  selector: 'app-lasso-bar',
  imports: [Button],
  templateUrl: './lasso-bar.html',
})
export class LassoBar {
  protected readonly store = inject(EditorStore);
}
