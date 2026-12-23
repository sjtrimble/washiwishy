import { Component, inject } from '@angular/core';

import { Toaster } from '../../../core/services/toaster';
import { IconButton } from '../icon-button/icon-button';

/** Renders messages from Toaster. Placed once, in the app shell. */
@Component({
  selector: 'app-toast-outlet',
  imports: [IconButton],
  templateUrl: './toast-outlet.html',
  styleUrl: './toast-outlet.scss',
  host: { role: 'status' },
})
export class ToastOutlet {
  protected readonly toaster = inject(Toaster);
}
