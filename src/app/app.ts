import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { ToastOutlet } from './shared/ui/toast/toast-outlet';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, ToastOutlet],
  templateUrl: './app.html',
})
export class App {
  /** Only true once the landing page is showing, as people with boards are sent on from there. */
  protected readonly onLanding = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(({ urlAfterRedirects }) => urlAfterRedirects.split(/[?#]/)[0] === '/'),
    ),
    { initialValue: false },
  );
}
