import { Component, inject } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { EditorStore } from './editor-store';

/** Says how to use the cutting tool in hand, and offers what to do with pictures that were cut. */
@Component({
  selector: 'app-cut-bar',
  imports: [Button, IconButton],
  templateUrl: './cut-bar.html',
})
export class CutBar {
  protected readonly store = inject(EditorStore);
}
