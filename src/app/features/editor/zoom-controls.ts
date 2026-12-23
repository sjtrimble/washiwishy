import { Component, inject } from '@angular/core';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { EditorStore } from './editor-store';

@Component({
  selector: 'app-zoom-controls',
  imports: [IconButton],
  templateUrl: './zoom-controls.html',
})
export class ZoomControls {
  protected readonly store = inject(EditorStore);
}
