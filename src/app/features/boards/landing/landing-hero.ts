import { Component, output } from '@angular/core';

import { Button } from '../../../shared/ui/button/button';
import { HeroPile } from './hero-pile';

/** The first thing a new visitor sees. */
@Component({
  selector: 'app-landing-hero',
  imports: [Button, HeroPile],
  templateUrl: './landing-hero.html',
})
export class LandingHero {
  readonly start = output();
}
