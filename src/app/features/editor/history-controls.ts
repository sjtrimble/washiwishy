import { Component, inject } from '@angular/core';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { EditorStore } from './editor-store';

@Component({
  selector: 'app-history-controls',
  imports: [IconButton],
  templateUrl: './history-controls.html',
})
export class HistoryControls {
  protected readonly store = inject(EditorStore);
}
