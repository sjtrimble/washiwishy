import { Component, signal } from '@angular/core';

import { TAPE_DESIGNS } from '../../../core/services/tape-designs';
import { TapeStrip } from '../../../shared/ui/tape-strip/tape-strip';

/** Tries the editor's tapes on a sample photo. */
@Component({
  selector: 'app-landing-tapes',
  imports: [TapeStrip],
  templateUrl: './landing-tapes.html',
})
export class LandingTapes {
  protected readonly tapes = TAPE_DESIGNS;
  protected readonly chosen = signal(TAPE_DESIGNS[0]);
}
