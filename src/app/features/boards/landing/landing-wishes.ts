import { Component } from '@angular/core';

import { findTape } from '../../../core/services/tape-designs';
import { TapeStrip } from '../../../shared/ui/tape-strip/tape-strip';

/** Questions to get people dreaming. */
@Component({
  selector: 'app-landing-wishes',
  imports: [TapeStrip],
  templateUrl: './landing-wishes.html',
})
export class LandingWishes {
  protected readonly wishes = [
    { question: 'What does a really good Saturday look like?', tape: findTape('blue-clouds') },
    { question: 'Where would you love to wake up?', tape: findTape('gray-check') },
    { question: 'What would you try if nobody was watching?', tape: findTape('violet-squiggle') },
  ];
}
