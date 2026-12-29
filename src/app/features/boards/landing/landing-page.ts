import { Component, signal } from '@angular/core';

import { BoardsStore } from '../boards-store';
import { StartBoard } from '../start-board';
import { LandingHero } from './landing-hero';

/** Welcomes people who have no boards yet. See firstVisitGuard. */
@Component({
  selector: 'app-landing-page',
  imports: [LandingHero, StartBoard],
  providers: [BoardsStore],
  templateUrl: './landing-page.html',
})
export class LandingPage {
  protected readonly creating = signal(false);
}
