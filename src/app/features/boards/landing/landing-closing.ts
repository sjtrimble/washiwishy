import { Component, output } from '@angular/core';

import { Button } from '../../../shared/ui/button/button';

/** One more nudge at the end of the page. */
@Component({
  selector: 'app-landing-closing',
  imports: [Button],
  templateUrl: './landing-closing.html',
})
export class LandingClosing {
  readonly start = output();
}
