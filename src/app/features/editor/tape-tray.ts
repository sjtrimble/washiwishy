import { Component, inject } from '@angular/core';

import { Panel } from '../../shared/ui/panel/panel';
import { patternUrl } from './backgrounds';
import { EditorStore } from './editor-store';
import { TAPE_DESIGNS } from './tape-designs';
import { tornOutline } from './tape-strips';

/** Roughly the shape of a strip in the tray. Only used for its torn ends. */
const PREVIEW = { width: 300, height: 100 };

/** Picks the tape that the next drag on the board lays down. */
@Component({
  selector: 'app-tape-tray',
  imports: [Panel],
  templateUrl: './tape-tray.html',
})
export class TapeTray {
  protected readonly store = inject(EditorStore);
  protected readonly tapes = TAPE_DESIGNS.map((tape) => ({
    id: tape.id,
    name: tape.name,
    opacity: tape.opacity,
    image: `url("${patternUrl(tape)}")`,
    outline: `polygon(${tornOutline(PREVIEW, tape.id)
      .map(({ x, y }) => `${(x / PREVIEW.width) * 100}% ${(y / PREVIEW.height) * 100}%`)
      .join(', ')})`,
  }));
}
