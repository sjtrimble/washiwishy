import { Component } from '@angular/core';

import { findTape } from '../../../core/services/tape-designs';
import { TapeStrip } from '../../../shared/ui/tape-strip/tape-strip';

/** How a board gets made, in three pictures. */
@Component({
  selector: 'app-landing-steps',
  imports: [TapeStrip],
  templateUrl: './landing-steps.html',
})
export class LandingSteps {
  protected readonly tape = findTape('violet-squiggle');
}
