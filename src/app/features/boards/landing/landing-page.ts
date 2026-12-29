import { Component, signal } from '@angular/core';

import { BoardsStore } from '../boards-store';
import { StartBoard } from '../start-board';
import { LandingClosing } from './landing-closing';
import { LandingHero } from './landing-hero';
import { LandingSteps } from './landing-steps';
import { LandingTapes } from './landing-tapes';
import { LandingWishes } from './landing-wishes';

/** Welcomes people who have no boards yet. See firstVisitGuard. */
@Component({
  selector: 'app-landing-page',
  imports: [LandingClosing, LandingHero, LandingSteps, LandingTapes, LandingWishes, StartBoard],
  providers: [BoardsStore],
  templateUrl: './landing-page.html',
})
export class LandingPage {
  protected readonly creating = signal(false);
}
