import { Component, inject } from '@angular/core';

import { BackgroundPicker } from './background-picker';
import { BoardCanvas } from './board-canvas';
import { BoardView } from './board-view';
import { EditorStore } from './editor-store';
import { ZoomControls } from './zoom-controls';

/** Shows one sample board for every id until PLAN.md Step 9 adds saved boards. */
@Component({
  selector: 'app-editor-page',
  imports: [BackgroundPicker, BoardView, ZoomControls],
  providers: [EditorStore, BoardCanvas],
  templateUrl: './editor-page.html',
})
export class EditorPage {
  protected readonly store = inject(EditorStore);
}
