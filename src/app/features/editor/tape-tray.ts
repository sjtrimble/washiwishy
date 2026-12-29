import { Component, inject } from '@angular/core';

import { TAPE_DESIGNS } from '../../core/services/tape-designs';
import { Panel } from '../../shared/ui/panel/panel';
import { TapeStrip } from '../../shared/ui/tape-strip/tape-strip';
import { EditorStore } from './editor-store';

/** Picks the tape that the next drag on the board lays down. */
@Component({
  selector: 'app-tape-tray',
  imports: [Panel, TapeStrip],
  templateUrl: './tape-tray.html',
})
export class TapeTray {
  protected readonly store = inject(EditorStore);
  protected readonly tapes = TAPE_DESIGNS;
}
